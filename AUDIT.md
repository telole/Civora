# Pemeriksaan Civora

Sumber pemeriksaan adalah Civora-main.zip. Intro live tanpa tombol lewati. Intro demo tetap seperti sumber. Pada revisi kedua, mode demo memuat isian otomatis dan contoh aktivitas. Temuan OTP sudah diperbaiki. Temuan 3 masih terbuka.

## Revisi lokasi untuk pratinjau lokal

Langkah kedua laporan demo menerima nama tujuan atau koordinat, klik peta, geser pin dan GPS. Pencarian menggunakan Nominatim dan membutuhkan internet. Gunakan lokasi publik. RT dan RW hanya diisi jika tersedia dan dapat dikoreksi. Wilayah dibatasi untuk demo Kota Semarang. Batas persegi pencarian bukan validasi batas administratif. Mode live tetap menggunakan pusat kecamatan.

Chrome desktop dan emulasi mobile berhasil mencari Simpang Lima dan membaca alamat koordinat -6.9904, 110.4229. Layanan memberikan RW 04 tanpa RT pada koordinat tersebut. Uji desktop menampilkan RT manual 003 dan RW 04 pada ringkasan. Penolakan GPS disimulasikan. Belum ada pengukuran akurasi terhadap sampel lapangan atau pengujian sensor GPS fisik.

## Revisi data simulasi

Mode demo menyimpan data di peramban. Instalasi baru berisi 11 laporan, 6 diskusi, 5 kampanye, dan 4 tiket. Ada 6 komentar tambahan. Kartu layanan publik hanya menampilkan jumlah pengajuan dan penyelesaian. Rincian tiket mengikuti akses peran. Formulir live tetap bebas dari pengisian otomatis simulasi.

Build demo ulang lulus. Skenario 14 lulus di desktop dan mobile, termasuk tempelan OTP pendek, isian, draf, serta persetujuan manual. Skenario 07, 08, 09, dan 13 lulus pada pengujian desktop tambahan dengan DOMContentLoaded dan batas 15 detik. Hasil lain di bawah berasal dari audit sebelumnya.

## 1. Tempelan sebagian kode OTP bisa bercampur dengan angka lama

Terbukti dua kali di Chrome pada mode demo. Di halaman masuk warga, isi nomor simulasi dan beri persetujuan. Tempel 999456 ke kotak OTP, lalu tempel 123 ke kotak pertama. Enam kotak sekarang berisi 123456. Menekan tombol verifikasi membuka #akun.

Di frontend/src/demo/pages/login.tsx baris 308–314, fill hanya menulis posisi yang ada dalam tempelan. Penanganan paste di sekitar baris 385 selalu memanggil fill dari posisi pertama. Saat dikirim, baris 331–340 menggabungkan seluruh kotak, termasuk sisa tiga angka lama. Ini membuat simulasi dapat terlihat berhasil dengan masukan terakhir yang belum lengkap. Temuan ini hanya berlaku pada simulasi OTP demo.

Perbaikan pada revisi kedua mengosongkan semua posisi yang tidak terisi saat mengganti kode. Skenario 14 memeriksa bahwa tempelan 123 menggantikan kode contoh tanpa menyisakan angka terakhir.

## 2. Skrip uji live menjalankan frontend dari folder yang salah

Di ops/test-live.sh baris 4, skrip pindah ke akar proyek. Perintah build Go dalam tanda kurung hanya berpindah direktori di dalam subshell. Baris 16 dan 18 kemudian menjalankan npm dan Node dari akar. Pemeriksaan berkas menunjukkan package.json dan tests/live.cjs hanya ada di frontend. Akibatnya skrip standar tidak bisa membangun dan menjalankan tes frontend sesuai maksudnya pada struktur ZIP ini. Di laptop ini npm juga bisa menemukan package.json milik direktori induk yang tidak terkait.

Skrip sekarang masuk ke frontend sebelum menjalankan dua perintah terakhir. Skrip shell lengkap belum diuji ulang dengan basis data civora_qa.

## 3. Batas waktu pengujian mobile

frontend/tests/workflows.cjs baris 33 menunggu peristiwa load setiap kali berpindah halaman. Baris 270 membatasi waktu tunggu menjadi tiga detik. Pada uji awal, 13 skenario desktop dan 10 skenario mobile lulus. Skenario mobile 07 (layanan), 08 (laporan pribadi), dan 09 (moderasi) berhenti di page.goto. Ketiganya kembali mengalami timeout saat diuji terpisah dengan konfigurasi asli.

Kegagalan navigasi belum membuktikan cacat pada proses bisnis tersebut. Catat permintaan yang belum selesai dan waktu respons sebelum menyimpulkan penyebab. Untuk pengujian interaksi, tunggu elemen yang relevan pada rute tujuan dan ukur waktu muat penuh secara terpisah.

Saat batas waktu dinaikkan menjadi 15 detik, 08 dan 09 lulus sedangkan 07 masih gagal saat membuka #layanan/epuskesmas-pustaka. Saat navigasi menunggu DOMContentLoaded dengan batas 12 detik, ketiganya lulus. Pengulangan ini menggunakan salinan skrip di memori tanpa mengubah tes asli. Dua parameter berubah sehingga hasil ini tidak mengisolasi penyebab timeout.

## Cakupan dan batasan

- Build demo dan live berhasil. Vite memberi peringatan ukuran bundel JavaScript di atas 500 kB sebelum gzip.
- Seluruh 17 tes Go lulus dengan PostgreSQL lokal khusus pengujian, termasuk transaksi, sesi, kuota, laporan, dan layanan. Server uji dihentikan setelah selesai.
- Uji browser intro live menggunakan respons sesi tamu simulasi. Selama animasi ada nol tombol dalam #intro dan overlay menutup otomatis. Kode demo tidak memuat tombol lewati di markup pembuka.
- Isian demo dapat diedit dan dihapus untuk melihat placeholder. Laporan baru menampilkan foto contoh lokal yang bisa diganti. Persetujuan, pencarian, unggahan berkas lokal pengguna, dan kolom antispam tetap manual atau kosong.
- Uji perbandingan visual terhadap repo referensi dan pengujian browser menyeluruh dengan API live belum dijalankan. Pemeriksaan ini tidak menjamin seluruh cacat sudah ditemukan.
