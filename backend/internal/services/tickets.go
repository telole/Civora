package services

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"civora/backend/internal/platform"
)

const (
	tickets    = "service_tickets"
	receipts   = "service_request_keys"
	audit      = "service_history"
	accepted   = "Diterima"
	processing = "Diproses"
	completed  = "Selesai"
	pageSize   = 30
)

type handler struct{ app *platform.App }

func Register(mux *http.ServeMux, app *platform.App) {
	s := handler{app}
	mux.HandleFunc("GET /api/v1/services", func(w http.ResponseWriter, r *http.Request) {
		platform.JSON(w, 200, map[string]any{"items": catalog})
	})
	mux.HandleFunc("GET /api/v1/services/{slug}", func(w http.ResponseWriter, r *http.Request) {
		service, ok := lookup(r.PathValue("slug"))
		if !ok {
			platform.Error(w, 404, "Layanan tidak ditemukan.")
			return
		}
		platform.JSON(w, 200, map[string]any{"service": service})
	})
	mux.HandleFunc("GET /api/v1/service-tickets", s.list)
	mux.HandleFunc("POST /api/v1/service-tickets", s.create)
	mux.HandleFunc("GET /api/v1/service-tickets/{id}", s.detail)
	mux.HandleFunc("POST /api/v1/service-tickets/{id}/status", s.advance)
}

// Only non-sensitive summary data is duplicated into the scoped inboxes.
// Free text and applicant identity stay out of the list and notifications.
// The internal audit retains actor IDs but no request or response text.
type summary struct {
	ID           string    `json:"id"`
	ServiceSlug  string    `json:"serviceSlug"`
	ServiceTitle string    `json:"serviceTitle"`
	AgencyID     string    `json:"agencyId"`
	Agency       string    `json:"agency"`
	Status       string    `json:"status"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type event struct {
	Status string    `json:"status"`
	At     time.Time `json:"at"`
	Note   string    `json:"note,omitempty"`
}

type detail struct {
	summary
	Note    string  `json:"note"`
	History []event `json:"history"`
}

type record struct {
	detail
	ApplicantID string `json:"applicantId"`
}

type submission struct {
	ServiceSlug string `json:"serviceSlug"`
	Note        string `json:"note"`
	RequestID   string `json:"requestId,omitempty"`
}

type decision struct {
	Status string `json:"status"`
	Note   string `json:"note,omitempty"`
}

type problem struct {
	code int
	text string
}

func (e problem) Error() string { return e.text }

var notFound = problem{404, "Tiket tidak tersedia untuk akun ini."}

func respond(w http.ResponseWriter, code int, data any, err error) {
	if err == nil {
		platform.JSON(w, code, data)
		return
	}
	var e problem
	if errors.As(err, &e) {
		platform.Error(w, e.code, e.text)
		return
	}
	platform.Error(w, 500, "Tiket belum dapat diakses atau disimpan. Silakan coba lagi.")
}

func applicant(u platform.User) bool {
	return u.ID != "" && (u.Role == "warga" || u.Role == "komunitas")
}
func operator(u platform.User, agency string) bool {
	if u.ID == "" || u.Role != "petugas" || u.AgencyID != agency {
		return false
	}
	for _, svc := range catalog {
		if svc.Requestable && svc.AgencyID == agency {
			return true
		}
	}
	return false
}
func authorized(u platform.User, t record) bool {
	return (applicant(u) && u.ID == t.ApplicantID) || operator(u, t.AgencyID)
}

func (s handler) actor(w http.ResponseWriter, r *http.Request) (platform.User, bool) {
	u, ok := s.app.Actor(r)
	if !ok || u.ID == "" {
		platform.Error(w, 401, "Masuk untuk membuka tiket bantuan.")
		return platform.User{}, false
	}
	if !applicant(u) && !operator(u, u.AgencyID) {
		platform.Error(w, 403, "Akun ini tidak memiliki ruang layanan.")
		return platform.User{}, false
	}
	return u, true
}

var longNumber = regexp.MustCompile(`[0-9]{10,}`)
var requestID = regexp.MustCompile(`^[a-zA-Z0-9_-]{8,80}$`)

func cleanNote(raw string, optional bool) (string, error) {
	note := strings.Join(strings.Fields(raw), " ")
	if optional && note == "" {
		return "", nil
	}
	if !utf8.ValidString(note) || strings.IndexFunc(note, unicode.IsControl) >= 0 || utf8.RuneCountInString(note) > 500 {
		return "", problem{422, "Teks tidak valid atau melebihi 500 karakter."}
	}
	if !optional && utf8.RuneCountInString(note) < 10 {
		return "", problem{422, "Tulis pertanyaan minimal 10 karakter."}
	}
	if longNumber.MatchString(note) {
		return "", problem{422, "Hapus nomor identitas atau nomor pribadi dari pertanyaan."}
	}
	return note, nil
}

func key(text string) string {
	sum := sha256.Sum256([]byte(text))
	return hex.EncodeToString(sum[:])
}
func mine(id string) string     { return "svc_user_" + key(id)[:32] }
func team(agency string) string { return "svc_unit_" + key(agency)[:32] }
func link(id string) string     { return "#tugas/layanan/" + id }

func (s handler) list(w http.ResponseWriter, r *http.Request) {
	u, ok := s.actor(w, r)
	if !ok {
		return
	}
	offset := 0
	if v := r.URL.Query().Get("offset"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 0 {
			platform.Error(w, 400, "Posisi halaman tidak valid.")
			return
		}
		offset = n
	}
	bucket := mine(u.ID)
	if u.Role == "petugas" {
		bucket = team(u.AgencyID)
	}
	rows := []summary{}
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error { return tx.List(bucket, &rows) })
	if err != nil {
		respond(w, 0, nil, err)
		return
	}
	if rows == nil {
		rows = []summary{}
	}
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].UpdatedAt.Equal(rows[j].UpdatedAt) {
			return rows[i].ID < rows[j].ID
		}
		return rows[i].UpdatedAt.After(rows[j].UpdatedAt)
	})
	active := 0
	for _, item := range rows {
		if item.Status != completed {
			active++
		}
	}
	offset = min(offset, len(rows))
	end := min(offset+pageSize, len(rows))
	respond(w, 200, map[string]any{"items": rows[offset:end], "total": len(rows), "activeCount": active, "offset": offset, "pageSize": pageSize}, nil)
}

func find(tx *platform.Tx, id string, u platform.User) (record, error) {
	var t record
	found, err := tx.Get(tickets, id, &t)
	if err != nil {
		return record{}, err
	}
	if !found || !authorized(u, t) {
		return record{}, notFound
	}
	return t, nil
}

func (s handler) detail(w http.ResponseWriter, r *http.Request) {
	u, ok := s.actor(w, r)
	if !ok {
		return
	}
	var t record
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		var err error
		t, err = find(tx, r.PathValue("id"), u)
		return err
	})
	respond(w, 200, map[string]any{"ticket": t.detail}, err)
}

// save runs within the status mutation's transaction. The two projections, audit
// event and applicant notification commit together or not at all.
func save(tx *platform.Tx, t record, actorID string) error {
	if err := tx.Put(tickets, t.ID, t); err != nil {
		return err
	}
	if err := tx.Put(mine(t.ApplicantID), t.ID, t.summary); err != nil {
		return err
	}
	if t.Status == completed {
		if err := tx.Delete(team(t.AgencyID), t.ID); err != nil {
			return err
		}
	} else if err := tx.Put(team(t.AgencyID), t.ID, t.summary); err != nil {
		return err
	}
	if err := tx.Put(audit, platform.NewID("SVC-"), map[string]any{
		"ticketId": t.ID, "actorId": actorID, "status": t.Status, "at": t.UpdatedAt,
	}); err != nil {
		return err
	}
	return platform.Notify(tx, t.ApplicantID, "Bantuan CIVORA · "+t.Status,
		"Tiket "+t.ID+" kini berstatus "+t.Status+". Buka tiket untuk melihat rinciannya.", link(t.ID))
}

func (s handler) create(w http.ResponseWriter, r *http.Request) {
	u, ok := s.actor(w, r)
	if !ok {
		return
	}
	if !applicant(u) {
		platform.Error(w, 403, "Hanya warga atau komunitas yang dapat meminta bantuan layanan.")
		return
	}
	var in submission
	if !platform.Decode(w, r, &in) {
		return
	}
	svc, ok := lookup(in.ServiceSlug)
	if !ok || !svc.Requestable {
		platform.Error(w, 422, "Tiket bantuan tidak tersedia untuk layanan ini.")
		return
	}
	note, err := cleanNote(in.Note, false)
	if err != nil {
		respond(w, 0, nil, err)
		return
	}
	if in.RequestID != "" && !requestID.MatchString(in.RequestID) {
		platform.Error(w, 422, "Kunci pengiriman tidak valid.")
		return
	}
	var t record
	code := http.StatusCreated
	err = s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		// Replay the committed response without duplicating notifications if
		// an applicant submits again after an ambiguous network failure.
		rid := key(u.ID + "\x00" + in.RequestID)
		if in.RequestID != "" {
			var prior string
			found, err := tx.Get(receipts, rid, &prior)
			if err != nil {
				return err
			}
			if found {
				t, err = find(tx, prior, u)
				if err != nil {
					return err
				}
				if t.ServiceSlug != svc.Slug || t.Note != note {
					return problem{409, "Kunci pengiriman sudah digunakan untuk permintaan berbeda."}
				}
				code = http.StatusOK
				return nil
			}
		}
		users, err := tx.Users()
		if err != nil {
			return err
		}
		var recipients []string
		for _, op := range users {
			if operator(op, svc.AgencyID) {
				recipients = append(recipients, op.ID)
			}
		}
		if len(recipients) == 0 {
			return problem{503, "Belum ada petugas CIVORA untuk layanan ini. Tiket tidak dibuat. Gunakan situs resmi instansi."}
		}
		at := time.Now().UTC()
		t = record{ApplicantID: u.ID, detail: detail{
			summary: summary{
				ID: platform.NewID("LYN-"), ServiceSlug: svc.Slug, ServiceTitle: svc.Title,
				AgencyID: svc.AgencyID, Agency: svc.Agency, Status: accepted, CreatedAt: at, UpdatedAt: at,
			}, Note: note, History: []event{{Status: accepted, At: at}},
		}}
		if err := save(tx, t, u.ID); err != nil {
			return err
		}
		if in.RequestID != "" {
			if err := tx.Put(receipts, rid, t.ID); err != nil {
				return err
			}
		}
		for _, id := range recipients {
			if err := platform.Notify(tx, id, "Tiket bantuan baru", "Tiket "+t.ID+" masuk ke antrean unit Anda.", link(t.ID)); err != nil {
				return err
			}
		}
		return nil
	})
	respond(w, code, map[string]any{"ticket": t.detail}, err)
}

func change(t *record, u platform.User, cmd decision) error {
	if !operator(u, t.AgencyID) {
		return problem{403, "Hanya petugas unit tujuan dapat mengubah status."}
	}
	if !((t.Status == accepted && cmd.Status == processing) || (t.Status == processing && cmd.Status == completed)) {
		return problem{409, "Status berubah atau tahap ini tidak sesuai. Muat ulang tiket sebelum melanjutkan."}
	}
	note, err := cleanNote(cmd.Note, true)
	if err != nil {
		return err
	}
	t.Status = cmd.Status
	t.UpdatedAt = time.Now().UTC()
	t.History = append(t.History, event{Status: t.Status, At: t.UpdatedAt, Note: note})
	return nil
}

func (s handler) advance(w http.ResponseWriter, r *http.Request) {
	u, ok := s.actor(w, r)
	if !ok {
		return
	}
	if u.Role != "petugas" {
		platform.Error(w, 403, "Hanya petugas layanan dapat mengubah status.")
		return
	}
	var cmd decision
	if !platform.Decode(w, r, &cmd) {
		return
	}
	var t record
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		var err error
		t, err = find(tx, r.PathValue("id"), u)
		if err != nil {
			return err
		}
		if err := change(&t, u, cmd); err != nil {
			return err
		}
		return save(tx, t, u.ID)
	})
	respond(w, 200, map[string]any{"ticket": t.detail}, err)
}
