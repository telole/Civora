# Civora — hasil pengujian live lokal

18 Desember 2026. Acuan adalah frontend/src/live dari Civora-main.zip, Go dan PostgreSQL lokal. AUDIT.md mendokumentasikan pemeriksaan demo sebelumnya. Tidak ada deployment ke situs publik.

## Hasil yang dapat diperiksa

- Buka http://127.0.0.1:8080/#masuk. Pada komputer ini port 5173 mengarahkan permintaan halaman utama ke server tersebut. Login menggunakan nama pengguna dan kata sandi. Di Chrome pada lebar 1440 dan 390 piksel, judul panel sama dengan versi live dan jumlah kolom telepon OTP nol. Intro tampil dengan nol tombol dan ditutup otomatis. Tidak ada uji kesamaan piksel seluruh halaman.
- Akun lokal menggunakan nama warga.demo, komunitas.demo, petugas.demo dan admin.demo dengan kata sandi simulasi CivoraDemo2026!. Jangan gunakan akun ini di luar lingkungan lokal. Tersedia pula akun petugas layanan menurut kode dinas, misalnya dinkes.demo.
- Pada saat pengecekan terdapat 7 laporan, 6 topik, 7 komentar, 6 program dan 4 tiket untuk pemohon. Ini termasuk data hasil pengujian. Tiket tetap mengikuti hak akses. Pencarian dan filter dimulai tanpa pembatas. Persetujuan, sasaran penggabungan laporan dan keputusan petugas memerlukan pilihan pengguna. Contoh isian hanya aktif pada build dengan CIVORA_LOCAL_EXAMPLES=1 di host lokal. Memeriksa JS build produksi tidak menemukan nama login warga, kata sandi contoh, formulir OTP atau tombol lewati.
- 17 tes Go lulus dengan PostgreSQL terpisah. 17 kelompok tes frontend/tests/live.cjs lulus dengan API riil lokal, 19 tangkapan layar, 11 akun uji, 40 rekaman, 4 lampiran dan 70 notifikasi. Termasuk pendaftaran, penyuntingan profil, pengalihan dan pengembalian tugas, banding, sanggahan, 4 antrean layanan, moderasi, kampanye serta persistensi setelah server dimulai ulang. Di Windows digunakan adaptasi sementara pada port 18080, ekstensi .exe, klien pg untuk kueri verifikasi dan pemeriksaan HTTP /readyz. Status keluar SIGTERM khusus Unix tidak diuji. Ubin peta disimulasikan di rangkaian ini. Pengujian lokasi terpisah memakai layanan nyata.
- Setelah uji lengkap, judul contoh dibuat netral dan perpindahan kecamatan diperbarui. Kedua build, login, pemeriksaan foto contoh dan ringkasan formulir diuji ulang. Tidak semua 17 kelompok diulang sesudah perubahan terakhir.

## Temuan logika

### 1. Validasi kata sandi tidak seragam — terkonfirmasi, masih terbuka

Di #daftar, gunakan isian lokal dan ganti kata sandi dengan 12 spasi. Formulir lolos checkValidity dan mengirim POST. Server menjawab HTTP 400 karena kata sandi hanya berisi spasi. Akun tidak dibuat. frontend/src/live/Auth.tsx baris 18 memeriksa jumlah karakter dan byte saja. backend/internal/platform/identity.go baris 65 juga memeriksa strings.TrimSpace. Pengguna baru menerima pesan kesalahan setelah permintaan ke server. Saran untuk pendaftaran dan perubahan kata sandi adalah memeriksa value.trim().length > 0 tanpa mengubah kata sandi yang dikirim. Uji perubahan kata sandi dengan spasi belum direproduksi di browser.

### 2. Data lokasi bisa saling bertentangan — ditangani sebagian

Saat pengiriman uji, judul contoh menyebut Pandanaran setelah pin dipindahkan ke Simpang Lima. Judul kini netral. Di frontend/src/live/ReportWizard.tsx fungsi pick, berpindah dari satu kecamatan yang sudah dipilih ke kecamatan lain sekarang mengosongkan patokan lama, pin, RT dan RW. Jika layanan tidak menemukan kecamatan, pengguna masih bisa mengisi wilayah manual tanpa menghapus pin. Server memvalidasi pasangan kecamatan dan kelurahan. Server belum memeriksa apakah koordinat berada di dalam poligon wilayah tersebut. Koreksi manual bisa menghasilkan ketidaksesuaian.

### 3. Pemilihan alamat dan target 98% — belum terverifikasi

Uji nama Simpang Lima menghasilkan -6.989320, 110.423582. Uji koordinat -6.990400, 110.422900 menghasilkan Jalan Simpang Lima, Pleburan, Semarang Selatan, RW 04, tanpa RT. Keduanya titik berbeda. RT 003 di uji kirim diisi manual sebagai contoh. Klik peta mengubah titik dan hasil alamat. Simulasi penolakan izin GPS mempertahankan pin. Sensor fisik dan tarikan pin pada perangkat nyata belum diuji.

frontend/src/shared/geocode.ts memanggil Nominatim untuk mencari objek terdekat. Data RT/RW kosong jika tidak ditemukan. Batas persegi pencarian membatasi wilayah secara kasar. Pencarian nama dipersempit ke Kota Semarang. Kabupaten di luar cakupan tidak didukung. Untuk mengukur 98%, gunakan sampel independen berkoordinat dan alamat terverifikasi dari seluruh 16 kecamatan, termasuk batas wilayah. Hitung kecocokan lengkap terhadap seluruh sampel, termasuk hasil kosong sebagai gagal. Ukur jarak pin dalam meter secara terpisah. Belum tersedia data pembanding tersebut. Sebelum penggunaan banyak pengguna, siapkan penyedia dengan kapasitas memadai dan pembatasan laju terpusat. Cache saat ini berlaku per halaman. Jangan masukkan lokasi pribadi atau informasi rahasia.

### 4. Penyimpanan lokasi dan visibilitas — terverifikasi untuk satu laporan

Lokasi disimpan sebagai bagian dari alamat terbatas, bukan kolom spasial. frontend/src/live/LocationPicker.tsx fungsi privateAddress menyusun patokan, RT/RW dan koordinat. frontend/src/live/ReportWizard.tsx memeriksa panjang gabungan 300 karakter. Untuk laporan uji CVR-9fd9ee1c07bed5bf87ca1d9de7ce39fd, API detail pelapor mengembalikan alamat beserta koordinat dan foto. Respons tamu tidak mengandung address maupun beforePhoto. backend/internal/reports/response.go membatasi data ini dengan canSeeIntake. Peta publik tetap di pusat kecamatan. Pencarian alamat mengirim titik ke Nominatim sehingga berbeda dari pembatasan tampilan publik di Civora.

### 5. Urutan penyiapan data — prasyarat yang terkonfirmasi

Pembuatan program sebagai komunitas mendapat HTTP 403. Empat permintaan layanan sebelum petugas terkait tersedia mendapat HTTP 503. Setelah program dibuat oleh admin dan setiap dinas memiliki petugas, pembuatan berhasil. Ini sesuai pembagian peran. Urutan yang benar untuk instalasi lokal adalah migrasi, penyediaan akun per dinas, lalu data contoh.

## Menjalankan kembali

Untuk instalasi baru di Windows, siapkan Node, Go sesuai backend/go.mod serta initdb dan pg_ctl PostgreSQL pada PATH. Jalankan ops/preview-local.ps1 dari PowerShell. Skrip baru diperiksa sintaksnya. Pada mesin ini proses disiapkan tahap demi tahap menggunakan Go dan PostgreSQL portabel. Folder .local-preview menyimpan basis data dan konfigurasi privat, tidak ikut di ZIP. Jangan menjalankan ulang penyiapan ketika server sudah aktif. Untuk produksi gunakan npm run build dari frontend tanpa CIVORA_LOCAL_EXAMPLES. Demo OTP lama tersedia terpisah lewat npm run dev:demo. Tes workflows.cjs memakai build:demo.
