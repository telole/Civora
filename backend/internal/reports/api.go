package reports

import (
	"civora/backend/internal/platform"
	"errors"
	"net/http"
	"sort"
	"time"
)

type server struct{ app *platform.App }

func Register(mux *http.ServeMux, app *platform.App) {
	s := server{app}
	mux.HandleFunc("GET /api/v1/reports", s.list)
	mux.HandleFunc("POST /api/v1/reports", s.write)
	mux.HandleFunc("GET /api/v1/reports/{id}", s.get)
	mux.HandleFunc("POST /api/v1/reports/{id}/actions", s.write)
	mux.HandleFunc("GET /api/v1/reports/{id}/photos/{photo}", s.photo)
}
func sendError(w http.ResponseWriter, err error) {
	var p *problem
	if errors.As(err, &p) {
		platform.Error(w, p.code, p.msg)
		return
	}
	platform.Error(w, 500, "Data laporan tidak dapat diproses. Coba lagi.")
}
func getReport(tx *platform.Tx, id string) (*Report, error) {
	var obj Report
	ok, err := tx.Get("reports", id, &obj)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, missing()
	}
	return &obj, nil
}
func (s server) list(w http.ResponseWriter, r *http.Request) {
	u, ok := s.app.Actor(r)
	if !ok {
		u = platform.User{}
	}
	scope := r.URL.Query().Get("scope")
	switch scope {
	case "all", "":
	case "mine", "followed":
		if u.Role != "warga" {
			sendError(w, denied())
			return
		}
	case "tasks":
		if !worker(u) {
			sendError(w, denied())
			return
		}
	default:
		sendError(w, invalid("Filter laporan tidak tersedia."))
		return
	}
	items := []view{}
	err := s.app.Store.View(func(tx *platform.Tx) error {
		var rows []Report
		if err := tx.List("reports", &rows); err != nil {
			return err
		}
		for _, obj := range rows {
			if scope == "mine" && obj.Author != u.ID || scope == "followed" && (!obj.Followers[u.ID] || obj.Author == u.ID) || scope == "tasks" && !obj.queued(u) {
				continue
			}
			items = append(items, obj.project(u, false))
		}
		return nil
	})
	if err != nil {
		sendError(w, err)
		return
	}
	sort.Slice(items, func(i, j int) bool { return items[i].UpdatedAt.After(items[j].UpdatedAt) })
	platform.JSON(w, 200, map[string]any{"items": items, "units": units, "regions": regions, "total": len(items)})
}
func (s server) get(w http.ResponseWriter, r *http.Request) {
	u, ok := s.app.Actor(r)
	if !ok {
		u = platform.User{}
	}
	var out map[string]any
	err := s.app.Store.View(func(tx *platform.Tx) error {
		obj, err := getReport(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		var users []platform.User
		if worker(u) && obj.canReview(u) {
			users, err = tx.Users()
			if err != nil {
				return err
			}
		}
		out = obj.detail(u, users)
		return nil
	})
	if err != nil {
		sendError(w, err)
		return
	}
	platform.JSON(w, 200, out)
}
func (s server) photo(w http.ResponseWriter, r *http.Request) {
	u, ok := s.app.Actor(r)
	if !ok {
		u = platform.User{}
	}
	var data []byte
	err := s.app.Store.View(func(tx *platform.Tx) error {
		obj, err := getReport(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		id := r.PathValue("photo")
		if !obj.allowsImage(id, u) {
			return missing()
		}
		ok, err := tx.Get("report_photos", id, &data)
		if err != nil {
			return err
		}
		if !ok {
			return missing()
		}
		return nil
	})
	if err != nil {
		sendError(w, err)
		return
	}
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, no-store")
	w.WriteHeader(200)
	_, _ = w.Write(data)
}

func (s server) write(w http.ResponseWriter, r *http.Request) {
	u, ok := s.app.Actor(r)
	if !ok || u.ID == "" {
		platform.Error(w, 401, "Masuk untuk melanjutkan.")
		return
	}
	in, raw, ok := parse(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	photo := ""
	if len(raw) > 0 {
		photo = platform.NewID("photo-")
	}
	var out map[string]any
	code := 200
	err := s.app.Store.Update(func(tx *platform.Tx) error {
		now := time.Now().UTC()
		users, err := tx.Users()
		if err != nil {
			return err
		}
		var obj *Report
		var prev string
		var former *transfer
		if id == "" {
			obj, err = create(in, u, photo, now)
			if err != nil {
				return err
			}
			if err = takeQuota(tx, u.ID, now); err != nil {
				return err
			}
			code = 201
		} else {
			obj, err = getReport(tx, id)
			if err != nil {
				return err
			}
			prev = obj.Status
			former = obj.Pending
			var parent *Report
			if in.Action == "merge" {
				if !valid(in.TargetID, 1, 120) {
					return invalid("Masukkan kode laporan induk.")
				}
				parent, err = getReport(tx, in.TargetID)
				if err != nil {
					return err
				}
			}
			if err = obj.apply(in, u, users, parent, photo, now); err != nil {
				return err
			}
		}
		if photo != "" {
			if err = tx.Put("report_photos", photo, raw); err != nil {
				return err
			}
		}
		if err = tx.Put("reports", obj.ID, obj); err != nil {
			return err
		}
		out = obj.detail(u, users)
		if in.Action == "follow" || in.Action == "unfollow" {
			return nil
		}
		return notify(tx, obj, users, in.Action, prev, former)
	})
	if err != nil {
		sendError(w, err)
		return
	}
	platform.JSON(w, code, out)
}

func takeQuota(tx *platform.Tx, uid string, now time.Time) error {
	var quota struct {
		Start time.Time
		Count int
	}
	_, err := tx.Get("report_quota", uid, &quota)
	if err != nil {
		return err
	}
	if now.Sub(quota.Start) >= time.Hour {
		quota.Start = now
		quota.Count = 0
	}
	if quota.Count >= 12 {
		return &problem{429, "Batas 12 laporan per jam tercapai. Coba lagi nanti."}
	}
	quota.Count++
	return tx.Put("report_quota", uid, quota)
}

var statusLabels = map[string]string{
	"diterima": "Diterima", "diverifikasi": "Diverifikasi", "ditindaklanjuti": "Ditindaklanjuti", "dialihkan": "Dialihkan", "ditolak": "Ditolak", "digabung": "Digabung", "tuntas": "Tuntas",
}

func notify(tx *platform.Tx, r *Report, users []platform.User, action, before string, old *transfer) error {
	// Fan out separately. Followers receive public status only; never raw reasons,
	// private contacts, or URLs of supporting photos.
	usersToNotify := map[string]string{}
	public := "Laporan " + r.ID + " · " + statusLabels[r.Status]
	specific := map[string]string{
		"": "Laporan masuk antrean verifikasi.", "verify": "Laporan telah diverifikasi.", "unverify": "Laporan menunggu verifikasi ulang.",
		"transfer": "Pengalihan menunggu tanggapan unit tujuan.", "return": "Pengalihan dikembalikan ke unit asal.", "accept": "Pengalihan diterima oleh unit tujuan.",
		"reject": "Laporan ditolak. Lihat alasan di detail laporan.", "appeal": "Banding menunggu keputusan Admin.", "accept_appeal": "Banding diterima. Laporan perlu diverifikasi ulang.",
		"reject_appeal": "Banding telah ditolak.", "close": "Pekerjaan ditandai Tuntas. Silakan periksa bukti.",
		"resolve": "Admin telah menyelesaikan peninjauan eskalasi.", "dispute": "Laporan dibuka kembali setelah sanggahan.",
		"start": "Unit penanggung jawab mulai menangani laporan.", "merge": "Laporan telah digabung ke laporan induk.", "unmerge": "Laporan dipisahkan dari induknya.",
	}[action]
	if before != r.Status {
		for uid := range r.Followers {
			usersToNotify[uid] = "Status laporan yang dipantau berubah."
		}
	}
	usersToNotify[r.Author] = specific
	if old != nil && (action == "return" || action == "accept") {
		usersToNotify[old.RequestedBy] = specific
	}
	for _, u := range users {
		if r.queued(u) || old != nil && r.isUnit(u, old.From) || r.Pending != nil && r.isUnit(u, r.Pending.From) || r.Escalation != "" && r.isUnit(u, r.AgencyID) {
			usersToNotify[u.ID] = specific
		}
	}
	for uid, msg := range usersToNotify {
		if uid != "" {
			if err := platform.Notify(tx, uid, public, msg, "#laporan/"+r.ID); err != nil {
				return err
			}
		}
	}
	return nil
}
