# Layanan CIVORA: batas dan operasi

CIVORA menyimpan **tiket bantuan internal** secara persisten di PostgreSQL.
Pemohon menggunakan situs resmi instansi untuk mendaftar, membayar, mengajukan
dokumen atau memperoleh nomor resmi. Tidak ada pengiriman otomatis ke Pemkot.
Petugas adalah akun pengelola CIVORA, bukan bukti penunjukan oleh instansi.

## Katalog dan penanggung jawab

Kunci unit berikut harus sesuai dengan opsi `-agency` saat membuat pengguna
berperan `petugas`. Sediakan sekurangnya satu petugas aktif per unit sebelum
membuka bantuan. Tanpa petugas, API mengembalikan 503, tidak menerbitkan tiket
tanpa penanggung jawab, dan tetap menyediakan tautan resmi.

| Layanan | Slug | Unit | Sumber informasi |
|---|---|---|---|
| Administrasi kependudukan | sidnok-adminduk | disdukcapil | [Panduan PPID](https://ppid.semarangkota.go.id/kb/si-dnok-sistem-informasi-dokumen-online-kependudukan-kota-semarang/) |
| Pendaftaran puskesmas | epuskesmas-pustaka | dinkes | [e-Puskesmas](https://epuskesmas.dinkes.semarangkota.go.id/) |
| Pajak daerah | bapenda-lakone-pbb | bapenda | [Direktori aplikasi Bapenda](https://bapenda.semarangkota.go.id/storage/file/aF9bj6uc20250704064925.pdf#page=8) |
| Perizinan | dpmptsp-perizinan | dpmptsp | [Informasi perizinan](https://izin.semarangkota.go.id/izin/index) |
| Loket MPP | mpp-semarang-mangkang | informasi saja | [Direktori Kota Semarang](https://direktori.semarangkota.go.id/item/dinas-penanaman-modal-dan-pelayanan-terpadu-satu-pintu/) |
| Lingkungan | dlh-sampah-lingkungan | informasi saja | [DLH](https://dlh.semarangkota.go.id/) |

Katalog bukan sinkronisasi langsung. Periksa berkala tujuan tautan, alamat,
dan informasi instansi dalam `catalog.go`. Tidak ada SLA, tarif atau estimasi
waktu hasil tebakan. Jika petugas terakhir suatu unit dinonaktifkan, tunjuk
penggantinya agar tiket aktif lama tetap mempunyai operator.

## Kontrak API

Gunakan prefiks `/api/v1`, JSON, asal situs yang sama dan sesi HTTP yang sah.

| Metode dan jalur | Wewenang dan respons |
|---|---|
| GET /services | Publik, `{items}`, enam entri direktori. |
| GET /services/{slug} | Publik, `{service}`. |
| POST /service-tickets | Warga/Komunitas, `{serviceSlug,note,requestId?}` → 201 `{ticket}`. |
| GET /service-tickets?offset=0 | Riwayat milik pemohon atau tiket aktif unit petugas. `{items,activeCount,total,offset,pageSize}`, 30 baris per halaman. |
| GET /service-tickets/{id} | Hanya pemohon atau petugas unit yang sesuai, termasuk tiket selesai. |
| POST /service-tickets/{id}/status | Petugas unit terkait, `{status,note?}` → `{ticket}`. Transisi sah: Diterima → Diproses → Selesai. |

Identitas pemohon diambil dari sesi, unit dari katalog server. Tulis satu
pertanyaan umum sepanjang 10–500 karakter. Catatan petugas opsional (maks. 500
karakter) dapat dibaca pemohon. Jangan masukkan data pribadi, nomor rekam medis,
dokumen, nomor pajak, atau data finansial. Filter angka panjang hanyalah
pencegahan terbatas, bukan deteksi lengkap data pribadi.

Klien mengirim kunci permintaan acak per pengajuan dan memakai ulang kunci
ketika mengulangi permintaan identik. Pengulangan menghasilkan 200 tanpa
notifikasi kedua; muatan berbeda dengan kunci sama atau tahap tidak sah
menghasilkan 409. Kunci disimpan per pengguna dalam bentuk hash, bukan nama
pengguna. Tiket di luar cakupan akun menghasilkan 404.

## Penyimpanan dan verifikasi

Kunci utama tiket adalah ID acak `LYN-…`. Dalam satu transaksi penulisan,
server memperbarui rekam tiket dan linimasa (`service_tickets`), daftar ringkas
pemohon (`svc_user_…`), antrean aktif unit (`svc_unit_…`), jejak aktor dan
peristiwa tanpa isi pertanyaan (`service_history`), kunci pengulangan
(`service_request_keys` bila dikirim), serta notifikasi di
`civora_notifications`. Kelima koleksi domain menggunakan
`civora_records`. Setelah selesai, tiket keluar dari antrean aktif tanpa
menghapus riwayat pemohon. Isi pertanyaan hanya muncul di detail yang sesuai
hak akses. Cadangkan dan pulihkan seluruh basis data secara konsisten.

Jalankan `go test -count=1 -v ./internal/services` dari direktori `backend`.
Tanpa `TEST_DATABASE_URL` hanya uji katalog dan transisi murni yang berjalan.
Gunakan **basis data uji terpisah yang boleh dibuang**, karena rangkaian
integrasi membuat akun uji, tiket, sesi, dan notifikasi. Uji PostgreSQL
menggunakan sesi HTTP terpisah, empat instansi, pengulangan kirim, dua
permintaan status serentak, dan pemeriksaan jumlah notifikasi tiap penerima.
