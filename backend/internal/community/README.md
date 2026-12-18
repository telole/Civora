# Komunitas, kampanye, dan Forum Warga

Semua rute diawali `/api/v1/community`. Identitas diambil dari sesi server. Tidak ada ID aktor atau peran yang perlu dimasukkan dalam formulir. Gunakan origin portal untuk POST dengan `Content-Type: application/json`; kirim `{}` jika tidak ada parameter lain.

## Program

| Metode dan jalur | Akses | Hasil |
| --- | --- | --- |
| GET /programs | Umum | `items` berisi program dan jumlah peserta aktual. `joined` hanya untuk akun aktif. |
| POST /programs | Admin | Terbitkan program; respons `201 {program}`. |
| POST /programs/{id}/edit | Admin | Koreksi isi atau kuota tanpa mengganti jenis dan tanpa menurunkan kuota di bawah jumlah peserta. |
| POST /programs/{id}/close atau /open | Admin | Tutup atau buka pendaftaran tanpa menghapus anggota. |
| POST /programs/{id}/join atau /leave | Warga, Komunitas | Daftar atau batalkan. Pendaftaran berulang tidak menggandakan jumlah peserta atau notifikasi. |

Format pembuatan dan penyuntingan: `{kind, title, district, description, quota}`. Jenis `group` untuk direktori komunitas (kuota 0 berarti tanpa batas) dan `campaign` untuk kampanye (kuota 1–10.000). Nama 4–110 karakter, deskripsi 10–1.200 karakter, wilayah salah satu dari 16 kecamatan Kota Semarang. Masukkan jadwal operasional yang telah dikonfirmasi ke deskripsi. Program baru hanya diterbitkan dari akun Admin; tidak ada program fiktif bawaan. Pendaftaran memberi keanggotaan, bukan peningkatan peran akun. Anggota lama tetap dapat keluar setelah pendaftaran ditutup.

## Forum dan moderasi

| Metode dan jalur | Akses | Hasil |
| --- | --- | --- |
| GET /topics, GET /topics/{id} | Umum | Daftar `items` atau detail `{topic, comments}`; saring dengan `?report=CVR-…` untuk laporan terkait. |
| POST /topics | Akun aktif | `{title, district, body, reportId?}`. Kode laporan terkait harus ada di basis data. |
| POST /topics/{id}/comments | Akun aktif | `{text, parentId?}`. Balasan menunjuk komentar aktif pada topik yang sama. |
| POST /topics/{id}/support | Akun aktif | `{supported: true/false, commentId?}`. Satu dukungan per akun per sasaran. |
| POST /topics/{id}/flag | Akun aktif | `{reason, commentId?}`. Tanpa ID komentar berarti laporan untuk topik. |
| GET /moderation | Admin | Satu baris per sasaran aktif dengan daftar alasan yang tidak menyertakan ID pelapor. |
| POST /moderation/{id} | Admin | `{action: "keep" atau "hide", reason}`; ID adalah kasus moderasi, bukan ID topik. |

Keputusan dan notifikasi ditulis dalam satu transaksi. Laporan pengguna yang sama untuk sasaran yang sudah ia laporkan tidak menggandakan kasus. Alasan 5–500 karakter. Menyembunyikan komentar tidak menghapus topik atau balasan lain: kutipan diturunkan dari induk yang masih terlihat, bukan disalin ke balasan. Menyembunyikan topik membuat detail tidak dapat diakses publik dan mengarsipkan kasus komentar turunannya sebagai `parent_hidden`. Keputusan pada kasus yang sudah ditutup menghasilkan HTTP 409.

Data publik hanya menyertakan peran penulis, bukan nama profil atau ID akun. Teks yang ditulis pengguna dapat berisi informasi pribadi yang mereka ketik sendiri; antarmuka mengingatkan pengguna dan menyediakan pelaporan konten. Tidak ada penyaringan otomatis yang menjamin seluruh informasi pribadi sudah dihapus.

## Data dan verifikasi

PostgreSQL menyimpan dokumen pada `civora_records`, dibedakan menurut bucket: `community_programs`, `community_topics`, `community_moderation` (antrean), `community_decisions` (arsip privat), dan `community_activity` (jejak tindakan). Notifikasi masuk ke `civora_notifications`, bukan surel atau WhatsApp. Tiap operasi tulis mengikuti kunci transaksi platform agar penerimaan serentak tidak melewati kuota. Dokumen topik membatasi 1.000 komentar; daftar saat ini belum dipaginasi. Lakukan uji kapasitas dan siapkan retensi arsip sebelum penggunaan skala kota.

Dari direktori `backend`, jalankan `go test -count=1 -v ./internal/community`. Tanpa `TEST_DATABASE_URL`, pengujian PostgreSQL dilewati. Untuk pengujian lengkap, set variabel itu ke basis data PostgreSQL **khusus pengujian** yang boleh dihapus. Pengujian membuat akun dan rekaman nyata di basis data tersebut, bukan di instansi luar.
