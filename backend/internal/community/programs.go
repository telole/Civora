package community

import (
	"net/http"
	"sort"
	"strings"

	"civora/backend/internal/platform"
)

type programInput struct {
	Kind        string `json:"kind"`
	Title       string `json:"title"`
	District    string `json:"district"`
	Description string `json:"description"`
	Quota       int    `json:"quota"`
}

type program struct {
	ID string `json:"id"`
	programInput
	Closed    bool            `json:"closed"`
	CreatedAt string          `json:"createdAt"`
	Members   map[string]bool `json:"members"`
	DeletedAt string          `json:"deletedAt,omitempty"`
	DeletedBy string          `json:"deletedBy,omitempty"`
	ArchiveID string          `json:"archiveId,omitempty"`
}

type programArchive struct {
	ID         string  `json:"id"`
	Program    program `json:"program"`
	DeletedAt  string  `json:"deletedAt"`
	DeletedBy  string  `json:"deletedBy"`
	RestoredAt string  `json:"restoredAt,omitempty"`
	RestoredBy string  `json:"restoredBy,omitempty"`
}

type programView struct {
	ID string `json:"id"`
	programInput
	Closed    bool   `json:"closed"`
	CreatedAt string `json:"createdAt"`
	DeletedAt string `json:"deletedAt,omitempty"`
	RestoredAt string `json:"restoredAt,omitempty"`
	Count     int    `json:"count"`
	Joined    bool   `json:"joined"`
}

func (p *program) view(userID string) programView {
	return programView{ID: p.ID, programInput: p.programInput, Closed: p.Closed,
		CreatedAt: p.CreatedAt, DeletedAt: p.DeletedAt, Count: len(p.Members),
		Joined: userID != "" && p.Members[userID]}
}

func (in *programInput) validate() error {
	in.Title = line(in.Title)
	in.Description = strings.TrimSpace(in.Description)
	in.District = district(in.District)
	if in.Kind != "group" && in.Kind != "campaign" {
		return invalid("Pilih komunitas atau kampanye.")
	}
	if !validText(in.Title, 4, 110) || !validText(in.Description, 10, 1200) || in.District == "" {
		return invalid("Isi nama (4–110 karakter), kecamatan Semarang dan deskripsi (10–1.200 karakter).")
	}
	if in.Quota < 0 || in.Quota > 10000 || (in.Kind == "campaign" && in.Quota == 0) {
		return invalid("Kuota kampanye harus 1–10.000. Komunitas boleh tanpa batas (0).")
	}
	return nil
}

func (s server) programList(w http.ResponseWriter, r *http.Request) {
	u, _ := s.app.Actor(r)
	items := []programView{}
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		var all []program
		if err := tx.List(programs, &all); err != nil {
			return err
		}
		for _, p := range all {
			if p.DeletedAt != "" {
				continue
			}
			items = append(items, p.view(u.ID))
		}
		return nil
	})
	sort.Slice(items, func(i, j int) bool {
		if items[i].Closed != items[j].Closed {
			return !items[i].Closed
		}
		return items[i].CreatedAt > items[j].CreatedAt
	})
	send(w, http.StatusOK, map[string]any{"items": items, "districts": districts}, err)
}

// Deleted programs stay in the same record store with their membership and
// content intact. Only administrators can inspect and restore this archive.
func (s server) programArchiveList(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, true)
	if !ok {
		return
	}
	items := []programView{}
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		var all []programArchive
		if err := tx.List(programArchives, &all); err != nil {
			return err
		}
		for _, archived := range all {
			view := archived.Program.view(u.ID)
			view.DeletedAt = archived.DeletedAt
			view.RestoredAt = archived.RestoredAt
			items = append(items, view)
		}
		return nil
	})
	sort.Slice(items, func(i, j int) bool {
		if items[i].DeletedAt != items[j].DeletedAt {
			return items[i].DeletedAt > items[j].DeletedAt
		}
		return items[i].ID > items[j].ID
	})
	send(w, http.StatusOK, map[string]any{"items": items}, err)
}

func (s server) programCreate(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, true)
	if !ok {
		return
	}
	var in programInput
	if !platform.Decode(w, r, &in) {
		return
	}
	if err := in.validate(); err != nil {
		send(w, 0, nil, err)
		return
	}
	p := program{ID: platform.NewID("PRG-"), programInput: in, CreatedAt: now(), Members: map[string]bool{}}
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		if err := tx.Put(programs, p.ID, p); err != nil {
			return err
		}
		return record(tx, u.ID, "create", p.ID)
	})
	send(w, http.StatusCreated, map[string]any{"program": p.view(u.ID)}, err)
}

// Keep join/leave explicit. A retry cannot accidentally toggle the membership back.
func (p *program) apply(userID, action string) (bool, error) {
	if p.Members == nil {
		p.Members = map[string]bool{}
	}
	switch action {
	case "join":
		if p.Members[userID] {
			return false, nil
		}
		if p.Closed {
			return false, conflict("Pendaftaran sudah ditutup.")
		}
		if p.Quota > 0 && len(p.Members) >= p.Quota {
			return false, conflict("Kuota pendaftaran penuh.")
		}
		p.Members[userID] = true
	case "leave":
		if !p.Members[userID] {
			return false, nil
		}
		delete(p.Members, userID)
	case "close", "open":
		if p.Closed == (action == "close") {
			return false, nil
		}
		p.Closed = action == "close"
	default:
		return false, missing()
	}
	return true, nil
}

func (s server) programAction(w http.ResponseWriter, r *http.Request) {
	action := r.PathValue("action")
	staff := action == "open" || action == "close" || action == "edit" || action == "delete" || action == "restore"
	u, ok := s.signedIn(w, r, staff)
	if !ok {
		return
	}
	if !staff && u.Role != "warga" && u.Role != "komunitas" {
		platform.Error(w, 403, "Pendaftaran hanya untuk warga dan komunitas.")
		return
	}
	var in programInput
	if action == "edit" {
		if !platform.Decode(w, r, &in) {
			return
		}
		if err := in.validate(); err != nil {
			send(w, 0, nil, err)
			return
		}
	} else if !platform.Decode(w, r, &struct{}{}) {
		return
	}
	var p program
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		ok, err := tx.Get(programs, r.PathValue("id"), &p)
		if err != nil {
			return err
		}
		if !ok {
			return missing()
		}
		if action == "delete" {
			if p.DeletedAt != "" {
				return conflict("Program sudah ada di riwayat penghapusan.")
			}
			archive := programArchive{ID: platform.NewID("ARC-"), Program: p, DeletedAt: now(), DeletedBy: u.ID}
			if err := tx.Put(programArchives, archive.ID, archive); err != nil {
				return err
			}
			p.DeletedAt, p.DeletedBy, p.ArchiveID = archive.DeletedAt, u.ID, archive.ID
		} else if action == "restore" {
			if p.DeletedAt == "" {
				return conflict("Program ini masih aktif.")
			}
			var archived programArchive
			found, err := tx.Get(programArchives, p.ArchiveID, &archived)
			if err != nil {
				return err
			}
			if !found || archived.RestoredAt != "" {
				return conflict("Riwayat program tidak dapat dipulihkan. Muat ulang daftar.")
			}
			archived.RestoredAt, archived.RestoredBy = now(), u.ID
			if err := tx.Put(programArchives, archived.ID, archived); err != nil {
				return err
			}
			p.DeletedAt, p.DeletedBy, p.ArchiveID = "", "", ""
		} else if p.DeletedAt != "" {
			return conflict("Pulihkan program dari riwayat sebelum mengubahnya.")
		} else if action == "edit" {
			if in.Kind != p.Kind {
				return invalid("Jenis program tidak dapat diubah.")
			}
			if in.Quota > 0 && in.Quota < len(p.Members) {
				return conflict("Kuota tidak boleh kurang dari jumlah peserta.")
			}
			p.programInput = in
		} else {
			changed, err := p.apply(u.ID, action)
			if err != nil || !changed {
				return err
			}
		}
		if err := tx.Put(programs, p.ID, p); err != nil {
			return err
		}
		if err := record(tx, u.ID, action, p.ID); err != nil {
			return err
		}
		if !staff {
			msg := "Pendaftaran Anda telah tercatat di CIVORA."
			if action == "leave" {
				msg = "Pendaftaran Anda telah dibatalkan."
			}
			link := "#komunitas"
			if p.Kind == "campaign" {
				link += "/kampanye"
			}
			return platform.Notify(tx, u.ID, p.Title, msg, link)
		}
		return nil
	})
	send(w, http.StatusOK, map[string]any{"program": p.view(u.ID)}, err)
}
