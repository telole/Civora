package community

import (
	"net/http"
	"sort"
	"strings"

	"civora/backend/internal/platform"
)

type flag struct {
	UserID    string `json:"userId"`
	Reason    string `json:"reason"`
	CreatedAt string `json:"createdAt"`
}

type moderation struct {
	ID           string `json:"id"`
	TopicID      string `json:"topicId"`
	CommentID    string `json:"commentId,omitempty"`
	CreatedAt    string `json:"createdAt"`
	Flags        []flag `json:"flags"`
	Decision     string `json:"decision,omitempty"`
	DecisionNote string `json:"decisionNote,omitempty"`
	DecidedAt    string `json:"decidedAt,omitempty"`
	DecidedBy    string `json:"decidedBy,omitempty"`
}

// No user identifiers in the Admin's inbox. The decision is recorded privately
// alongside the original flags so moderators cannot inadvertently publish notes.
type moderationView struct {
	ID        string   `json:"id"`
	TopicID   string   `json:"topicId"`
	CommentID string   `json:"commentId,omitempty"`
	Kind      string   `json:"kind"`
	Title     string   `json:"title"`
	Text      string   `json:"text"`
	CreatedAt string   `json:"createdAt"`
	Reasons   []string `json:"reasons"`
}

func (c *moderation) view(t *topic) (moderationView, error) {
	_, text, err := t.target(c.CommentID)
	if err != nil {
		return moderationView{}, err
	}
	kind := "topic"
	if c.CommentID != "" {
		kind = "comment"
	}
	out := moderationView{ID: c.ID, TopicID: c.TopicID, CommentID: c.CommentID, Kind: kind, Title: t.Title, Text: text, CreatedAt: c.CreatedAt}
	for _, f := range c.Flags {
		out.Reasons = append(out.Reasons, f.Reason)
	}
	return out, nil
}

func (s server) flagContent(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, false)
	if !ok {
		return
	}
	var in struct {
		Reason    string `json:"reason"`
		CommentID string `json:"commentId"`
	}
	if !platform.Decode(w, r, &in) {
		return
	}
	in.Reason = strings.TrimSpace(in.Reason)
	if !validText(in.Reason, 5, 500) {
		send(w, 0, nil, invalid("Alasan pelaporan harus berisi 5–500 karakter."))
		return
	}
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		t, err := getTopic(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		if _, _, err := t.target(in.CommentID); err != nil {
			return err
		}
		var pending []moderation
		if err := tx.List(cases, &pending); err != nil {
			return err
		}
		// One inbox row per target, even if several residents flagged it.
		item := moderation{ID: platform.NewID("MOD-"), TopicID: t.ID, CommentID: in.CommentID, CreatedAt: now()}
		for _, c := range pending {
			if c.TopicID == t.ID && c.CommentID == in.CommentID {
				item = c
				break
			}
		}
		for _, f := range item.Flags {
			if f.UserID == u.ID {
				return nil
			}
		}
		item.Flags = append(item.Flags, flag{u.ID, in.Reason, now()})
		if err := tx.Put(cases, item.ID, item); err != nil {
			return err
		}
		if len(item.Flags) == 1 {
			users, err := tx.Users()
			if err != nil {
				return err
			}
			for _, v := range users {
				if v.Role == "admin" {
					if err := platform.Notify(tx, v.ID, "Moderasi Forum Warga", "Ada konten yang perlu ditinjau.", "#tugas/moderasi"); err != nil {
						return err
					}
				}
			}
		}
		return nil
	})
	send(w, http.StatusOK, map[string]bool{"received": true}, err)
}

func (s server) moderationList(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.signedIn(w, r, true); !ok {
		return
	}
	items := []moderationView{}
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		var pending []moderation
		if err := tx.List(cases, &pending); err != nil {
			return err
		}
		byTopic := map[string]*topic{}
		for _, c := range pending {
			t := byTopic[c.TopicID]
			if t == nil {
				var err error
				t, err = getTopic(tx, c.TopicID)
				if err != nil {
					return err
				}
				byTopic[c.TopicID] = t
			}
			item, err := c.view(t)
			if err != nil {
				return err
			}
			items = append(items, item)
		}
		return nil
	})
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt < items[j].CreatedAt })
	send(w, http.StatusOK, map[string]any{"items": items}, err)
}

func resolve(tx *platform.Tx, c moderation, adminID, action, reason string) error {
	c.Decision = action
	c.DecisionNote = reason
	c.DecidedBy = adminID
	c.DecidedAt = now()
	if err := tx.Put("community_decisions", c.ID, c); err != nil {
		return err
	}
	if err := tx.Delete(cases, c.ID); err != nil {
		return err
	}
	outcome := "Konten yang Anda laporkan tetap ditampilkan."
	link := "#musyawarah/" + c.TopicID
	if action == "hide" {
		outcome = "Konten yang Anda laporkan telah disembunyikan."
		if c.CommentID == "" {
			link = "#musyawarah"
		}
	}
	if action == "parent_hidden" {
		outcome = "Topik induk telah disembunyikan. Tinjauan komentar ditutup."
		link = "#musyawarah"
	}
	for _, f := range c.Flags {
		if err := platform.Notify(tx, f.UserID, "Hasil moderasi Forum Warga", outcome, link); err != nil {
			return err
		}
	}
	return nil
}

func (s server) moderationDecision(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, true)
	if !ok {
		return
	}
	var in struct {
		Action string `json:"action"`
		Reason string `json:"reason"`
	}
	if !platform.Decode(w, r, &in) {
		return
	}
	in.Reason = strings.TrimSpace(in.Reason)
	if !validText(in.Reason, 5, 500) || (in.Action != "keep" && in.Action != "hide") {
		send(w, 0, nil, invalid("Pilih keputusan dan isi alasannya (5–500 karakter)."))
		return
	}
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		var c moderation
		found, err := tx.Get(cases, r.PathValue("id"), &c)
		if err != nil {
			return err
		}
		if !found {
			return conflict("Laporan moderasi sudah ditinjau atau tidak tersedia.")
		}
		t, err := getTopic(tx, c.TopicID)
		if err != nil {
			return err
		}
		target, _, err := t.target(c.CommentID)
		if err != nil {
			return err
		}
		if in.Action == "hide" {
			target.Hidden = true
			if err := tx.Put(topics, t.ID, t); err != nil {
				return err
			}
			// A removed topic makes the entire conversation inaccessible. Archive
			// orphaned cases explicitly without deciding against individual replies.
			if c.CommentID == "" {
				var pending []moderation
				if err := tx.List(cases, &pending); err != nil {
					return err
				}
				for _, child := range pending {
					if child.TopicID == t.ID && child.CommentID != "" {
						if err := resolve(tx, child, u.ID, "parent_hidden", "Topik induk disembunyikan."); err != nil {
							return err
						}
					}
				}
			}
			if err := platform.Notify(tx, target.ActorID, "Keputusan moderasi", "Salah satu kiriman Anda disembunyikan oleh Admin.", "#musyawarah"); err != nil {
				return err
			}
		}
		return resolve(tx, c, u.ID, in.Action, in.Reason)
	})
	send(w, http.StatusOK, map[string]string{"decision": in.Action}, err)
}
