// Package reports holds the state machine for CIVORA field reports. There is
// only one writer: apply, called inside a PostgreSQL write transaction. Storage
// records are never serialized as API responses.
package reports

import (
	"civora/backend/internal/platform"
	_ "embed"
	"encoding/json"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

type unit struct {
	ID    string `json:"id"`
	Label string `json:"label"`
}

var units = []unit{
	{"dpu", "Dinas Pekerjaan Umum"},
	{"dishub", "Dinas Perhubungan"},
	{"dlh", "Dinas Lingkungan Hidup"},
	{"disperkim", "Dinas Perumahan dan Kawasan Permukiman"},
	{"komunitas", "Komunitas Lapangan"},
}
var categoryNames = map[string]string{
	"jalan": "Jalan & Trotoar", "drainase": "Drainase & Saluran", "lampu": "Lampu Jalan",
	"lingkungan": "Lingkungan & Sampah", "fasilitas": "Fasilitas Umum",
}

type region struct {
	District  string     `json:"district"`
	Kelurahan []string   `json:"kelurahan"`
	Center    [2]float64 `json:"center"`
}

//go:embed regions.json
var regionJSON []byte
var regions []region

func init() {
	if err := json.Unmarshal(regionJSON, &regions); err != nil {
		panic(err)
	}
}

func district(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.TrimSpace(strings.TrimPrefix(s, "kec."))
	for _, r := range regions {
		if strings.EqualFold(strings.TrimPrefix(r.District, "Kec. "), s) {
			return r.District
		}
	}
	return ""
}

type Report struct {
	ID                                                  string    `json:"id"`
	Title                                               string    `json:"title"`
	Category                                            string    `json:"category"`
	District                                            string    `json:"district"`
	Kelurahan                                           string    `json:"kelurahan"`
	Urgency                                             string    `json:"urgency"`
	AgencyID                                            string    `json:"agencyId"`
	Status                                              string    `json:"status"`
	Version                                             int       `json:"version"`
	CreatedAt                                           time.Time `json:"createdAt"`
	UpdatedAt                                           time.Time `json:"updatedAt"`
	Description, Address, Author, Verifier, BeforePhoto string
	Followers                                           map[string]bool
	Events                                              []event
	Pending                                             *transfer
	Transfers                                           int
	Escalation                                          string
	MergeTarget, MergeSource                            string
	Appeal                                              string
	Closure                                             *closure
	History                                             []cycle
}

type event struct {
	At                                      time.Time
	Kind, Status, Actor, Note, Unit, Target string
}
type transfer struct{ From, To, Status, RequestedBy string }
type closure struct {
	At           time.Time
	Actor, Photo string
}
type cycle struct {
	Closed            closure
	At                time.Time
	By, Reason, Photo string
}
type input struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	Category    string `json:"category"`
	District    string `json:"district"`
	Kelurahan   string `json:"kelurahan"`
	Address     string `json:"address"`
	Urgency     string `json:"urgency"`
	Action      string `json:"action"`
	Reason      string `json:"reason"`
	AgencyID    string `json:"agencyId"`
	TargetID    string `json:"targetId"`
	Version     int    `json:"version"`
}

func (v *input) clean() {
	for _, f := range []*string{&v.Title, &v.Description, &v.Category, &v.District, &v.Kelurahan, &v.Address, &v.Urgency, &v.Action, &v.Reason, &v.AgencyID, &v.TargetID} {
		*f = strings.TrimSpace(*f)
	}
}
func valid(s string, min, max int) bool {
	n := utf8.RuneCountInString(s)
	return utf8.ValidString(s) && !strings.ContainsRune(s, 0) && n >= min && n <= max
}

type problem struct {
	code int
	msg  string
}

func (e *problem) Error() string { return e.msg }
func invalid(s string) error     { return &problem{422, s} }
func conflict(s string) error    { return &problem{409, s} }
func denied() error              { return &problem{403, "Anda tidak berwenang melakukan tindakan ini."} }
func missing() error             { return &problem{404, "Laporan atau bukti tidak ditemukan."} }

func create(in input, u platform.User, photo string, now time.Time) (*Report, error) {
	if u.Role != "warga" || u.ID == "" {
		return nil, denied()
	}
	if in.Action != "" || in.Version != 0 || in.Reason != "" || in.AgencyID != "" || in.TargetID != "" {
		return nil, invalid("Gunakan formulir laporan baru.")
	}
	if in.Urgency == "" {
		in.Urgency = "normal"
	}
	if categoryNames[in.Category] == "" || !slices.Contains([]string{"normal", "tinggi", "kritis"}, in.Urgency) {
		return nil, invalid("Pilih kategori dan urgensi yang tersedia.")
	}
	if !valid(in.Title, 5, 120) || !valid(in.Description, 10, 1600) || !valid(in.Address, 5, 300) {
		return nil, invalid("Judul 5–120, uraian 10–1.600, dan patokan 5–300 karakter wajib diisi.")
	}
	in.District = district(in.District)
	if !slices.ContainsFunc(regions, func(r region) bool { return r.District == in.District && slices.Contains(r.Kelurahan, in.Kelurahan) }) {
		return nil, invalid("Kelurahan tidak sesuai dengan kecamatan yang dipilih.")
	}
	r := &Report{ID: platform.NewID("CVR-"), Title: in.Title, Description: in.Description, Category: in.Category, District: in.District, Kelurahan: in.Kelurahan, Address: in.Address, Urgency: in.Urgency,
		AgencyID: "verifikasi", Status: "diterima", Version: 1, Author: u.ID, BeforePhoto: photo, CreatedAt: now, UpdatedAt: now}
	r.Events = []event{{At: now, Kind: "create", Actor: u.ID, Status: r.Status, Unit: r.AgencyID}}
	return r, nil
}

func validUnit(id string) bool {
	return slices.ContainsFunc(units, func(v unit) bool { return id == v.ID })
}
func worker(u platform.User) bool {
	return u.ID != "" && (u.Role == "admin" || u.Role == "komunitas" && district(u.District) != "" || u.Role == "petugas" && u.AgencyID != "komunitas" && validUnit(u.AgencyID))
}
func (r *Report) isUnit(u platform.User, id string) bool {
	if u.ID == "" || !validUnit(id) {
		return false
	}
	if id == "komunitas" {
		return u.Role == "komunitas" && district(u.District) == r.District
	}
	return u.Role == "petugas" && u.AgencyID == id && (strings.TrimSpace(u.District) == "" || district(u.District) == r.District)
}
func (r *Report) canReview(u platform.User) bool {
	return u.Role == "admin" || r.isUnit(u, r.AgencyID) || r.Status == "diterima" && r.isUnit(u, "komunitas") || r.Pending != nil && r.isUnit(u, r.Pending.To)
}
func (r *Report) canSeeIntake(u platform.User) bool {
	return u.ID != "" && (u.ID == r.Author || r.canReview(u))
}
func (r *Report) validTarget(id, verifier string, users []platform.User) bool {
	return slices.ContainsFunc(users, func(u platform.User) bool { return r.isUnit(u, id) && u.ID != verifier })
}

// Hide destinations that would leave a case unowned or let the verifier be
// the only possible closer. Authorization re-evaluates this at write time.
func (r *Report) destinations(u platform.User, users []platform.User) []unit {
	dst := []unit{}
	verifier := r.Verifier
	if r.Status == "diterima" {
		verifier = u.ID
	}
	for _, t := range units {
		if t.ID != r.AgencyID && r.validTarget(t.ID, verifier, users) {
			dst = append(dst, t)
		}
	}
	return dst
}

func (r *Report) actions(u platform.User) []string {
	out := []string{}
	if u.ID == "" {
		return out
	}
	if u.Role == "warga" {
		if u.ID != r.Author {
			if r.Followers[u.ID] {
				out = append(out, "unfollow")
			} else {
				out = append(out, "follow")
			}
		}
		if r.Status == "ditolak" && u.ID == r.Author && r.Appeal == "" {
			out = append(out, "appeal")
		}
		if r.Status == "tuntas" && r.Closure != nil {
			out = append(out, "dispute")
		}
		return out
	}
	admin := u.Role == "admin"
	own := r.isUnit(u, r.AgencyID)
	if r.Escalation != "" && admin {
		out = append(out, "resolve")
	}
	if r.Pending != nil {
		if r.isUnit(u, r.Pending.To) {
			out = append(out, "accept", "return")
		}
		return out
	}
	if r.Escalation != "" {
		return out
	}
	switch r.Status {
	case "diterima":
		if admin || r.isUnit(u, "komunitas") {
			out = append(out, "verify", "merge")
		}
		if admin {
			out = append(out, "reject")
		}
	case "diverifikasi", "ditindaklanjuti":
		if own {
			if r.Status == "diverifikasi" {
				out = append(out, "start")
			} else if r.Verifier != "" && r.Verifier != u.ID {
				out = append(out, "close")
			}
		}
		if own || admin {
			out = append(out, "transfer")
		}
		if r.Status == "diverifikasi" {
			if admin {
				out = append(out, "unverify")
			}
			if admin || own {
				out = append(out, "merge")
			}
		}
	case "digabung":
		if admin {
			out = append(out, "unmerge")
		}
	case "ditolak":
		if admin && r.Appeal == "pending" {
			out = append(out, "accept_appeal", "reject_appeal")
		}
	}
	return out
}
func (r *Report) queued(u platform.User) bool {
	if !worker(u) {
		return false
	}
	if u.Role == "admin" {
		return r.Status == "diterima" || r.Appeal == "pending" || r.Escalation != ""
	}
	return len(r.actions(u)) > 0
}

func (r *Report) apply(in input, u platform.User, users []platform.User, parent *Report, photo string, now time.Time) error {
	if in.Version != r.Version {
		return conflict("Versi laporan telah berubah. Muat ulang sebelum melanjutkan.")
	}
	if !slices.Contains(r.actions(u), in.Action) {
		return denied()
	}
	if in.Action != "start" && in.Action != "follow" && in.Action != "unfollow" && !valid(in.Reason, 5, 1000) {
		return invalid("Tuliskan alasan atau catatan 5–1.000 karakter.")
	}
	if !valid(in.Reason, 0, 1000) {
		return invalid("Catatan terlalu panjang.")
	}
	if (in.Action == "close" || in.Action == "dispute") != (photo != "") {
		return invalid("Foto hanya diperbolehkan dan wajib untuk penutupan atau sanggahan.")
	}
	if in.Action != "transfer" && in.Action != "verify" && in.AgencyID != "" || in.Action != "merge" && in.TargetID != "" {
		return invalid("Kolom tindakan tidak sesuai.")
	}
	switch in.Action {
	case "follow", "unfollow":
		if r.Followers == nil {
			r.Followers = map[string]bool{}
		}
		if in.Action == "follow" {
			r.Followers[u.ID] = true
		} else {
			delete(r.Followers, u.ID)
		}
		// A private subscription must not invalidate the handling officer's open form.
		return nil
	case "verify":
		if !r.validTarget(in.AgencyID, u.ID, users) {
			return invalid("Belum ada petugas lain di unit tujuan untuk menutup laporan.")
		}
		r.Status = "diverifikasi"
		r.Verifier = u.ID
		r.AgencyID = in.AgencyID
	case "unverify":
		r.Status = "diterima"
		r.Verifier = ""
		r.AgencyID = "verifikasi"
	case "start":
		r.Status = "ditindaklanjuti"
	case "transfer":
		if !r.validTarget(in.AgencyID, r.Verifier, users) || in.AgencyID == r.AgencyID {
			return invalid("Pilih unit lain dengan petugas yang dapat menutup laporan.")
		}
		r.Pending = &transfer{From: r.AgencyID, To: in.AgencyID, Status: r.Status, RequestedBy: u.ID}
		r.Status = "dialihkan"
		r.Transfers++
		if r.Transfers > 2 {
			r.Escalation = "transfer_limit"
		}
	case "accept", "return":
		if in.Action == "accept" {
			r.AgencyID = r.Pending.To
			r.Status = "ditindaklanjuti"
		} else {
			r.Status = r.Pending.Status
			r.AgencyID = r.Pending.From
		}
		r.Pending = nil
	case "close":
		r.Status = "tuntas"
		r.Closure = &closure{At: now, Actor: u.ID, Photo: photo}
	case "dispute":
		r.History = append(r.History, cycle{Closed: *r.Closure, At: now, By: u.ID, Reason: in.Reason, Photo: photo})
		r.Status = "diverifikasi"
		r.Closure = nil
		if len(r.History) >= 2 {
			r.Escalation = "reopen_repeat"
		}
	case "resolve":
		r.Escalation = ""
	case "reject":
		r.Status = "ditolak"
		if r.Appeal != "" {
			r.Appeal = "exhausted"
		}
	case "appeal":
		r.Appeal = "pending"
	case "accept_appeal":
		r.Appeal = "approved"
		r.Status = "diterima"
		r.AgencyID = "verifikasi"
		r.Verifier = ""
	case "reject_appeal":
		r.Appeal = "rejected"
	case "merge":
		if parent == nil || parent.ID == r.ID || parent.Category != r.Category || parent.District != r.District ||
			!slices.Contains([]string{"diterima", "diverifikasi", "ditindaklanjuti"}, parent.Status) ||
			u.Role == "petugas" && parent.AgencyID != r.AgencyID {
			return invalid("Laporan induk harus aktif, berbeda, dengan kategori serta kecamatan yang sama. Petugas hanya dapat menggabungkan dalam satu unit.")
		}
		r.MergeSource, r.MergeTarget, r.Status = r.Status, parent.ID, "digabung"
	case "unmerge":
		r.Status, r.MergeTarget, r.MergeSource = r.MergeSource, "", ""
	default:
		return denied()
	}
	r.Version++
	r.UpdatedAt = now
	r.Events = append(r.Events, event{At: now, Actor: u.ID, Kind: in.Action, Status: r.Status, Note: in.Reason, Unit: r.AgencyID, Target: in.AgencyID})
	return nil
}
