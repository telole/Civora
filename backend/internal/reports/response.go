package reports

import (
	"civora/backend/internal/platform"
	"time"
)

// This is an allowlist, not a sanitized copy of the persistence document.
// It intentionally has no user identifiers, raw audit array or precise coordinates.
type view struct {
	ID          string    `json:"id"`
	Title       string    `json:"title"`
	District    string    `json:"district"`
	Kelurahan   string    `json:"kelurahan"`
	Category    string    `json:"category"`
	Status      string    `json:"status"`
	AgencyID    string    `json:"agencyId"`
	Urgency     string    `json:"urgency"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
	Version     int       `json:"version"`
	Actions     []string  `json:"actions"`
	Mine        bool      `json:"mine"`
	Followed    bool      `json:"followed"`
	Description string    `json:"description,omitempty"`
	Address     string    `json:"address,omitempty"`
	Escalation  string    `json:"escalation,omitempty"`
	Appeal      string    `json:"appeal,omitempty"`
	TransferTo  string    `json:"transferTo,omitempty"`
	MergedInto  string    `json:"mergedInto,omitempty"`
	BeforePhoto string    `json:"beforePhoto,omitempty"`
	AfterPhoto  string    `json:"afterPhoto,omitempty"`
	History     []archive `json:"history,omitempty"`
	Timeline    []step    `json:"timeline,omitempty"`
}

type archive struct {
	At             time.Time `json:"closedAt"`
	Photo          string    `json:"afterPhoto"`
	Disputed       time.Time `json:"disputedAt"`
	ContestedPhoto string    `json:"disputePhoto,omitempty"`
	Reason         string    `json:"disputeReason,omitempty"`
}
type step struct {
	At     time.Time `json:"at"`
	Status string    `json:"status"`
	Kind   string    `json:"action,omitempty"`
	Note   string    `json:"reason,omitempty"`
	Unit   string    `json:"agencyId,omitempty"`
	Target string    `json:"targetId,omitempty"`
}

func (r *Report) photoURL(id string) string {
	if id == "" {
		return ""
	}
	return "/api/v1/reports/" + r.ID + "/photos/" + id
}
func (r *Report) allowsImage(id string, u platform.User) bool {
	if id == "" {
		return false
	}
	if r.Closure != nil && r.Closure.Photo == id {
		return true
	}
	if r.BeforePhoto == id {
		return r.canSeeIntake(u)
	}
	for _, c := range r.History {
		if c.Closed.Photo == id {
			return true
		}
		if c.Photo == id {
			return u.ID != "" && (u.ID == c.By || r.canReview(u))
		}
	}
	return false
}
func (r *Report) project(u platform.User, detail bool) view {
	v := view{ID: r.ID, Title: r.Title, District: r.District, Kelurahan: r.Kelurahan, Category: r.Category, Status: r.Status, AgencyID: r.AgencyID, Urgency: r.Urgency, CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt,
		Version: r.Version, Actions: r.actions(u), Mine: u.ID != "" && u.ID == r.Author, Followed: r.Followers[u.ID], MergedInto: r.MergeTarget}
	reviewer := r.canReview(u)
	if !r.canSeeIntake(u) {
		v.Title = categoryNames[r.Category] + " di Kel. " + r.Kelurahan
	}
	if r.Pending != nil {
		v.TransferTo = r.Pending.To
	}
	if v.Mine || reviewer {
		v.Appeal = r.Appeal
		v.Escalation = r.Escalation
	}
	// The gallery uses only the currently published Tuntas evidence. Before
	// photos, old evidence and objections belong to the scoped detail view.
	if r.Closure != nil && (detail || r.Status == "tuntas") {
		v.AfterPhoto = r.photoURL(r.Closure.Photo)
	}
	if !detail {
		return v
	}
	if r.canSeeIntake(u) {
		v.Description = r.Description
		v.Address = r.Address
		v.BeforePhoto = r.photoURL(r.BeforePhoto)
	}
	for _, c := range r.History {
		item := archive{At: c.Closed.At, Photo: r.photoURL(c.Closed.Photo), Disputed: c.At}
		if reviewer || u.ID == c.By {
			item.ContestedPhoto = r.photoURL(c.Photo)
			item.Reason = c.Reason
		}
		v.History = append(v.History, item)
	}
	for _, e := range r.Events {
		s := step{At: e.At, Status: e.Status}
		switch {
		case reviewer:
			s.Kind = e.Kind
			s.Note = e.Note
			s.Unit = e.Unit
			s.Target = e.Target
		case v.Mine && (e.Kind == "reject" || e.Kind == "appeal" || e.Kind == "accept_appeal" || e.Kind == "reject_appeal"):
			s.Kind = e.Kind
			s.Note = e.Note
		default:
			if len(v.Timeline) > 0 && v.Timeline[len(v.Timeline)-1].Status == e.Status {
				continue
			}
		}
		v.Timeline = append(v.Timeline, s)
	}
	return v
}

func (r *Report) detail(u platform.User, users []platform.User) map[string]any {
	active := []unit{}
	if worker(u) && r.canReview(u) {
		active = r.destinations(u, users)
	}
	return map[string]any{"report": r.project(u, true), "units": units, "destinations": active}
}
