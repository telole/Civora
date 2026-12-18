/* ==========================================================================
   CIVORA Mockup Dataset (Spec-Compliant, Anti-Ngawur Placeholders)
   Kota Semarang Pilot Demo Data
   ========================================================================== */

const data = {
  EMERGENCY_NUMBER: "[NOMOR DARURAT: diverifikasi Pemkot]",

  // Stable demo principals: never equate a display name with an operator's authority.
  PETUGAS_DEMO: [
    { id: "petugas-1", agencyId: "demo-a", agency: "[NAMA DINAS A]", name: "Petugas Unit Laporan A" },
    { id: "petugas-2", agencyId: "demo-b", agency: "[NAMA DINAS B]", name: "Petugas Unit Laporan B" },
    { id: "petugas-3", agencyId: "demo-c", agency: "[NAMA DINAS C]", name: "Petugas Unit Laporan C" },
    { id: "petugas-disdukcapil", agencyId: "disdukcapil", agency: "Disdukcapil Kota Semarang", name: "Petugas Layanan Disdukcapil" },
    { id: "petugas-dinkes", agencyId: "dinkes", agency: "Dinas Kesehatan (DKK) Kota Semarang", name: "Petugas Layanan Dinkes" },
    { id: "petugas-bapenda", agencyId: "bapenda", agency: "Bapenda Kota Semarang", name: "Petugas Layanan Bapenda" },
    { id: "petugas-dpmptsp", agencyId: "dpmptsp", agency: "DPMPTSP Kota Semarang", name: "Petugas Layanan DPMPTSP" }
  ],

  AGENCIES: [
    "[NAMA DINAS A]",
    "[NAMA DINAS B]",
    "[NAMA DINAS C]",
    "Komunitas Lapangan"
  ],

  SEMARANG_WILAYAH: {
    "Kec. Banyumanik": ["Banyumanik", "Gedawang", "Jabungan", "Ngesrep", "Padangsari", "Pedalangan", "Pudakpayung", "Srondol Kulon", "Srondol Wetan", "Sumurboto", "Tinjomoyo"],
    "Kec. Candisari": ["Candi", "Jatingaleh", "Jomblang", "Kaliwiru", "Karanganyar Gunung", "Tegalsari", "Wonotingal"],
    "Kec. Gajahmungkur": ["Bendan Duwur", "Bendan Ngisor", "Bendungan", "Gajahmungkur", "Karangrejo", "Lempongsari", "Petompon", "Sampangan"],
    "Kec. Gayamsari": ["Gayamsari", "Kaligawe", "Pandean Lamper", "Sambirejo", "Sawahbesar", "Siwalan", "Tambakrejo"],
    "Kec. Genuk": ["Bangetayu Kulon", "Bangetayu Wetan", "Banjardowo", "Gebangsari", "Genuksari", "Karangroto", "Kudu", "Muktiharjo Lor", "Penggaron Lor", "Sembungharjo", "Terboyo Kulon", "Terboyo Wetan", "Trimulyo"],
    "Kec. Gunungpati": ["Cepoko", "Gunungpati", "Jatirejo", "Kalisegoro", "Kandri", "Mangunsari", "Ngijo", "Nongkosawit", "Pakintelan", "Patemon", "Plalangan", "Pongangan", "Sadeng", "Sekaran", "Sukorejo", "Sumurejo"],
    "Kec. Mijen": ["Bubakan", "Cangkiran", "Jatibarang", "Jatisari", "Karangmalang", "Kedungpane", "Mijen", "Ngadirgo", "Pesantren", "Polaman", "Purwosari", "Tambangan", "Wonolopo", "Wonoplumbon"],
    "Kec. Ngaliyan": ["Bambankerep", "Bringin", "Gondoriyo", "Kalipancur", "Ngaliyan", "Podorejo", "Purwoyoso", "Tambakaji", "Wates", "Wonosari"],
    "Kec. Pedurungan": ["Gemah", "Kalicari", "Muktiharjo Kidul", "Palebon", "Pedurungan Kidul", "Pedurungan Lor", "Pedurungan Tengah", "Penggaron Kidul", "Plamongan Sari", "Tlogomulyo", "Tlogosari Kulon", "Tlogosari Wetan"],
    "Kec. Semarang Barat": ["Bojongsalaman", "Bongsari", "Cabean", "Gisikdrono", "Kalibanteng Kidul", "Kalibanteng Kulon", "Karangayu", "Kembangarum", "Krapyak", "Krobokan", "Manyaran", "Ngemplak Simongan", "Salamanmloyo", "Tambakharjo", "Tawang Mas", "Tawangsari"],
    "Kec. Semarang Selatan": ["Barusari", "Bulustalan", "Lamper Kidul", "Lamper Lor", "Lamper Tengah", "Mugassari", "Peterongan", "Pleburan", "Randusari", "Wonodri"],
    "Kec. Semarang Tengah": ["Bangunharjo", "Brumbungan", "Gabahan", "Jagalan", "Karangkidul", "Kauman", "Kembangsari", "Kranggan", "Miroto", "Pandansari", "Pekunden", "Pendrikan Kidul", "Pendrikan Lor", "Purwodinatan", "Sekayu"],
    "Kec. Semarang Timur": ["Bugangan", "Karangtempel", "Karangturi", "Kebonagung", "Kemijen", "Mlatibaru", "Mlatiharjo", "Rejomulyo", "Rejosari", "Sarirejo"],
    "Kec. Semarang Utara": ["Bandarharjo", "Bulu Lor", "Dadapsari", "Kuningan", "Panggung Kidul", "Panggung Lor", "Plombokan", "Purwosari", "Tanjung Mas"],
    "Kec. Tembalang": ["Bulusan", "Jangli", "Kedungmundu", "Kramas", "Mangunharjo", "Meteseh", "Rowosari", "Sambiroto", "Sendangguwo", "Sendangmulyo", "Tandang", "Tembalang"],
    "Kec. Tugu": ["Jerakah", "Karanganyar", "Mangkang Kulon", "Mangkang Wetan", "Mangunharjo", "Randu Garut", "Tugurejo"]
  },

  DISTRICT_CENTERS: {
    "Kec. Banyumanik": [-7.0665, 110.4152],
    "Kec. Candisari": [-7.0124, 110.4256],
    "Kec. Gajahmungkur": [-7.0074, 110.4021],
    "Kec. Gayamsari": [-6.9937, 110.4494],
    "Kec. Genuk": [-6.9636, 110.4785],
    "Kec. Gunungpati": [-7.0922, 110.3712],
    "Kec. Mijen": [-7.0685, 110.3125],
    "Kec. Ngaliyan": [-6.9978, 110.3492],
    "Kec. Pedurungan": [-6.9936, 110.4612],
    "Kec. Semarang Barat": [-6.9881, 110.3865],
    "Kec. Semarang Selatan": [-6.9958, 110.4215],
    "Kec. Semarang Tengah": [-6.9852, 110.4178],
    "Kec. Semarang Timur": [-6.9835, 110.4352],
    "Kec. Semarang Utara": [-6.9642, 110.4138],
    "Kec. Tembalang": [-7.0548, 110.4392],
    "Kec. Tugu": [-6.9762, 110.3358]
  },

  DISTRICTS: [
    "Kec. Banyumanik",
    "Kec. Candisari",
    "Kec. Gajahmungkur",
    "Kec. Gayamsari",
    "Kec. Genuk",
    "Kec. Gunungpati",
    "Kec. Mijen",
    "Kec. Ngaliyan",
    "Kec. Pedurungan",
    "Kec. Semarang Barat",
    "Kec. Semarang Selatan",
    "Kec. Semarang Tengah",
    "Kec. Semarang Timur",
    "Kec. Semarang Utara",
    "Kec. Tembalang",
    "Kec. Tugu"
  ],

  CATEGORIES: [
    { id: "jalan", label: "Jalan & Trotoar", defaultAgency: "[NAMA DINAS A]", color: "#C85A17", pinClass: "civ-pin-jalan" },
    { id: "drainase", label: "Drainase & Saluran", defaultAgency: "[NAMA DINAS B]", color: "#18558E", pinClass: "civ-pin-drainase" },
    { id: "lampu", label: "Lampu Jalan", defaultAgency: "[NAMA DINAS A]", color: "#A8730B", pinClass: "civ-pin-lampu" },
    { id: "lingkungan", label: "Lingkungan & Sampah", defaultAgency: "Komunitas Lapangan", color: "#136F69", pinClass: "civ-pin-lingkungan" },
    { id: "fasilitas", label: "Fasilitas Umum", defaultAgency: "[NAMA DINAS C]", color: "#3E4E5E", pinClass: "civ-pin-fasilitas" }
  ],

  URGENCY_META: {
    kritis: { key: "kritis", label: "Kritis", badgeClass: "badge-ditolak" },
    tinggi: { key: "tinggi", label: "Tinggi", badgeClass: "badge-ditindaklanjuti" },
    normal: { key: "normal", label: "Normal", badgeClass: "badge-diterima" }
  },

  ROLES: {
    guest: {
      id: "guest",
      role: "guest",
      name: "Tamu Publik",
      shortRole: "Mode Baca Publik",
      avatar: "T",
      description: "Dapat melihat peta, bukti tuntas, layanan, dan musyawarah. Masuk via OTP untuk melapor atau berinteraksi."
    },
    warga: {
      id: "warga-1",
      role: "warga",
      name: "Warga Semarang",
      phoneMasked: "0812-****-4410",
      shortRole: "Warga (OTP)",
      avatar: "W",
      wilayah: "Kec. Tembalang",
      description: "Membuat laporan < 60 detik, melacak layanan, ikut musyawarah, menyanggah status Tuntas, dan mengajukan banding 1x pada Ditolak."
    },
    komunitas: {
      id: "komunitas-1",
      role: "komunitas",
      name: "Pengurus RW 04 Tembalang",
      shortRole: "Komunitas Lapangan",
      avatar: "K",
      wilayah: "Kec. Tembalang",
      agency: "Komunitas Lapangan",
      description: "Memverifikasi laporan wilayah, menggabungkan duplikat, dan menutup Tuntas khusus laporan yang ditugaskan kepadanya (tidak boleh menutup laporan yang diverifikasi sendiri)."
    },
    petugas: {
      id: "petugas-1",
      role: "petugas",
      name: "Petugas [NAMA DINAS A]",
      shortRole: "Petugas Dinas",
      avatar: "P",
      agency: "[NAMA DINAS A]",
      description: "Menerima tugas terverifikasi, menindaklanjuti, mengalihkan ke dinas lain (maks. 2x sebelum eskalasi Admin), dan mengunggah bukti tuntas."
    },
    admin: {
      id: "admin-1",
      role: "admin",
      name: "Moderator CIVORA",
      shortRole: "Admin / Moderator",
      avatar: "A",
      description: "Mengelola eskalasi laporan, meninjau banding Ditolak, membatalkan verifikasi, memisahkan laporan Digabung, dan memoderasi musyawarah."
    }
  },

  STATUS_META: {
    diterima: {
      key: "diterima",
      label: "Diterima",
      group: "utama",
      badgeClass: "badge-diterima",
      pinClass: "civ-pin-action",
      dotClass: "is-orange",
      hint: "Laporan tercatat dan menunggu pemeriksaan awal."
    },
    diverifikasi: {
      key: "diverifikasi",
      label: "Diverifikasi",
      group: "utama",
      badgeClass: "badge-diverifikasi",
      pinClass: "civ-pin-navy",
      dotClass: "",
      hint: "Laporan terverifikasi dan masuk antrean pihak berwenang."
    },
    ditindaklanjuti: {
      key: "ditindaklanjuti",
      label: "Ditindaklanjuti",
      group: "utama",
      badgeClass: "badge-ditindaklanjuti",
      pinClass: "civ-pin-navy",
      dotClass: "is-orange",
      hint: "Petugas sedang melakukan penanganan di lokasi."
    },
    tuntas: {
      key: "tuntas",
      label: "Tuntas",
      group: "utama",
      badgeClass: "badge-tuntas",
      pinClass: "civ-pin-teal",
      dotClass: "is-teal",
      hint: "Penanganan selesai disertai foto bukti terbuka."
    },
    digabung: {
      key: "digabung",
      label: "Digabung",
      group: "pengecualian",
      badgeClass: "badge-digabung",
      pinClass: "civ-pin-muted",
      dotClass: "",
      hint: "Digabung ke laporan induk pada titik yang sama."
    },
    dialihkan: {
      key: "dialihkan",
      label: "Dialihkan",
      group: "pengecualian",
      badgeClass: "badge-dialihkan",
      pinClass: "civ-pin-navy",
      dotClass: "",
      hint: "Menunggu keputusan unit tujuan. Penanggung jawab asal tetap bertanggung jawab sampai pengalihan diterima."
    },
    ditolak: {
      key: "ditolak",
      label: "Ditolak",
      group: "pengecualian",
      badgeClass: "badge-ditolak",
      pinClass: "civ-pin-muted",
      dotClass: "is-danger",
      hint: "Tidak dapat diproses sesuai alasan tertulis. Pelapor dapat mengajukan banding 1x."
    },
    dibuka_kembali: {
      key: "dibuka_kembali",
      label: "Dibuka Kembali",
      group: "pengecualian",
      badgeClass: "badge-dibuka_kembali",
      pinClass: "civ-pin-action",
      dotClass: "is-danger",
      hint: "Sanggahan warga diterima; laporan kembali ke antrean Diverifikasi."
    }
  },

  REPORTS: [
    {
      id: "CVR-001",
      title: "Penumpukan sampah dan saluran mampet di Taman RW 04 Tembalang",
      category: "lingkungan",
      urgency: "tinggi",
      status: "tuntas",
      district: "Kec. Tembalang",
      kelurahan: "Bulusan",
      address: "Taman Warga RW 04, Kel. Bulusan, Kec. Tembalang",
      lat: -7.0528,
      lng: 110.4402,
      createdAt: "2026-12-06 08:15",
      updatedAt: "2026-12-09 15:40",
      description: "Sampah plastik dan ranting menumpuk di sisi barat taman pasca hujan sehingga aliran air terhambat.",
      reporterId: "warga-1",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS A]",
      verifierId: "komunitas-1",
      closerId: "petugas-1",
      followers: 18,
      beforePhoto: "assets/img/impact-before.webp",
      afterPhoto: "assets/img/impact-after.webp",
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      disputeWindowLabel: "[BATAS SANGGAH]",
      timeline: [
        { at: "2026-12-06 08:15", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk dari warga (EXIF foto dibersihkan otomatis)." },
        { at: "2026-12-06 10:20", status: "diverifikasi", actor: "Komunitas Lapangan (RW 04 Tembalang)", note: "Kondisi terkonfirmasi di lapangan, diteruskan ke [NAMA DINAS A]." },
        { at: "2026-12-07 09:05", status: "ditindaklanjuti", actor: "Petugas [NAMA DINAS A]", note: "Tim kebersihan dan pengangkut dikerahkan ke lokasi." },
        { at: "2026-12-09 15:40", status: "tuntas", actor: "Petugas [NAMA DINAS A]", note: "Area taman dan saluran sudah bersih. Foto bukti sesudah dilampirkan." }
      ]
    },
    {
      id: "CVR-002",
      title: "Tiga titik lampu jalan padam di koridor Jl. Pandanaran KM 2",
      category: "lampu",
      urgency: "tinggi",
      status: "ditindaklanjuti",
      district: "Kec. Semarang Tengah",
      kelurahan: "Pekunden",
      address: "Jl. Pandanaran KM 2, Kel. Pekunden, Kec. Semarang Tengah",
      lat: -6.9862,
      lng: 110.4158,
      createdAt: "2026-12-04 19:25",
      updatedAt: "2026-12-06 11:10",
      description: "Tiga tiang penerangan jalan padam sejak malam hari sehingga jalur pejalan kaki gelap.",
      reporterId: "warga-2",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS A]",
      verifierId: "admin-1",
      closerId: null,
      followers: 24,
      beforePhoto: "assets/img/report-pju.webp",
      afterPhoto: null,
      transferCount: 1,
      isOverdue: true,
      escalatedToAdmin: true,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-04 19:25", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk pada titik Jl. Pandanaran KM 2." },
        { at: "2026-12-05 08:10", status: "diverifikasi", actor: "Admin / Moderator", note: "Terverifikasi, diteruskan awal ke [NAMA DINAS B]." },
        { at: "2026-12-05 13:30", status: "dialihkan", actor: "Petugas [NAMA DINAS B]", note: "Pengalihan ke-1: jaringan penerangan menjadi kewenangan [NAMA DINAS A]. Status kembali ke Diverifikasi." },
        { at: "2026-12-06 11:10", status: "ditindaklanjuti", actor: "Petugas [NAMA DINAS A]", note: "Pemeriksaan panel listrik sedang dijadwalkan. Ditandai untuk peninjauan Admin." }
      ]
    },
    {
      id: "CVR-003",
      title: "Lubang jalan berbahaya di sisi selatan Simpang Lima",
      category: "jalan",
      urgency: "kritis",
      status: "diverifikasi",
      district: "Kec. Semarang Tengah",
      kelurahan: "Karangkidul",
      address: "Kawasan Simpang Lima Sisi Selatan, Kel. Karangkidul, Kec. Semarang Tengah",
      lat: -6.9904,
      lng: 110.4229,
      createdAt: "2026-12-08 07:45",
      updatedAt: "2026-12-08 11:00",
      description: "Permukaan aspal terkelupas sedalam sekitar 10 cm di jalur kendaraan roda dua.",
      reporterId: "warga-1",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS A]",
      verifierId: "komunitas-1",
      closerId: null,
      followers: 15,
      beforePhoto: "assets/img/prop-mobility.webp",
      afterPhoto: null,
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-08 07:45", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk beserta titik koordinat dan foto." },
        { at: "2026-12-08 11:00", status: "diverifikasi", actor: "Komunitas Lapangan", note: "Foto dan titik lokasi sesuai kondisi lapangan. Masuk antrean [NAMA DINAS A]." }
      ]
    },
    {
      id: "CVR-004",
      title: "Saluran drainase tersumbat sedimen di Jl. Mulawarman Selatan",
      category: "drainase",
      urgency: "kritis",
      status: "diterima",
      district: "Kec. Tembalang",
      kelurahan: "Kramas",
      address: "Jl. Mulawarman Selatan, Kel. Kramas, Kec. Tembalang",
      lat: -7.0615,
      lng: 110.4325,
      createdAt: "2026-12-07 16:40",
      updatedAt: "2026-12-07 16:40",
      description: "Air hujan meluap ke bahu jalan karena grill saluran tertutup lumpur dan daun kering.",
      reporterId: "warga-3",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS B]",
      verifierId: null,
      closerId: null,
      followers: 9,
      beforePhoto: "assets/img/prop-green.webp",
      afterPhoto: null,
      transferCount: 0,
      isOverdue: true,
      escalatedToAdmin: true,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-07 16:40", status: "diterima", actor: "Sistem CIVORA", note: "Menunggu verifikasi lapangan. Memerlukan tinjauan Admin." }
      ]
    },
    {
      id: "CVR-005",
      title: "Pembersihan dan penataan area Balai RW 09 Tlogosari Kulon",
      category: "lingkungan",
      urgency: "normal",
      status: "diverifikasi",
      district: "Kec. Pedurungan",
      kelurahan: "Tlogosari Kulon",
      address: "Balai RW 09, Kel. Tlogosari Kulon, Kec. Pedurungan",
      lat: -6.9936,
      lng: 110.4612,
      createdAt: "2026-12-08 14:15",
      updatedAt: "2026-12-09 09:00",
      description: "Semak liar di sisi pagar balai warga menghalangi akses pejalan kaki dan tempat duduk umum.",
      reporterId: "warga-2",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "Komunitas Lapangan",
      verifierId: "admin-1",
      closerId: null,
      followers: 11,
      beforePhoto: "assets/img/prop-community.webp",
      afterPhoto: null,
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-08 14:15", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk dari warga." },
        { at: "2026-12-09 09:00", status: "diverifikasi", actor: "Admin / Moderator", note: "Diverifikasi Admin dan ditugaskan ke Komunitas Lapangan untuk penanganan terpantau." }
      ]
    },
    {
      id: "CVR-006",
      title: "Perapian pot tanaman menghalangi trotoar RW 04 Tembalang",
      category: "lingkungan",
      urgency: "normal",
      status: "diverifikasi",
      district: "Kec. Tembalang",
      kelurahan: "Tembalang",
      address: "Jl. Banjarsari Selatan RW 04, Kel. Tembalang, Kec. Tembalang",
      lat: -7.0559,
      lng: 110.4368,
      createdAt: "2026-12-09 08:30",
      updatedAt: "2026-12-09 10:15",
      description: "Beberapa pot beton bergeser ke jalur pedestrian sehingga menyulitkan pengguna kursi roda.",
      reporterId: "warga-3",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "Komunitas Lapangan",
      verifierId: "komunitas-1",
      closerId: null,
      followers: 6,
      beforePhoto: "assets/img/prop-green.webp",
      afterPhoto: null,
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: null,
      previousStatus: null,
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-09 08:30", status: "diterima", actor: "Sistem CIVORA", note: "Laporan tercatat." },
        { at: "2026-12-09 10:15", status: "diverifikasi", actor: "Komunitas Lapangan (RW 04 Tembalang)", note: "Diverifikasi oleh Komunitas Lapangan. Sesuai aturan, penutupan Tuntas harus dilakukan pihak lain." }
      ]
    },
    {
      id: "CVR-007",
      title: "Aspal rusak di dekat simpang selatan Simpang Lima",
      category: "jalan",
      urgency: "tinggi",
      status: "digabung",
      district: "Kec. Semarang Tengah",
      kelurahan: "Karangkidul",
      address: "Simpang Lima Sisi Selatan, Kel. Karangkidul, Kec. Semarang Tengah",
      lat: -6.9908,
      lng: 110.4233,
      createdAt: "2026-12-08 09:20",
      updatedAt: "2026-12-08 11:30",
      description: "Lubang aspal cukup dalam di sisi selatan bundaran.",
      reporterId: "warga-1",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS A]",
      verifierId: "admin-1",
      closerId: null,
      followers: 3,
      beforePhoto: "assets/img/prop-mobility.webp",
      afterPhoto: null,
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: "CVR-003",
      previousStatus: "diterima",
      rejectReason: null,
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-08 09:20", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk." },
        { at: "2026-12-08 11:30", status: "digabung", actor: "Admin / Moderator", note: "Digabung ke laporan induk CVR-003 karena merujuk titik lubang jalan yang sama." }
      ]
    },
    {
      id: "CVR-008",
      title: "Permintaan pengecatan ulang pagar perumahan pribadi",
      category: "fasilitas",
      urgency: "normal",
      status: "ditolak",
      district: "Kec. Banyumanik",
      kelurahan: "Srondol Wetan",
      address: "Kawasan Srondol Wetan, Kec. Banyumanik, Kota Semarang",
      lat: -7.0672,
      lng: 110.4152,
      createdAt: "2026-12-07 13:05",
      updatedAt: "2026-12-08 09:45",
      description: "Pagar depan rumah warga perlu dicat ulang karena kusam.",
      reporterId: "warga-1",
      reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
      assignedTo: "[NAMA DINAS C]",
      verifierId: null,
      closerId: null,
      followers: 1,
      beforePhoto: null,
      afterPhoto: null,
      transferCount: 0,
      isOverdue: false,
      escalatedToAdmin: false,
      mergedInto: null,
      previousStatus: null,
      rejectReason: "Objek laporan termasuk properti pribadi, bukan fasilitas umum yang menjadi kewenangan layanan publik.",
      appealStatus: "none",
      appealReason: null,
      timeline: [
        { at: "2026-12-07 13:05", status: "diterima", actor: "Sistem CIVORA", note: "Laporan masuk." },
        { at: "2026-12-08 09:45", status: "ditolak", actor: "Admin / Moderator", note: "Ditolak: Objek laporan termasuk properti pribadi, bukan fasilitas umum. Pelapor dapat mengajukan banding 1x." }
      ]
    }
  ],

  SERVICES: [
    {
      slug: "sidnok-adminduk",
      agencyId: "disdukcapil",
      title: "Si D'Nok — Layanan Dokumen Kependudukan Online",
      illustration: "assets/img/svc-admin.webp",
      type: "formulir_digital" as const,
      typeLabel: "Layanan Daring Resmi",
      category: "Kependudukan (Adminduk)",
      agency: "Disdukcapil Kota Semarang",
      sla: "1–3 Hari Kerja",
      fee: "Gratis (Rp 0)",
      hours: "Daring 24 Jam · Loket Senin–Jumat 08.00–15.00 WIB",
      loketAddress: "Jl. Kanguru Raya No. 3, Kel. Gayamsari, Kec. Gayamsari, Kota Semarang 50161",
      lat: -6.9937,
      lng: 110.4494,
      officialUrl: "https://sidnok.semarangkota.go.id/",
      officialDomain: "sidnok.semarangkota.go.id",
      summary: "Pengurusan Kartu Keluarga (KK), Akta Kelahiran, Akta Kematian, Surat Pindah (SKPWNI), KIA, dan Aktivasi IKD secara daring melalui portal resmi Disdukcapil Kota Semarang.",
      requirements: [
        "NIK & Nomor Kartu Keluarga (KK) Kota Semarang yang aktif",
        "Foto/scan dokumen pendukung asli sesuai jenis permohonan (surat keterangan lahir/RT/RW)",
        "Nomor HP aktif / email untuk menerima dokumen PDF bertanda tangan elektronik (TTE)"
      ]
    },
    {
      slug: "epuskesmas-pustaka",
      agencyId: "dinkes",
      title: "e-Puskesmas (PUSTAKA) — Pendaftaran Online Puskesmas",
      illustration: "assets/img/svc-health.webp",
      type: "formulir_digital" as const,
      typeLabel: "Layanan Daring Resmi",
      category: "Kesehatan Masyarakat",
      agency: "Dinas Kesehatan (DKK) Kota Semarang",
      sla: "Pendaftaran Langsung (Real-Time)",
      fee: "Sesuai tarif Perda / Gratis peserta BPJS aktif",
      hours: "Senin–Sabtu sesuai jam poli Puskesmas",
      loketAddress: "Jl. Pandanaran No. 79, Kel. Mugassari, Kec. Semarang Selatan, Kota Semarang 50249",
      lat: -6.9888,
      lng: 110.4150,
      officialUrl: "https://epuskesmas.dinkes.semarangkota.go.id/",
      officialDomain: "epuskesmas.dinkes.semarangkota.go.id",
      summary: "Pendaftaran antrean pasien secara daring untuk seluruh Puskesmas di wilayah Kota Semarang tanpa perlu mengantre panjang di loket pendaftaran.",
      requirements: [
        "NIK KTP Kota Semarang atau nomor rekam medis Puskesmas tujuan",
        "Nomor kepesertaan JKN/BPJS Kesehatan (bila menggunakan jaminan kesehatan)",
        "Pemilihan Puskesmas wilayah, poli tujuan, dan jadwal kunjungan"
      ]
    },
    {
      slug: "bapenda-lakone-pbb",
      agencyId: "bapenda",
      title: "LAKONE & e-SPPT PBB-P2 — Pajak Daerah Online",
      illustration: "assets/img/svc-admin.webp",
      type: "formulir_digital" as const,
      typeLabel: "Layanan Daring Resmi",
      category: "Pajak & Retribusi Daerah",
      agency: "Bapenda Kota Semarang",
      sla: "Cetak e-SPPT Instan · Verifikasi 1–5 Hari Kerja",
      fee: "Gratis biaya layanan (pajak sesuai NJOP/ketetapan)",
      hours: "Daring 24 Jam · Loket Senin–Jumat 08.00–15.00 WIB",
      loketAddress: "Kompleks Balai Kota Semarang, Jl. Pemuda No. 148, Kel. Sekayu, Kec. Semarang Tengah 50132",
      lat: -6.9825,
      lng: 110.4126,
      officialUrl: "https://bapenda.semarangkota.go.id/",
      officialDomain: "bapenda.semarangkota.go.id",
      summary: "Layanan elektronik pengecekan tagihan & unduh e-SPPT PBB-P2, pelaporan E-SPTPD, e-BPHTB, dan layanan pajak daerah LAKONE Kota Semarang.",
      requirements: [
        "Nomor Objek Pajak (NOP) PBB-P2 atau NPWPD Kota Semarang",
        "Identitas wajib pajak (KTP) dan bukti kepemilikan objek bila mengajukan mutasi/pembetulan",
        "Email aktif untuk penerimaan salinan elektronik e-SPPT"
      ]
    },
    {
      slug: "dpmptsp-perizinan",
      agencyId: "dpmptsp",
      title: "Perizinan Berusaha & Non-Berusaha — DPMPTSP Semarang",
      illustration: "assets/img/svc-hero.webp",
      type: "formulir_digital" as const,
      typeLabel: "Layanan Daring Resmi",
      category: "Perizinan & Usaha",
      agency: "DPMPTSP Kota Semarang",
      sla: "Sesuai standar jenis izin (OSS-RBA / Daerah)",
      fee: "Gratis (kecuali retribusi PBG/sesuai Perda)",
      hours: "Daring 24 Jam · Konsultasi Senin–Jumat 08.00–15.00 WIB",
      loketAddress: "Jl. Urip Sumoharjo KM 17, Kel. Mangkang Kulon, Kec. Tugu, Kota Semarang",
      lat: -6.9688803,
      lng: 110.2895721,
      officialUrl: "https://izin.semarangkota.go.id/izin/index",
      officialDomain: "izin.semarangkota.go.id",
      summary: "Pengajuan izin usaha daerah, konsultasi NIB OSS-RBA, izin reklame, izin praktik tenaga kesehatan, dan pelacakan status berkas perizinan secara daring.",
      requirements: [
        "KTP / Akta pendirian usaha & NPWP pemohon",
        "Nomor Induk Berusaha (NIB) untuk permohonan perizinan berusaha",
        "Dokumen teknis pendukung sesuai jenis izin yang diajukan"
      ]
    },
    {
      slug: "mpp-semarang-mangkang",
      agencyId: "dpmptsp",
      title: "Mal Pelayanan Publik (MPP) Kota Semarang — Terminal Mangkang",
      illustration: "assets/img/svc-hero.webp",
      type: "katalog_loket" as const,
      typeLabel: "Katalog & Loket Resmi",
      category: "Layanan Terpadu Satu Atap",
      agency: "MPP Kota Semarang (DPMPTSP)",
      sla: "Pelayanan langsung di tempat sesuai antrean instansi",
      fee: "Sesuai ketentuan instansi (sebagian besar Gratis)",
      hours: "Senin–Kamis 08.00–15.00 WIB · Jumat 08.00–11.30 WIB",
      loketAddress: "Lantai 2 Terminal Tipe A Mangkang, Jl. Jenderal Urip Sumoharjo KM 17, Kel. Mangkang Kulon, Kec. Tugu 50155",
      lat: -6.9766,
      lng: 110.3027,
      officialUrl: "https://dpmptsp.semarangkota.go.id/",
      officialDomain: "dpmptsp.semarangkota.go.id",
      summary: "Pusat layanan tatap muka satu atap yang menggabungkan loket Disdukcapil, Bapenda, Imigrasi, Samsat, Polrestabes, BPJS Kesehatan, BPJS Ketenagakerjaan, dan Kementerian Agama.",
      requirements: [
        "KTP-el asli dan dokumen pendukung sesuai instansi tujuan di dalam MPP",
        "Ambil nomor antrean layanan di meja informasi Lantai 2 Terminal Mangkang",
        "Datang sesuai jam operasional pelayanan publik"
      ]
    },
    {
      slug: "dlh-sampah-lingkungan",
      agencyId: "dlh",
      title: "Layanan Pengelolaan Sampah, Bank Sampah & Lingkungan — DLH",
      illustration: "assets/img/svc-waste.webp",
      type: "katalog_loket" as const,
      typeLabel: "Katalog & Loket Resmi",
      category: "Kebersihan & Lingkungan Hidup",
      agency: "Dinas Lingkungan Hidup (DLH) Kota Semarang",
      sla: "Koordinasi wilayah 1–3 Hari Kerja",
      fee: "Retribusi sampah sesuai Perda · Konsultasi Bank Sampah Gratis",
      hours: "Senin–Jumat 08.00–15.00 WIB",
      loketAddress: "Jl. Tapak No. 1, Kel. Tugurejo, Kec. Tugu, Kota Semarang 50151",
      lat: -6.9752,
      lng: 110.3418,
      officialUrl: "https://dlh.semarangkota.go.id/",
      officialDomain: "dlh.semarangkota.go.id",
      summary: "Informasi jadwal pengangkutan sampah wilayah, pembinaan dan pendaftaran Bank Sampah RW, layanan uji laboratorium lingkungan, serta permohonan pemangkasan pohon rawan tumbang.",
      requirements: [
        "Surat permohonan resmi atau pengantar RT/RW untuk layanan wilayah / pemangkasan pohon",
        "Foto kondisi lokasi dan titik koordinat yang jelas",
        "Kontak penanggung jawab lokasi untuk koordinasi armada lapangan"
      ]
    }
  ],

  DISCUSSIONS: [
    {
      id: "MSW-01",
      title: "Usulan jadwal pengerukan sedimen saluran air di Kec. Tembalang menjelang musim hujan",
      district: "Kec. Tembalang",
      linkedReportId: "CVR-004",
      authorLabel: "Warga Terverifikasi (Tembalang)",
      createdAt: "2026-12-08 18:20",
      body: "Beberapa titik saluran di Jl. Mulawarman Selatan cepat tersumbat saat hujan deras. Bagaimana jika RT/RW menyepakati usulan jadwal pengerukan berkala bersama dinas teknis?",
      supportCount: 28,
      flagged: false,
      hiddenByModerator: false,
      comments: [
        {
          id: "c-1",
          authorLabel: "Komunitas Lapangan (RW 04 Tembalang)",
          roleBadge: "Komunitas Lapangan",
          at: "2026-12-08 19:10",
          text: "Kami siap mengoordinasikan relawan RT 02 dan RT 04 pada Minggu pagi. Usul titik kumpul di dekat simpang Mulawarman."
        },
        {
          id: "c-2",
          replyToId: "c-1",
          replyToAuthor: "Komunitas Lapangan (RW 04 Tembalang)",
          authorLabel: "Petugas [NAMA DINAS A]",
          roleBadge: "Tanggapan Resmi",
          stance: "usulan",
          upvotes: 4,
          at: "2026-12-09 08:40",
          text: "Terima kasih atas inisiatifnya. Koordinasi pengangkutan sedimen dapat diteruskan ke dinas teknis setelah titik prioritas disepakati."
        },
        {
          id: "c-2b",
          replyToId: "c-2",
          replyToAuthor: "Petugas [NAMA DINAS A]",
          authorLabel: "Warga Terverifikasi",
          roleBadge: "Warga (OTP)",
          stance: "bukti",
          upvotes: 2,
          at: "2026-12-09 10:15",
          text: "Siap, titik paling parah ada di dekat jembatan kecil Jl. Mulawarman Selatan (sekitar 40 meter dari simpang RT 04)."
        }
      ]
    },
    {
      id: "MSW-02",
      title: "Usulan perbaikan titik gelap pejalan kaki di koridor Pandanaran - Simpang Lima",
      district: "Kec. Semarang Tengah",
      linkedReportId: "CVR-002",
      authorLabel: "Warga Terverifikasi (Semarang Tengah)",
      createdAt: "2026-12-07 20:05",
      body: "Selain tiga tiang padam pada laporan CVR-002, ada dua titik penyeberangan yang minim pencahayaan saat malam. Mari kumpulkan lokasi pastinya di sini.",
      supportCount: 34,
      flagged: false,
      hiddenByModerator: false,
      comments: [
        {
          id: "c-3",
          authorLabel: "Warga Terverifikasi",
          roleBadge: "Warga",
          at: "2026-12-08 07:15",
          text: "Setuju, terutama di sisi penyeberangan dekat halte. Penerangan sangat membantu pekerja pulang malam."
        }
      ]
    },
    {
      id: "MSW-03",
      title: "Pemanfaatan ruang terbuka Balai RW 09 Pedurungan untuk kegiatan anak dan lansia",
      district: "Kec. Pedurungan",
      linkedReportId: "CVR-005",
      authorLabel: "Warga Terverifikasi (Pedurungan)",
      createdAt: "2026-12-09 10:00",
      body: "Setelah pembersihan semak di Balai RW 09 selesai, warga mengusulkan penataan bangku dan tanaman peneduh agar area bisa dipakai pagi dan sore.",
      supportCount: 19,
      flagged: false,
      hiddenByModerator: false,
      comments: []
    }
  ],

  INITIAL_SERVICE_TICKETS: [
    {
      id: "DEMO-LYN-0001",
      agencyId: "disdukcapil",
      serviceSlug: "sidnok-adminduk",
      serviceTitle: "Si D'Nok — Layanan Dokumen Kependudukan Online",
      agency: "Disdukcapil Kota Semarang",
      applicantId: "warga-1",
      status: "Diproses",
      createdAt: "2026-12-08 10:30",
      note: "Permohonan pembaruan data Kartu Keluarga (KK) via antrean daring Disdukcapil."
    }
  ],

  INITIAL_AUDIT_LOG: [
    { at: "2026-12-09 15:40", actor: "Petugas [NAMA DINAS A]", action: "Menutup CVR-001 sebagai Tuntas dengan foto bukti." },
    { at: "2026-12-08 11:30", actor: "Admin / Moderator", action: "Menggabungkan CVR-007 ke laporan induk CVR-003." },
    { at: "2026-12-08 09:45", actor: "Admin / Moderator", action: "Menolak CVR-008 dengan alasan tertulis (properti pribadi)." }
  ],

  COMMUNITY_EVENTS: [],

  PUBLIC_PROJECTS: [
    {
      id: "PRJ-01",
      title: "Perbaikan Berkala Penerangan Jalan Koridor Pusat Kota",
      agency: "[NAMA DINAS A]",
      district: "Kec. Semarang Tengah",
      budgetLabel: "[ANGGARAN: diverifikasi Pemkot]",
      scheduleLabel: "Tahap Pelaksanaan",
      progress: 65,
      linkedReportId: "CVR-002",
      photo: "assets/img/report-pju.webp",
      summary: "Pemeriksaan panel, penggantian lampu padam, dan penataan kabel penerangan di koridor pejalan kaki."
    },
    {
      id: "PRJ-02",
      title: "Normalisasi Saluran Drainase Wilayah Tembalang - Banyumanik",
      agency: "[NAMA DINAS B]",
      district: "Kec. Tembalang",
      budgetLabel: "[ANGGARAN: diverifikasi Pemkot]",
      scheduleLabel: "Tahap Persiapan Lapangan",
      progress: 35,
      linkedReportId: "CVR-004",
      photo: "assets/img/prop-green.webp",
      summary: "Pengerukan sedimen saluran sekunder dan perbaikan penutup grill untuk mencegah genangan saat hujan deras."
    },
    {
      id: "PRJ-03",
      title: "Pemeliharaan Permukaan Jalan & Keselamatan Simpang Lima",
      agency: "[NAMA DINAS A]",
      district: "Kec. Semarang Tengah",
      budgetLabel: "[ANGGARAN: diverifikasi Pemkot]",
      scheduleLabel: "Survei Teknis Selesai",
      progress: 45,
      linkedReportId: "CVR-003",
      photo: "assets/img/prop-mobility.webp",
      summary: "Penambalan lubang jalan prioritas keselamatan pengendara dan perapian marka penyeberangan."
    }
  ],

  RBAC_MATRIX: [
    { key: "public_view", lockedRoles: ["guest", "warga", "komunitas", "petugas", "admin"], group: "Akses Publik", capability: "Lihat peta laporan, bukti tuntas, layanan & transparansi", guest: "Ya", warga: "Ya", komunitas: "Ya", petugas: "Ya", admin: "Ya" },
    { key: "create_report", group: "Pelaporan & Partisipasi", capability: "Buat laporan baru, ajukan layanan & ikut Forum Warga", guest: "OTP", warga: "Ya", komunitas: "Ya", petugas: "Tidak", admin: "Tidak" },
    { key: "dispute_appeal", group: "Pelaporan & Partisipasi", capability: "Sanggah status Tuntas & ajukan banding 1x (Ditolak)", guest: "Tidak", warga: "Ya", komunitas: "Tidak", petugas: "Tidak", admin: "Tidak" },
    { key: "verify_report", group: "Alur Penanganan", capability: "Verifikasi awal laporan masuk (Diterima ke Diverifikasi)", guest: "Tidak", warga: "Tidak", komunitas: "Ya", petugas: "Tidak", admin: "Ya" },
    { key: "merge_duplicate", group: "Alur Penanganan", capability: "Gabungkan laporan duplikat", guest: "Tidak", warga: "Tidak", komunitas: "Ya", petugas: "Terbatas*", admin: "Ya" },
    { key: "followup_transfer", group: "Alur Penanganan", capability: "Tindaklanjuti & alihkan dinas (maks. 2x)", guest: "Tidak", warga: "Tidak", komunitas: "Tidak", petugas: "Ya", admin: "Ya" },
    { key: "close_tuntas", group: "Alur Penanganan", capability: "Tutup status Tuntas (wajib foto bukti)", guest: "Tidak", warga: "Tidak", komunitas: "Terbatas**", petugas: "Ya", admin: "Tidak" },
    { key: "unmerge_duplicate", lockedRoles: ["admin"], group: "Tata Kelola & Moderasi", capability: "Pisahkan (Unmerge) duplikat keliru", guest: "Tidak", warga: "Tidak", komunitas: "Tidak", petugas: "Tidak", admin: "Ya" },
    { key: "admin_governance", lockedRoles: ["admin"], group: "Tata Kelola & Moderasi", capability: "Putuskan eskalasi, banding 1x, ubah RBAC & moderasi Forum", guest: "Tidak", warga: "Tidak", komunitas: "Tidak", petugas: "Tidak", admin: "Ya" }
  ],

  COMMUNITIES: [
    {
      id: "COM-01",
      name: "Penggerak Lingkungan RW 04 Tembalang",
      district: "Kec. Tembalang",
      focus: "Drainase & Ruang Hijau",
      members: 42,
      verifiedReports: 14,
      waGroupUrl: "https://chat.whatsapp.com/CivoraKomTembalangRW04",
      photo: "assets/img/prop-green.webp",
      description: "Relawan warga Tembalang yang membantu verifikasi lapangan laporan lingkungan, saluran drainase, dan ruang hijau."
    },
    {
      id: "COM-02",
      name: "Forum Warga Peduli Pedestrian Semarang Tengah",
      district: "Kec. Semarang Tengah",
      focus: "Jalan, Trotoar & Penerangan",
      members: 58,
      verifiedReports: 21,
      waGroupUrl: "https://chat.whatsapp.com/CivoraKomPedestrianSmg",
      photo: "assets/img/prop-mobility.webp",
      description: "Komunitas pemantau keselamatan pejalan kaki dan penerangan koridor pusat kota sekitar Simpang Lima dan Pandanaran."
    },
    {
      id: "COM-03",
      name: "Paguyuban Balai Warga Tlogosari Pedurungan",
      district: "Kec. Pedurungan",
      focus: "Fasilitas Umum & Sanitasi",
      members: 35,
      verifiedReports: 9,
      waGroupUrl: "https://chat.whatsapp.com/CivoraKomBalaiTlogosari",
      photo: "assets/img/prop-community.webp",
      description: "Pengurus kampung dan karang taruna yang mengoordinasikan perawatan taman bermain, balai RW, dan bank sampah."
    }
  ],

  CAMPAIGNS: [
    {
      id: "CMP-01",
      title: "Gerakan Bebas Saluran Tersumbat Musim Hujan Tembalang",
      district: "Kec. Tembalang",
      organizer: "Penggerak Lingkungan RW 04 Tembalang",
      status: "Sedang Berjalan",
      targetLabel: "15 titik saluran",
      progress: 73,
      volunteers: 22,
      quota: 30,
      linkedReportId: "CVR-004",
      waGroupUrl: "https://chat.whatsapp.com/CivoraAksiDrainaseSmg01",
      photo: "assets/img/svc-waste.webp",
      summary: "Pemetaan dan pembersihan berkala grill drainase di titik rawan genangan bersama warga dan [NAMA DINAS B]."
    },
    {
      id: "CMP-02",
      title: "Audit Titik Gelap Koridor Pejalan Kaki Pusat Kota",
      district: "Kec. Semarang Tengah",
      organizer: "Forum Warga Peduli Pedestrian Semarang Tengah",
      status: "Terbuka Relawan",
      targetLabel: "10 koridor jalan",
      progress: 50,
      volunteers: 15,
      quota: 25,
      linkedReportId: "CVR-002",
      waGroupUrl: "https://chat.whatsapp.com/CivoraAksiPenerangan02",
      photo: "assets/img/report-pju.webp",
      summary: "Pendataan titik lampu padam dan penyeberangan gelap untuk diteruskan secara terstruktur ke [NAMA DINAS A]."
    }
  ]
};

export default data;
