package community

import (
	"net/http"
	"sort"
	"strings"

	"civora/backend/internal/platform"
)

type topicInput struct {
	Title    string `json:"title"`
	District string `json:"district"`
	Body     string `json:"body"`
	ReportID string `json:"reportId,omitempty"`
}

type post struct {
	ID         string          `json:"id"`
	ActorID    string          `json:"actorId"`
	Author     string          `json:"author"`
	CreatedAt  string          `json:"createdAt"`
	Hidden     bool            `json:"hidden"`
	Supporters map[string]bool `json:"supporters"`
}

type topic struct {
	post
	topicInput
	Comments []comment `json:"comments"`
}

type comment struct {
	post
	Text     string `json:"text"`
	ParentID string `json:"parentId,omitempty"`
}

type publicPost struct {
	ID        string `json:"id"`
	Author    string `json:"author"`
	CreatedAt string `json:"createdAt"`
	Supports  int    `json:"supports"`
	Supported bool   `json:"supported"`
}

type publicTopic struct {
	publicPost
	topicInput
	CommentCount int `json:"commentCount"`
}

type publicComment struct {
	publicPost
	Text     string `json:"text"`
	ParentID string `json:"parentId,omitempty"`
}

func newPost(prefix string, u platform.User) post {
	return post{ID: platform.NewID(prefix), ActorID: u.ID, Author: roleLabel(u), CreatedAt: now(), Supporters: map[string]bool{}}
}

func (p *post) view(viewer string) publicPost {
	return publicPost{p.ID, p.Author, p.CreatedAt, len(p.Supporters), viewer != "" && p.Supporters[viewer]}
}

func (t *topic) summary(viewer string) publicTopic {
	count := 0
	for _, c := range t.Comments {
		if !c.Hidden {
			count++
		}
	}
	return publicTopic{t.view(viewer), t.topicInput, count}
}

// Never copy excerpts into stored replies. Once a parent is hidden, its ID and
// text are no longer in this projection, but independent child replies survive.
func (t *topic) visibleComments(viewer string) []publicComment {
	visible := map[string]bool{}
	out := []publicComment{}
	for _, c := range t.Comments {
		if c.Hidden {
			continue
		}
		visible[c.ID] = true
		parent := ""
		if visible[c.ParentID] {
			parent = c.ParentID
		}
		out = append(out, publicComment{c.view(viewer), c.Text, parent})
	}
	return out
}

func getTopic(tx *platform.Tx, id string) (*topic, error) {
	var t topic
	ok, err := tx.Get(topics, id, &t)
	if err != nil {
		return nil, err
	}
	if !ok || t.Hidden {
		return nil, missing()
	}
	return &t, nil
}

func (t *topic) target(commentID string) (*post, string, error) {
	if t.Hidden {
		return nil, "", missing()
	}
	if commentID == "" {
		return &t.post, t.Body, nil
	}
	for i := range t.Comments {
		c := &t.Comments[i]
		if c.ID == commentID && !c.Hidden {
			return &c.post, c.Text, nil
		}
	}
	return nil, "", missing()
}

func (s server) topicList(w http.ResponseWriter, r *http.Request) {
	u, _ := s.app.Actor(r)
	reportID := r.URL.Query().Get("report")
	items := []publicTopic{}
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		var all []topic
		if err := tx.List(topics, &all); err != nil {
			return err
		}
		for _, t := range all {
			if t.Hidden || reportID != "" && reportID != t.ReportID {
				continue
			}
			items = append(items, t.summary(u.ID))
		}
		return nil
	})
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt > items[j].CreatedAt })
	send(w, 200, map[string]any{"items": items, "districts": districts}, err)
}

func (s server) topicCreate(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, false)
	if !ok {
		return
	}
	var in topicInput
	if !platform.Decode(w, r, &in) {
		return
	}
	in.Title = line(in.Title)
	in.Body = strings.TrimSpace(in.Body)
	in.District = district(in.District)
	in.ReportID = strings.TrimSpace(in.ReportID)
	if !validText(in.Title, 10, 110) || !validText(in.Body, 15, 500) || in.District == "" {
		send(w, 0, nil, invalid("Isi judul (10–110 karakter), kecamatan dan isi pembahasan (15–500 karakter)."))
		return
	}
	t := topic{post: newPost("MSW-", u), topicInput: in}
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		if in.ReportID != "" {
			if !strings.HasPrefix(in.ReportID, "CVR-") || len(in.ReportID) > 128 {
				return invalid("Kode laporan tidak valid.")
			}
			var ref struct {
				ID string `json:"id"`
			}
			exists, err := tx.Get("reports", in.ReportID, &ref)
			if err != nil {
				return err
			}
			if !exists || ref.ID != in.ReportID {
				return invalid("Laporan terkait tidak ditemukan.")
			}
		}
		if err := tx.Put(topics, t.ID, t); err != nil {
			return err
		}
		return record(tx, u.ID, "topic", t.ID)
	})
	send(w, 201, map[string]any{"topic": t.summary(u.ID)}, err)
}

func (s server) topicDetail(w http.ResponseWriter, r *http.Request) {
	u, _ := s.app.Actor(r)
	var response map[string]any
	err := s.app.Store.ViewContext(r.Context(), func(tx *platform.Tx) error {
		t, err := getTopic(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		response = map[string]any{"topic": t.summary(u.ID), "comments": t.visibleComments(u.ID)}
		return nil
	})
	send(w, 200, response, err)
}

func (s server) commentCreate(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, false)
	if !ok {
		return
	}
	var in struct {
		Text     string `json:"text"`
		ParentID string `json:"parentId"`
	}
	if !platform.Decode(w, r, &in) {
		return
	}
	in.Text = strings.TrimSpace(in.Text)
	if !validText(in.Text, 10, 500) {
		send(w, 0, nil, invalid("Komentar harus berisi 10–500 karakter."))
		return
	}
	c := comment{post: newPost("KOM-", u), Text: in.Text, ParentID: in.ParentID}
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		t, err := getTopic(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		if len(t.Comments) >= 1000 {
			return conflict("Diskusi ini telah mencapai batas komentar. Buka topik lanjutan.")
		}
		parent, _, err := t.target(c.ParentID)
		if err != nil {
			return err
		}
		recipient := parent.ActorID
		t.Comments = append(t.Comments, c)
		if err := tx.Put(topics, t.ID, t); err != nil {
			return err
		}
		if err := record(tx, u.ID, "comment", c.ID); err != nil {
			return err
		}
		if recipient != u.ID {
			return platform.Notify(tx, recipient, "Tanggapan baru", "Ada balasan pada diskusi yang Anda ikuti.", "#musyawarah/"+t.ID)
		}
		return nil
	})
	send(w, 201, map[string]any{"comment": publicComment{c.view(u.ID), c.Text, c.ParentID}}, err)
}

func (s server) support(w http.ResponseWriter, r *http.Request) {
	u, ok := s.signedIn(w, r, false)
	if !ok {
		return
	}
	var in struct {
		CommentID string `json:"commentId"`
		Supported *bool  `json:"supported"`
	}
	if !platform.Decode(w, r, &in) {
		return
	}
	if in.Supported == nil {
		send(w, 0, nil, invalid("Pilih tindakan dukungan."))
		return
	}
	var result publicPost
	err := s.app.Store.UpdateContext(r.Context(), func(tx *platform.Tx) error {
		t, err := getTopic(tx, r.PathValue("id"))
		if err != nil {
			return err
		}
		p, _, err := t.target(in.CommentID)
		if err != nil {
			return err
		}
		if p.Supporters == nil {
			p.Supporters = map[string]bool{}
		}
		if *in.Supported {
			p.Supporters[u.ID] = true
		} else {
			delete(p.Supporters, u.ID)
		}
		result = p.view(u.ID)
		return tx.Put(topics, t.ID, t)
	})
	send(w, 200, map[string]any{"post": result}, err)
}
