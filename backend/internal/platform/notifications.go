package platform

import (
	"errors"
	"net/http"
	"strings"
	"time"
)

type Notification struct {
	ID        string `json:"id"`
	UserID    string `json:"userId"`
	Title     string `json:"title"`
	Message   string `json:"message"`
	Link      string `json:"link"`
	CreatedAt string `json:"createdAt"`
	Read      bool   `json:"read"`
}

func Notify(tx *Tx, userID, title, message, link string) error {
	if !tx.writable {
		return errReadOnly
	}
	if userID == "" || title == "" || (link != "" && !strings.HasPrefix(link, "#")) {
		return errors.New("invalid notification recipient, title or destination")
	}
	_, err := tx.sql.ExecContext(tx.ctx, `INSERT INTO civora_notifications(id,user_id,title,message,link) VALUES($1,$2,$3,$4,$5)`, NewID("ntf-"), userID, title, message, link)
	return err
}
func (a *App) notifications(w http.ResponseWriter, r *http.Request) {
	u, ok := a.require(w, r)
	if !ok {
		return
	}
	rows, err := a.Store.db.QueryContext(r.Context(), `SELECT id,user_id,title,message,link,created_at,read_at IS NOT NULL
 FROM civora_notifications WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 500`, u.ID)
	if err != nil {
		Error(w, 503, "Notifikasi belum tersedia.")
		return
	}
	defer rows.Close()
	items := []Notification{}
	for rows.Next() {
		var n Notification
		var created time.Time
		if err = rows.Scan(&n.ID, &n.UserID, &n.Title, &n.Message, &n.Link, &created, &n.Read); err != nil {
			Error(w, 503, "Notifikasi tidak terbaca.")
			return
		}
		n.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		items = append(items, n)
	}
	if err = rows.Err(); err != nil {
		Error(w, 503, "Notifikasi belum lengkap.")
		return
	}
	JSON(w, 200, map[string]any{"items": items})
}
func (a *App) markRead(w http.ResponseWriter, r *http.Request) {
	u, ok := a.require(w, r)
	if !ok {
		return
	}
	result, err := a.Store.db.ExecContext(r.Context(), `UPDATE civora_notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2`, r.PathValue("id"), u.ID)
	if err != nil {
		Error(w, 503, "Perubahan belum tersimpan.")
		return
	}
	if n, e := result.RowsAffected(); e != nil || n != 1 {
		Error(w, 404, "Notifikasi tidak ditemukan.")
		return
	}
	JSON(w, 200, map[string]bool{"ok": true})
}
