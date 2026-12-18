// Package services tracks requests for assistance in CIVORA. Nothing in this
// package transmits a request or identity to a government system.
package services

// Service is a public directory entry. Schedules, fees and official SLAs change
// independently of CIVORA; the linked government sites are the sources of truth.
type Service struct {
	Slug         string `json:"slug"`
	Title        string `json:"title"`
	AgencyID     string `json:"agencyId"`
	Agency       string `json:"agency"`
	Category     string `json:"category"`
	Summary      string `json:"summary"`
	OfficialURL  string `json:"officialUrl"`
	GuideURL     string `json:"guideUrl,omitempty"`
	Illustration string `json:"illustration"`
	Requestable  bool   `json:"requestable"`
	Address      string `json:"address,omitempty"`
}

var catalog = []Service{
	{
		Slug: "sidnok-adminduk", Title: "Si D’nok · Dokumen kependudukan",
		AgencyID: "disdukcapil", Agency: "Disdukcapil Kota Semarang", Category: "Kependudukan",
		Summary:      "Cari informasi tentang pengajuan dokumen kependudukan digital di Si D’nok.",
		OfficialURL:  "https://sidnok.semarangkota.go.id/",
		GuideURL:     "https://ppid.semarangkota.go.id/kb/si-dnok-sistem-informasi-dokumen-online-kependudukan-kota-semarang/",
		Illustration: "assets/img/svc-admin.webp", Requestable: true,
	},
	{
		Slug: "epuskesmas-pustaka", Title: "e-Puskesmas · Pendaftaran daring",
		AgencyID: "dinkes", Agency: "Dinas Kesehatan Kota Semarang", Category: "Kesehatan",
		Summary:      "Pilih puskesmas dan poli, lihat antrean, atau periksa pendaftaran di portal Dinas Kesehatan.",
		OfficialURL:  "https://epuskesmas.dinkes.semarangkota.go.id/",
		Illustration: "assets/img/svc-health.webp", Requestable: true,
	},
	{
		Slug: "bapenda-lakone-pbb", Title: "Pajak daerah · LAKONE dan e-SPPT PBB",
		AgencyID: "bapenda", Agency: "Bapenda Kota Semarang", Category: "Pajak daerah",
		Summary:      "Temukan layanan pajak daerah dan informasi pengecekan SPPT secara daring.",
		OfficialURL:  "https://bapenda.semarangkota.go.id/",
		GuideURL:     "https://bapenda.semarangkota.go.id/storage/file/aF9bj6uc20250704064925.pdf#page=8",
		Illustration: "assets/img/svc-admin.webp", Requestable: true,
	},
	{
		Slug: "dpmptsp-perizinan", Title: "Perizinan berusaha dan nonberusaha",
		AgencyID: "dpmptsp", Agency: "DPMPTSP Kota Semarang", Category: "Perizinan",
		Summary:      "Periksa jenis izin daerah, persyaratan, biaya dan tahapan pengajuan di portal DPMPTSP.",
		OfficialURL:  "https://izin.semarangkota.go.id/izin/index",
		Illustration: "assets/img/svc-hero.webp", Requestable: true,
		Address: "Jl. Urip Sumoharjo KM 17, Mangkang Kulon, Tugu, Kota Semarang",
	},
	{
		Slug: "mpp-semarang-mangkang", Title: "Mal Pelayanan Publik Mangkang",
		AgencyID: "dpmptsp", Agency: "DPMPTSP Kota Semarang", Category: "Loket terpadu",
		Summary:      "Lihat informasi penyelenggara dan lokasi pelayanan terpadu sebelum berkunjung.",
		OfficialURL:  "https://direktori.semarangkota.go.id/item/dinas-penanaman-modal-dan-pelayanan-terpadu-satu-pintu/",
		Illustration: "assets/img/svc-hero.webp",
		Address:      "Terminal Tipe A Mangkang, lantai 2, Kota Semarang",
	},
	{
		Slug: "dlh-sampah-lingkungan", Title: "Sampah dan lingkungan",
		AgencyID: "dlh", Agency: "Dinas Lingkungan Hidup Kota Semarang", Category: "Lingkungan",
		Summary:      "Baca informasi pengelolaan sampah, kebersihan dan layanan lingkungan hidup.",
		OfficialURL:  "https://dlh.semarangkota.go.id/",
		Illustration: "assets/img/svc-waste.webp",
		Address:      "Jl. Tapak Raya, Tugurejo, Tugu, Kota Semarang",
	},
}

func lookup(slug string) (Service, bool) {
	for _, s := range catalog {
		if s.Slug == slug {
			return s, true
		}
	}
	return Service{}, false
}
