# Uji kesetaraan CIVORA

Jalankan dari direktori proyek React. Siapkan salinan **main** yang dipakai GitHub Pages, bukan branch bawaan **master**.

```sh
git clone --branch main https://github.com/voltakyy/civora-mockup.git ../civora-mockup
git -C ../civora-mockup checkout --detach 522fe9f8c2443e983a8f679e6c0b44aba5913f93
npm ci
npx playwright install chromium
npm run build
npm run test:parity -- --smoke
npm run test:parity
```

Jika kedua direktori sudah tersedia, tidak perlu mengkloning ulang. Pilih sumber dengan
`--reference ../civora-mockup --candidate dist`. Keduanya juga dapat berupa URL server
lokal, misalnya `--candidate http://127.0.0.1:5173/`. Untuk direktori lokal, skrip membuka
dua server sementara pada alamat loopback dan menutupnya setelah pengujian.
Jika menggunakan Chromium sistem, atur variabel lingkungan `CHROMIUM_PATH` ke berkas eksekusinya.

## Cakupan

- **Ukuran**: Chromium 1440 × 900 dan 390 × 844, skala 1, bahasa Indonesia, zona Asia/Jakarta. Opsi `--desktop` atau `--mobile` membatasi ukuran.
- **18 rute**: beranda, masuk, dashboard, peta, laporan, laporan/:id, lapor, layanan, layanan/:slug, musyawarah, musyawarah/:id, komunitas, aksi, analitik, transparansi, notifikasi, tugas, akun.
- **Simulasi**: tamu serta empat peran dari Mode Demo. Tidak memerlukan akun nyata. Tiap peran memakai konteks browser baru. Hanya data contoh lokal yang digunakan.
- **Mode cepat**: 24 skenario per ukuran, semua rute dan beberapa dasbor/ruang tugas peran lain.
- **Mode lengkap**: 109 skenario per ukuran, termasuk pembukaan tanpa hash, alias landing/login, rute tak dikenal, pengalihan tamu, delapan laporan, enam layanan, tiga topik, data tak ditemukan, pencarian, dialog, filter, pemeriksaan draf, empat tahap formulir, dan tab ruang tugas. Rincian ada di `scenarios.cjs`.
- Gunakan `--no-flows` untuk melewati skenario interaksi atau `--filter 'warga-lapor-'` untuk memilih ID dengan ekspresi reguler.

## Pembandingan

Skrip memeriksa rute akhir, peran, teks utama, judul, atribut kontrol, tautan,
isian, penanda peta, kegagalan aset, serta tangkapan layar seluruh halaman.
Animasi pembuka dan tombol Escape diperiksa terpisah. Saat mengambil gambar,
waktu dibekukan, gerakan dikurangi, animasi dan transisi dinonaktifkan, gambar
dimuat, dan kedua versi menggunakan font Plus Jakarta Sans lokal serta Leaflet
1.9.4. Ubin peta pihak ketiga diganti gambar transparan yang sama agar hasil
tidak bergantung pada layanan jaringan. Pengujian ini tidak memverifikasi
isi peta eksternal, setiap bingkai animasi, layanan asli, atau semua browser.

Opsi `--strict-pixels` mensyaratkan tiap piksel sama persis. Tanpa opsi ini, skrip
mencatat selisih pembulatan antialias Chromium jika **seluruh** selisih kanal
maksimal 6 dari 255 dan jumlah piksel berbeda maksimal 0,05% halaman. Ini tidak
berlaku untuk beda ukuran halaman atau data DOM. Jumlah piksel berbeda tetap
tercatat dan hasil identik dilaporkan terpisah.

Lihat `parity-results/results.json` atau tentukan `--out <folder>`. Jika berbeda,
tersedia pasangan `.html.png` dan `.react.png` serta data DOM dalam JSON. Piksel
yang berbeda ditandai pada `.diff.png`. Opsi `--keep-screens` menyimpan semua
tangkapan, termasuk yang cocok. Hasil gagal mengembalikan status bukan nol.

## Uji penerimaan perbaikan alur lintas peran

Kesetaraan dengan mockup lama dan kebenaran alur kerja adalah dua sasaran berbeda.
Untuk versi perbaikan, gunakan skenario fungsional sebagai syarat regresi:

```sh
npm ci
npx playwright install chromium --only-shell
npm run build
node tests/workflows.cjs --out=workflows-results.json
```

Gunakan `--desktop` atau `--mobile` untuk satu ukuran, `--filter=banding` untuk
satu kelompok, dan `--candidate=dist` untuk memilih build. Browser sistem
dapat dipilih via `CHROMIUM_PATH`. Pengujian menjalankan server loopback sementara,
menggunakan profil Chromium terpisah per skenario, dan memblokir jaringan luar.
Kode tidak mengirim formulir ke dinas. Penggantian peran memakai Mode Demo
dalam satu profil simulasi; hasilnya bukan sertifikasi RBAC server, sinkronisasi
antarperangkat, validitas tautan eksternal, atau pengujian Go.

Suite utama menjalankan 13 skenario pada 1440 × 900 dan 390 × 844:

- Tamu membuka peta dari halaman login, tetapi tetap tidak bisa membuka Dashboard.
- Banding milik pelapor dikembalikan ke Diterima dan keputusan internal tidak tampil pada detail publik.
- Unggahan sanggahan bertahan setelah muat ulang, foto penutupan lama menjadi arsip, pemisahan verifikator/penutup tetap berlaku.
- Penerima dapat menerima atau mengembalikan laporan dari antrean; kasus lama yang macet tetap bisa dipulihkan. Pengalihan A ke B tidak memberi hak penerimaan kepada C.
- Empat permohonan lokal sampai kepada empat operator masing-masing. Badge, tahapan status, notifikasi, tautan langsung dan riwayat hanya menampilkan tiket dalam kewenangan akun aktif.
- Laporan saya dan pantauan terpisah. Moderator mempertahankan topik dan menyembunyikan hanya komentar yang dilaporkan. Bagian privat tetap disaring dari tampilan tamu.
- Ringkasan Dashboard dan profil Akun tidak menduplikasi antrean. Tautan kampanye lama, pendaftaran relawan, pembatalan dan persistensinya diuji; angka proyek/SLA tanpa sumber tidak tampil lagi.
- Warga mengirim laporan baru dari empat langkah formulir. Komunitas memverifikasi, petugas berbeda menindaklanjuti dan menutup menggunakan foto unggahan, dan pelapor menerima notifikasi.

Untuk pengujian tambahan pada kegagalan penyimpanan, sanggahan berulang, migrasi,
hak unit dan moderasi, jalankan `tests/transfer-domain.cjs`,
`tests/appeal-evidence.cjs`, `tests/service-lifecycle.cjs` serta
`tests/access-moderation.cjs` dengan Node.

## Audit visual tiga versi, dengan server dan data nyata untuk uji

Ini terpisah dari uji demo di atas. Gunakan salinan kosong PostgreSQL lokal
bernama `civora_visual`, khusus untuk **data sintetis**, bukan DB produksi.
Siapkan `psql`, Chromium Playwright, dan dependensi proyek. Sediakan:

- `../civora-mockup`: HTML dan aset asli `522fe9f`, diperiksa dengan SHA-256;
- `../civora-before`: versi full-stack awal `f1e9537`;
- direktori saat ini: versi full-stack yang akan diuji.

Di **kedua** versi full-stack, jalankan dari root masing-masing:

```sh
npm ci
npm run build:live
mkdir -p bin
(cd backend && CGO_ENABLED=0 go build -trimpath -buildvcs=false -o ../bin/civora ./cmd/civora)
(cd backend && CGO_ENABLED=0 go build -trimpath -buildvcs=false -o ../bin/civoractl ./cmd/civoractl)
```

Di versi baru, isi `CIVORA_VISUAL_DATABASE_URL` untuk DB uji tersebut di
`127.0.0.1`. Jangan mencantumkan sandi di log. Pastikan port 4983 dan 4984
kosong. Jalankan:

```sh
CIVORA_QA_DISPOSABLE=1 node tests/live-visual.cjs \
  --reference ../civora-mockup \
  --before-web ../civora-before/dist --before-bin ../civora-before/bin/civora \
  --web dist --bin bin --out ../civora-visual
```

Runner menyalakan tiga server loopback. Kedua server Go menggunakan DB
yang sama, tetapi sesi terpisah. Skenario membuat delapan laporan dengan
status sesuai contoh, tiga grup, dua kampanye, dan tiga topik lewat API
resmi aplikasi. Hanya HTML acuan yang memakai mode demo. Jumlah dukungan,
tenggat, koordinat privat dan statistik proyek tidak disalin ke sistem live.

`matrix.json` menyimpan 18 rute × dua ukuran, tipe pengecualian, hasil
render, nama dan SHA-256 setiap gambar, selisih piksel mentah terhadap
versi awal dan mockup. Layar daftar akun diperiksa terpisah. Sufiks berkas
gambar: `before` (full-stack awal), `after` (rilis ini), `reference` (HTML).
Login dan pendaftaran diuji agar tetap cocok dengan versi full-stack awal.
Kesamaan persis antarlingkungan dipengaruhi versi browser dan font.
Secara default, beda piksel terhadap HTML dicatat tetapi tidak menggagalkan
uji alur/struktur. Tambah `--strict-pixels` untuk menggagalkan uji jika
ada satu piksel pun yang berbeda dengan HTML. Ubin peta eksternal dibuat
transparan di semua versi; tidak ada pengiriman ke layanan di luar aplikasi.
Gunakan DB kosong baru untuk mengulang pengujian.
