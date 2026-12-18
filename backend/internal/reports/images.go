package reports

import (
	"bytes"
	"civora/backend/internal/platform"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"mime"
	"net/http"
	"strconv"
)

const maxPhoto = 5 << 20

var decodeSlots = make(chan struct{}, 2)

// Re-encode instead of trusting file extensions, client MIME, or EXIF. Bound
// both wire bytes and decoded pixel count. Files are served only via the
// corresponding report's authorized photo endpoint, never the static webroot.
func normalizePhoto(src io.Reader) ([]byte, error) {
	raw, err := io.ReadAll(io.LimitReader(src, maxPhoto+1))
	if err != nil || len(raw) > maxPhoto {
		return nil, invalid("Ukuran foto maksimal 5 MiB.")
	}
	cfg, kind, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || (kind != "jpeg" && kind != "png") || cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > 8192 || cfg.Height > 8192 || int64(cfg.Width)*int64(cfg.Height) > 13000000 {
		return nil, invalid("Gunakan JPEG atau PNG hingga 13 megapiksel.")
	}
	select {
	case decodeSlots <- struct{}{}:
		defer func() { <-decodeSlots }()
	default:
		return nil, &problem{429, "Pemroses gambar sedang sibuk. Silakan coba lagi."}
	}
	img, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, invalid("Gambar tidak dapat dibaca.")
	}
	var out bytes.Buffer
	if jpeg.Encode(&out, img, &jpeg.Options{Quality: 84}) != nil || out.Len() > maxPhoto {
		return nil, invalid("Foto terlalu besar. Gunakan foto yang lebih kecil.")
	}
	return out.Bytes(), nil
}

func parse(w http.ResponseWriter, r *http.Request) (input, []byte, bool) {
	var in input
	media, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if media == "application/json" {
		if !platform.Decode(w, r, &in) {
			return in, nil, false
		}
		in.clean()
		return in, nil, true
	}
	if media != "multipart/form-data" {
		platform.Error(w, 415, "Kirim JSON atau formulir dengan foto.")
		return in, nil, false
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxPhoto+(128<<10))
	if err := r.ParseMultipartForm(maxPhoto + (128 << 10)); err != nil {
		platform.Error(w, 400, "Formulir tidak valid atau foto melebihi 5 MiB.")
		return in, nil, false
	}
	defer r.MultipartForm.RemoveAll()
	fields := map[string]*string{"title": &in.Title, "category": &in.Category, "description": &in.Description, "district": &in.District, "kelurahan": &in.Kelurahan,
		"urgency": &in.Urgency, "address": &in.Address, "action": &in.Action, "reason": &in.Reason, "agencyId": &in.AgencyID, "targetId": &in.TargetID}
	bad := func() (input, []byte, bool) {
		platform.Error(w, 400, "Isi formulir tidak sesuai.")
		return input{}, nil, false
	}
	for k, values := range r.MultipartForm.Value {
		if len(values) != 1 || len(values[0]) > 6400 {
			return bad()
		}
		if k == "photo" && values[0] == "" {
			continue
		}
		if k == "version" {
			n, err := strconv.Atoi(values[0])
			if err != nil {
				return bad()
			}
			in.Version = n
			continue
		}
		field, ok := fields[k]
		if !ok {
			return bad()
		}
		*field = values[0]
	}
	in.clean()
	if len(r.MultipartForm.File) == 0 {
		return in, nil, true
	}
	if len(r.MultipartForm.File) != 1 || len(r.MultipartForm.File["photo"]) != 1 {
		return bad()
	}
	f, err := r.MultipartForm.File["photo"][0].Open()
	if err != nil {
		return bad()
	}
	defer f.Close()
	data, err := normalizePhoto(f)
	if err != nil {
		sendError(w, err)
		return in, nil, false
	}
	return in, data, true
}
