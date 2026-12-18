import { parseMarkup } from "./renderMarkup";

// Retain the original hierarchy, SVG and accessibility hooks for CSS/DOM parity.
const shell = `
  <a href="#main-content" class="skip-link">Langsung ke konten utama</a>

  <!-- Intro Curtain Overlay -->
  <div id="intro" class="intro-overlay" aria-label="Animasi pembuka CIVORA" hidden>
    <div class="curtain l" aria-hidden="true"></div>
    <div class="curtain r" aria-hidden="true"></div>
    <div class="intro-stage">
      <div class="intro-brand">
        <div class="intro-mark intro-mark-3d" aria-hidden="true">
          <img src="assets/img/civora-cpin-3d.webp" alt="" class="intro-cpin-3d" decoding="sync" fetchpriority="high" />
        </div>
        <p class="intro-word" aria-hidden="true">
          <span>c</span><span>i</span><span>v</span><span>o</span><span>r</span><span>a</span>
        </p>
      </div>
      <p class="intro-tag">Layanan Publik &middot; Peta Laporan &middot; Musyawarah Warga</p>
    </div>
    <div class="intro-bar" aria-hidden="true"><i></i></div>
  </div>

  <!-- Top Navigation Header -->
  <header class="topbar">
    <div class="topbar-inner">
      <div class="topbar-start">
        <button type="button" class="icon-btn mobile-only-btn portal-only" id="sidebar-open-btn"
          aria-label="Buka menu modul" aria-expanded="false" aria-controls="portal-sidebar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <a href="#beranda" class="brand" aria-label="Beranda CIVORA Kota Semarang">
          <svg class="brand-logo" width="32" height="32" viewBox="0 0 100 100" aria-hidden="true">
            <path class="brand-ring" d="M76.05 28.14 A34 34 0 1 0 76.05 71.86" fill="none" stroke="#12355B"
              stroke-width="12" stroke-linecap="round" />
            <path fill-rule="evenodd" fill="#F2994A"
              d="M50 70 C50 70 37 56 37 46 A13 13 0 0 1 63 46 C63 56 50 70 50 70Z M50 41 a5 5 0 1 0 0.01 0Z" />
            <circle cx="84" cy="50" r="6" fill="#1A8F87" />
          </svg>
          <div class="brand-text">
            <span class="brand-name">civora</span>
            <span class="brand-sub">Kota Semarang</span>
          </div>
        </a>
      </div>

      <!-- Landing-Only Clean Centered Pill Nav -->
      <nav class="landing-top-nav landing-only" aria-label="Navigasi bagian beranda">
        <button type="button" class="landing-nav-link" data-scroll-sec="sec-layanan">Layanan</button>
        <button type="button" class="landing-nav-link" data-scroll-sec="sec-bukti">Laporan Terkini</button>
        <button type="button" class="landing-nav-link" data-scroll-sec="sec-mulai">Bantuan &amp; Privasi</button>
      </nav>

      <!-- Portal-Only Quick Search -->
      <button type="button" class="topbar-search portal-only" id="global-search-btn"
        aria-label="Cari laporan, layanan, atau wilayah">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <span class="topbar-search-text">Cari laporan, jalan, atau layanan...</span>
      </button>

      <div class="topbar-actions">
        <!-- Landing Clear Action Pair -->
        <a href="#masuk" class="landing-nav-link landing-only landing-login-link">Masuk</a>
        <a href="#lapor" class="btn btn-action landing-only landing-cta-btn">Buat Laporan</a>

        <!-- Accessibility Text Size Toggle (Senior-Friendly A+) -->
        <button type="button" class="icon-btn text-size-btn portal-only" id="text-size-toggle"
          aria-label="Perbesar ukuran teks agar lebih mudah dibaca" aria-pressed="false"
          title="Perbesar / normalkan ukuran teks">A+</button>

        <!-- Portal Actions -->
        <button type="button" class="icon-btn mobile-search-btn portal-only" id="mobile-search-btn"
          aria-label="Cari cepat">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
        <a href="#lapor" class="btn btn-action topbar-lapor-btn portal-only">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
            stroke-linecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Buat Laporan</span>
        </a>
        <a href="#notifikasi" class="icon-btn notif-btn portal-only" aria-label="Pusat notifikasi">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span class="notif-dot tabular" id="topbar-notif-count">2</span>
        </a>
        <button type="button" class="role-chip portal-only" id="role-trigger-btn" aria-label="Buka halaman akun">
          <span class="role-avatar" id="topbar-avatar">T</span>
          <span class="role-chip-meta">
            <span class="role-chip-name" id="topbar-user-name">Tamu Publik</span>
            <span class="role-chip-role" id="topbar-role-label">Mode Baca Publik</span>
          </span>
        </button>
      </div>
    </div>
  </header>

  <!-- Mobile Drawer Backdrop -->
  <div class="sidebar-backdrop" id="sidebar-backdrop" hidden></div>

  <!-- Workspace Shell -->
  <div class="portal-shell">
    <aside class="portal-sidebar portal-only" id="portal-sidebar" aria-label="Navigasi modul CIVORA">
      <div class="sidebar-mobile-head">
        <strong class="sidebar-mobile-title">Modul CIVORA</strong>
        <button type="button" class="icon-btn" id="sidebar-close-btn" aria-label="Tutup menu modul">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav class="sidebar-nav" aria-label="Daftar modul">
        <div class="sidebar-group">
          <span class="sidebar-group-label">Menu Utama</span>
          <a href="#dashboard" class="side-link" data-nav="dashboard">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
            </svg>
            <span>Ringkasan</span>
          </a>
          <a href="#peta" class="side-link" data-nav="peta">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
              <line x1="9" y1="3" x2="9" y2="18" />
              <line x1="15" y1="6" x2="15" y2="21" />
            </svg>
            <span>Peta Laporan</span>
          </a>
          <a href="#lapor" class="side-link" data-nav="lapor">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Buat Laporan</span>
          </a>
          <a href="#layanan" class="side-link" data-nav="layanan">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <span>Layanan Harian</span>
          </a>
          <a href="#musyawarah" class="side-link" data-nav="musyawarah">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Forum Warga</span>
          </a>
          <a href="#akun" class="side-link" data-nav="akun" id="sidebar-akun-link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span id="sidebar-akun-label">Akun Saya</span>
          </a>
        </div>

        <details class="sidebar-more">
          <summary class="sidebar-more-btn">
            <span>Menu Lainnya</span>
            <svg class="sidebar-more-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </summary>
          <div class="sidebar-group sidebar-more-list">
            <a href="#laporan" class="side-link" data-nav="laporan-list">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
              <span>Daftar Semua Laporan</span>
            </a>
            <a href="#komunitas" class="side-link" data-nav="komunitas">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Komunitas Lapangan</span>
            </a>
            <a href="#analitik" class="side-link" data-nav="analitik">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              <span>Data Wilayah</span>
            </a>
          </div>
        </details>
      </nav>
    </aside>

    <div class="workspace-col">
      <main id="main-content" class="app-main" tabindex="-1"></main>
      <footer class="portal-footer">
        <span><strong>CIVORA Kota Semarang</strong> &middot; Layanan Publik, Peta Laporan &amp; Forum Warga</span>
        <div class="footer-meta-actions">
          <span>Simulasi lokal, bukan kanal pengaduan resmi.</span>
          <button type="button" class="demo-trigger-btn" id="open-demo-mode-btn"
            aria-label="Buka panel Mode Demo untuk pengujian peran">Mode Demo</button>
        </div>
      </footer>
    </div>
  </div>

  <!-- Mobile Bottom Navigation (Agreed 5-Slot Layout: Peta, Layanan, +Lapor, Musyawarah, Akun) -->
  <nav class="mobile-bottom-nav portal-only" aria-label="Navigasi utama mobile">
    <a href="#peta" class="mob-nav-item" data-nav="peta">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
        <line x1="9" y1="3" x2="9" y2="18" />
        <line x1="15" y1="6" x2="15" y2="21" />
      </svg>
      <span>Peta</span>
    </a>
    <a href="#layanan" class="mob-nav-item" data-nav="layanan">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
      <span>Layanan</span>
    </a>
    <a href="#lapor" class="mob-fab" data-nav="lapor" aria-label="Buat Laporan Baru">
      <span class="mob-fab-circle">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
      <span class="mob-fab-label">Lapor</span>
    </a>
    <a href="#musyawarah" class="mob-nav-item" data-nav="musyawarah">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      <span>Forum</span>
    </a>
    <a href="#akun" class="mob-nav-item" data-nav="akun">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
      <span id="mob-akun-label">Akun</span>
    </a>
  </nav>

  <!-- Native Accessible Modal Dialog -->
  <dialog id="civora-modal" class="modal-dialog" closedby="any" aria-labelledby="modal-title">
    <div class="modal-head">
      <div>
        <h1 id="modal-title" class="modal-title"></h1>
        <p id="modal-subtitle" class="modal-subtitle"></p>
      </div>
      <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Tutup dialog">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
    <div id="modal-body" class="modal-body"></div>
  </dialog>

  <!-- Live Toast Region -->
  <div id="toast-region" class="toast-region" role="status" aria-live="polite" aria-atomic="true"></div>

`;

export function PortalShell() {
  return <>{parseMarkup(shell)}</>;
}
