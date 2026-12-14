import { moderationQueue, visibleCommentCount } from "./moderation";
import { renderServiceTicket } from "./pages/service-tickets";
import { activeServiceQueue } from "./service-workflow";
import { isReportInWorkQueue } from "./report-transfers";
import { renderLandingView } from "./pages/landing";
import { renderDashboardView } from "./pages/dashboard";
import { renderMapView } from "./pages/map";
import { renderReportsDirectoryView } from "./pages/reports-list";
import { renderReportDetailView } from "./pages/report-detail";
import { renderCreateReportView } from "./pages/report-create";
import { renderServicesView } from "./pages/services";
import { renderServiceDetailView } from "./pages/service-detail";
import { renderDiscussionsView } from "./pages/discussions";
import { renderDiscussionDetailView } from "./pages/discussion-detail";
import { renderCommunitiesView } from "./pages/communities";
import { renderAnalyticsView } from "./pages/analytics";
import { renderNotificationsView } from "./pages/notifications";
import { renderLoginView } from "./pages/login";
import { renderAccountView, renderTasksView } from "./pages/account";

type DetailRoute = { name: "tiket-layanan" | "laporan" | "layanan-detail" | "musyawarah-detail"; param: string };
type PlainRoute = { param?: never; name: "tugas" | "beranda" | "dashboard" | "peta" | "laporan-list" | "lapor" | "layanan" | "musyawarah" | "komunitas" | "analitik" | "notifikasi" | "masuk" | "akun" };
type Route = DetailRoute | PlainRoute;

type NavIcon = keyof typeof NAV_ICONS;
interface NavLink { nav: string; href: string; icon: string; label: string; tab?: string; badge?: number; badgeTone?: string; fab?: boolean; }
interface RoleNavConfig { label: string; cta: { href: string; text: string; cls: string; icon: NavIcon; tab?: string }; primary: { group: string; items: NavLink[] }[]; more: NavLink[]; mobile: NavLink[]; }

export function toggleMotionPause() {
    ui.motionPaused = !ui.motionPaused;
    document.body.classList.toggle("motion-paused", ui.motionPaused);
    document.querySelectorAll("[data-toggle-pulse]").forEach((b) => {
      b.textContent = ui.motionPaused ? "Aktifkan Kedipan Kritis" : "Jeda Kedipan";
      b.setAttribute("aria-pressed", String(ui.motionPaused));
    });
  }

  /* ---------- Role Metrics Helper (Shared by Chrome & Dashboards) ---------- */
export function getRoleQueueCounts() {
    const r = state.reports || [];
    const komVerify = r.filter((x) => x.status === "diterima").length;
    const komTasks = r.filter(x => isReportInWorkQueue(x, DATA.ROLES.komunitas)).length;
    const petActor = getUser().role === "petugas" ? getUser() : DATA.ROLES.petugas;
    const petQueue = r.filter(x => isReportInWorkQueue(x, petActor)).length;
    const petSvc = activeServiceQueue(getUser()).length;
    const admEsc = r.filter((x) => x.isOverdue || x.escalatedToAdmin).length;
    const admAppeal = r.filter((x) => x.appealStatus === "pending").length;
    const admMerged = r.filter((x) => x.status === "digabung").length;
    const admMod = moderationQueue(state.discussions).length;
    return { komVerify, komTasks, petQueue, petSvc, admEsc, admAppeal, admMerged, admMod };
  }

  const NAV_ICONS = {
    home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
    map: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
    plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
    doc: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    chat: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    check: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    list: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    chart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    briefcase: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`,
    shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    alert: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    merge: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/></svg>`,
  };

  function getRoleNavConfig(role: string, counts: ReturnType<typeof getRoleQueueCounts>): RoleNavConfig {
    if (role === "guest") {
      return {
        label: "Mode Baca Publik",
        cta: { href: "#masuk", text: "Masuk Akun", cls: "btn-primary", icon: "user" },
        primary: [
          { group: "Jelajah Publik", items: [
            { nav: "beranda", href: "#beranda", icon: "home", label: "Beranda Publik" },
            { nav: "peta", href: "#peta", icon: "map", label: "Peta Laporan" },
            { nav: "layanan", href: "#layanan", icon: "doc", label: "Layanan Harian" },
            { nav: "musyawarah", href: "#musyawarah", icon: "chat", label: "Forum Warga" },
            { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas & Relawan" },
          ]}
        ],
        more: [
          { nav: "laporan-list", href: "#laporan", icon: "list", label: "Daftar Laporan" },
          { nav: "analitik", href: "#analitik", icon: "chart", label: "Data Wilayah" },

        ],
        mobile: [
          { nav: "peta", href: "#peta", icon: "map", label: "Peta" },
          { nav: "layanan", href: "#layanan", icon: "doc", label: "Layanan" },
          { nav: "lapor", href: "#lapor", icon: "plus", label: "Lapor", fab: true },
          { nav: "musyawarah", href: "#musyawarah", icon: "chat", label: "Forum Warga" },
          { nav: "akun", href: "#akun", icon: "user", label: "Akun" },
        ]
      };
    }
    if (role === "warga") {
      const canMakeReport = canRoleByRbac("warga", "create_report");
      return {
        label: "Warga Semarang",
        cta: canMakeReport
          ? { href: "#lapor", text: "Buat Laporan", cls: "btn-action", icon: "plus" }
          : { href: "#laporan", text: "Daftar Laporan", cls: "btn-primary", icon: "list" },
        primary: [
          { group: "Aktivitas Saya", items: [
            { nav: "dashboard", href: "#dashboard", icon: "home", label: "Beranda Warga" },
            ...(canMakeReport ? [{ nav: "lapor", href: "#lapor", icon: "plus", label: "Buat Laporan Baru" }] : []),
            { nav: "laporan-list", href: "#laporan", icon: "list", label: "Daftar Laporan" },
            { nav: "tugas", href: "#tugas", icon: "doc", label: "Laporan Saya", tab: "laporan" },
            { nav: "layanan", href: "#layanan", icon: "doc", label: "Layanan Harian" },
          ]},
          { group: "Lingkungan", items: [
            { nav: "peta", href: "#peta", icon: "map", label: "Peta Laporan" },
            { nav: "musyawarah", href: "#musyawarah", icon: "chat", label: "Forum Warga" },
            { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas & Relawan" },
          ]}
        ],
        more: [

          { nav: "akun", href: "#akun", icon: "user", label: "Akun Warga" },
        ],
        mobile: [
          { nav: "peta", href: "#peta", icon: "map", label: "Peta" },
          { nav: "layanan", href: "#layanan", icon: "doc", label: "Layanan" },
          { nav: "lapor", href: "#lapor", icon: "plus", label: "Lapor", fab: true },
          { nav: "musyawarah", href: "#musyawarah", icon: "chat", label: "Forum Warga" },
          { nav: "akun", href: "#akun", icon: "user", label: "Akun" },
        ]
      };
    }
    if (role === "komunitas") {
      const canMakeReport = canRoleByRbac("komunitas", "create_report");
      return {
        label: "Komunitas Lapangan",
        cta: { href: "#tugas", text: `Verifikasi (${counts.komVerify})`, cls: "btn-teal", icon: "check", tab: "verifikasi" },
        primary: [
          { group: "Meja Lapangan", items: [
            { nav: "dashboard", href: "#dashboard", icon: "home", label: "Meja Komunitas" },
            ...(canMakeReport ? [{ nav: "lapor", href: "#lapor", icon: "plus", label: "Buat Laporan Baru" }] : []),
            { nav: "tugas", href: "#tugas", icon: "check", label: "Antrean Verifikasi", badge: counts.komVerify, tab: "verifikasi" },
            { nav: "tugas", href: "#tugas", icon: "briefcase", label: "Tugas Komunitas", badge: counts.komTasks, tab: "tugas" },
          ]},
          { group: "Wilayah & Warga", items: [
            { nav: "laporan-list", href: "#laporan", icon: "list", label: "Daftar Laporan" },
            { nav: "peta", href: "#peta", icon: "map", label: "Peta Wilayah" },
            { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas & Relawan" },
            { nav: "musyawarah", href: "#musyawarah", icon: "chat", label: "Forum Warga" },
          ]}
        ],
        more: [

          { nav: "akun", href: "#akun", icon: "user", label: "Akun Komunitas" },
        ],
        mobile: [
          { nav: "dashboard", href: "#dashboard", icon: "home", label: "Meja" },
          { nav: "tugas", href: "#tugas", icon: "check", label: "Verifikasi", tab: "verifikasi" },
          { nav: "peta", href: "#peta", icon: "map", label: "Peta", fab: true },
          { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas" },
          { nav: "akun", href: "#akun", icon: "user", label: "Akun" },
        ]
      };
    }
    if (role === "petugas") {
      return {
        label: "Petugas Dinas",
        cta: { href: "#tugas", text: `Antrean Dinas (${counts.petQueue})`, cls: "btn-primary", icon: "briefcase", tab: "laporan" },
        primary: [
          { group: "Operasional Dinas", items: [
            { nav: "dashboard", href: "#dashboard", icon: "home", label: "Meja Dinas" },
            { nav: "tugas", href: "#tugas", icon: "briefcase", label: "Antrean Tiket", badge: counts.petQueue, tab: "laporan" },
            { nav: "tugas", href: "#tugas", icon: "doc", label: "Layanan Masuk", badge: counts.petSvc, tab: "layanan" },
            { nav: "peta", href: "#peta", icon: "map", label: "Peta Titik Dinas" },
          ]},
          { group: "Pemantauan", items: [
            { nav: "laporan-list", href: "#laporan", icon: "list", label: "Daftar Laporan" },
            { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas & Relawan" },
          ]}
        ],
        more: [
          { nav: "analitik", href: "#analitik", icon: "chart", label: "Data Wilayah" },

          { nav: "akun", href: "#akun", icon: "user", label: "Akun Dinas" },
        ],
        mobile: [
          { nav: "dashboard", href: "#dashboard", icon: "home", label: "Dinas" },
          { nav: "tugas", href: "#tugas", icon: "briefcase", label: "Antrean", tab: "laporan" },
          { nav: "peta", href: "#peta", icon: "map", label: "Peta", fab: true },
          { nav: "laporan-list", href: "#laporan", icon: "list", label: "Laporan" },
          { nav: "akun", href: "#akun", icon: "user", label: "Akun" },
        ]
      };
    }
    // admin
    return {
      label: "Admin / Moderator",
      cta: { href: "#tugas", text: `Eskalasi (${counts.admEsc})`, cls: "btn-danger-solid", icon: "alert", tab: "eskalasi" },
      primary: [
        { group: "Pusat Kendali", items: [
          { nav: "dashboard", href: "#dashboard", icon: "home", label: "Ringkasan Kendali" },
          { nav: "tugas", href: "#tugas", icon: "alert", label: "Eskalasi", badge: counts.admEsc, badgeTone: "danger", tab: "eskalasi" },
          { nav: "tugas", href: "#tugas", icon: "shield", label: "Banding Ditolak", badge: counts.admAppeal, tab: "banding" },
          { nav: "tugas", href: "#tugas", icon: "merge", label: "Duplikat / Gabung", badge: counts.admMerged, tab: "duplikat" },
        ]},
        { group: "Tata Kelola", items: [
          { nav: "laporan-list", href: "#laporan", icon: "list", label: "Daftar Laporan" },
          { nav: "peta", href: "#peta", icon: "map", label: "Peta Kota" },
          { nav: "tugas", href: "#tugas", icon: "chat", label: "Moderasi Forum", badge: counts.admMod, tab: "musyawarah" },
          { nav: "tugas", href: "#tugas", icon: "list", label: "Matriks RBAC", tab: "rbac" },
          { nav: "tugas", href: "#tugas", icon: "doc", label: "Jejak Audit", tab: "audit" },
        ]}
      ],
      more: [
        { nav: "analitik", href: "#analitik", icon: "chart", label: "Data Wilayah" },

        { nav: "komunitas", href: "#komunitas", icon: "users", label: "Komunitas & Relawan" },
        { nav: "akun", href: "#akun", icon: "user", label: "Akun Admin" },
      ],
      mobile: [
        { nav: "dashboard", href: "#dashboard", icon: "home", label: "Kendali" },
        { nav: "tugas", href: "#tugas", icon: "alert", label: "Eskalasi", tab: "eskalasi" },
        { nav: "laporan-list", href: "#laporan", icon: "list", label: "Laporan", fab: true },
        { nav: "tugas", href: "#tugas", icon: "shield", label: "RBAC", tab: "rbac" },
        { nav: "akun", href: "#akun", icon: "user", label: "Akun" },
      ]
    };
  }

  /* ---------- Chrome & Navigation Sync ---------- */
export function closeMobileSidebar() {
    const sb = document.getElementById("portal-sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("sidebar-open-btn");
    if (sb) sb.classList.remove("is-open");
    if (bd) bd.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

export function updateChrome() {
    const u = getUser();
    const counts = getRoleQueueCounts();
    const cfg = getRoleNavConfig(u.role, counts);
    document.body.dataset.role = u.role;

    const avatar = document.getElementById("topbar-avatar");
    const nameEl = document.getElementById("topbar-user-name");
    const roleEl = document.getElementById("topbar-role-label");
    const notifCount = document.getElementById("topbar-notif-count");

    if (avatar) avatar.textContent = u.avatar;
    if (nameEl) nameEl.textContent = (u.role === "warga" && state.accountPrefs?.displayName) ? state.accountPrefs.displayName : u.name;
    if (roleEl) roleEl.textContent = u.shortRole;
    if (notifCount) {
      const unread = getUnreadNotificationCount();
      notifCount.textContent = String(unread);
      notifCount.hidden = unread === 0;
    }

    // Dynamic Topbar Primary CTA per Role (No "+ Buat Laporan" for Admin/Petugas/Komunitas!)
    const topCta = document.querySelector<HTMLAnchorElement>(".topbar-lapor-btn");
    if (topCta) {
      topCta.setAttribute("href", cfg.cta.href);
      topCta.className = `btn ${cfg.cta.cls} topbar-lapor-btn portal-only`;
      topCta.innerHTML = `${NAV_ICONS[cfg.cta.icon] || ""}<span>${esc(cfg.cta.text)}</span>`;
      topCta.onclick = cfg.cta.tab ? (e) => {
        ui.akunTab = cfg.cta.tab;
        if (parseHash().name === "tugas") {
          e.preventDefault();
          closeMobileSidebar();
          renderRoute();
        }
      } : null;
    }

    const route = parseHash();
    const activeNav =
      route.name === "laporan"
        ? "laporan-list"
        : route.name === "tiket-layanan"
        ? "tugas"
        : route.name === "layanan-detail"
        ? "layanan"
        : route.name === "musyawarah-detail"
        ? "musyawarah"
        : route.name;

    // Render Role-Specific Sidebar
    const sideNav = document.querySelector("#portal-sidebar .sidebar-nav");
    if (sideNav) {
      const renderLink = (it: NavLink) => {
        const isTabActive = it.tab ? (activeNav === "tugas" && ui.akunTab === it.tab) : (activeNav === it.nav && !it.tab);
        const badgeHtml = typeof it.badge === "number" && it.badge > 0
          ? `<span class="side-badge ${it.badgeTone === "danger" ? "is-danger" : ""} tabular">${it.badge}</span>`
          : "";
        return `<a href="${it.href}" class="side-link ${isTabActive ? "is-active" : ""}" data-nav="${it.nav}" ${it.tab ? `data-set-akun-tab="${it.tab}"` : ""} ${isTabActive ? 'aria-current="page"' : ""}>${NAV_ICONS[it.icon] || ""}<span>${esc(it.label)}</span>${badgeHtml}</a>`;
      };

      const groupsHtml = cfg.primary.map((g) => `
        <div class="sidebar-group">
          <span class="sidebar-group-label">${esc(g.group)}</span>
          ${g.items.map(renderLink).join("")}
        </div>
      `).join("");

      const moreHtml = cfg.more.length ? `
        <div class="sidebar-group">
          <span class="sidebar-group-label">Lainnya</span>
          ${cfg.more.map(renderLink).join("")}
        </div>
      ` : "";

      const roleBanner = `<div class="sidebar-role-pill is-${esc(u.role)}"><span>Ruang Kerja</span><strong>${esc(cfg.label)}</strong></div>`;
      sideNav.innerHTML = roleBanner + groupsHtml + moreHtml;

      sideNav.querySelectorAll("[data-set-akun-tab]").forEach((a) => {
        a.addEventListener("click", (e) => {
          ui.akunTab = a.getAttribute("data-set-akun-tab");
          if (parseHash().name === "tugas") {
            e.preventDefault();
            closeMobileSidebar();
            renderRoute();
          }
        });
      });
    }

    // Render Role-Specific Mobile Bottom Nav
    const mobNav = document.querySelector("nav.mobile-bottom-nav");
    if (mobNav) {
      mobNav.innerHTML = cfg.mobile.map((it) => {
        const isTabActive = it.tab ? (activeNav === "tugas" && ui.akunTab === it.tab) : (activeNav === it.nav && !it.tab);
        if (it.fab) {
          return `<a href="${it.href}" class="mob-fab ${isTabActive ? "is-active" : ""}" data-nav="${it.nav}" ${it.tab ? `data-set-akun-tab="${it.tab}"` : ""} aria-label="${esc(it.label)}"><span class="mob-fab-circle">${NAV_ICONS[it.icon] || ""}</span><span class="mob-fab-label">${esc(it.label)}</span></a>`;
        }
        return `<a href="${it.href}" class="mob-nav-item ${isTabActive ? "is-active" : ""}" data-nav="${it.nav}" ${it.tab ? `data-set-akun-tab="${it.tab}"` : ""} ${isTabActive ? 'aria-current="page"' : ""}>${NAV_ICONS[it.icon] || ""}<span>${esc(it.label)}</span></a>`;
      }).join("");

      mobNav.querySelectorAll("[data-set-akun-tab]").forEach((a) => {
        a.addEventListener("click", (e) => {
          ui.akunTab = a.getAttribute("data-set-akun-tab");
          if (parseHash().name === "tugas") {
            e.preventDefault();
            closeMobileSidebar();
            renderRoute();
          }
        });
      });
    }
  }

  /* ---------- Router ---------- */
export function navigate(hash: string) {
    if (window.location.hash === hash) renderRoute();
    else window.location.hash = hash;
  }

export function parseHash(): Route {
    const raw = (window.location.hash || "#beranda").replace(/^#/, "");
    const parts = raw.split("/").filter(Boolean);
    const head = parts[0] || "beranda";
    if (head === "beranda" || head === "landing") return { name: "beranda" };
    if (head === "dashboard") return { name: "dashboard" };
    if (head === "peta") return { name: "peta" };
    if (head === "laporan" && parts[1]) return { name: "laporan", param: parts[1] };
    if (head === "laporan") return { name: "laporan-list" };
    if (head === "lapor") return { name: "lapor" };
    if (head === "layanan" && parts[1]) return { name: "layanan-detail", param: parts[1] };
    if (head === "layanan") return { name: "layanan" };
    if (head === "musyawarah" && parts[1]) return { name: "musyawarah-detail", param: parts[1] };
    if (head === "musyawarah") return { name: "musyawarah" };
    if (head === "komunitas") return { name: "komunitas" };
    if (head === "aksi") return { name: "komunitas" };
    if (head === "analitik") return { name: "analitik" };
    if (head === "transparansi") return { name: "analitik" };
    if (head === "notifikasi") return { name: "notifikasi" };
    if (head === "masuk" || head === "login") return { name: "masuk" };
    if (head === "tugas" && parts[1] === "layanan" && parts[2]) return { name: "tiket-layanan", param: parts[2] };
    if (head === "tugas") return { name: "tugas" };
    if (head === "akun") return { name: "akun" };
    return { name: "beranda" };
  }

  let lastRenderedRouteKey = null;

  function restoreScrollPosition(y: number) {
    const targetY = Math.max(0, Number(y) || 0);
    try {
      window.scrollTo({ top: targetY, behavior: "instant" });
    } catch (_) {
      window.scrollTo(0, targetY);
    }
    document.documentElement.scrollTop = targetY;
    document.body.scrollTop = targetY;
  }

export function renderRoute() {
    closeMobileSidebar();
    destroyMaps();
    // Keep old bookmarks and notifications usable without adding a browser-history step.
    const alias = window.location.hash === "#aksi" ? "#komunitas/kampanye"
      : window.location.hash === "#transparansi" ? "#analitik" : null;
    if (alias) window.history.replaceState(window.history.state, "", alias);
    const campaignAnchor = window.location.hash === "#komunitas/kampanye";
    const route = parseHash();
    const activeRole = state.currentRole || "guest";
    // Lampiran C Route Guards: guests cannot enter private/workspace routes
    const AUTH_ONLY_ROUTES = ["dashboard", "notifikasi", "tugas", "tiket-layanan", "akun"];
    if (activeRole === "guest" && AUTH_ONLY_ROUTES.includes(route.name)) {
      ui.returnHash = window.location.hash || `#${route.name}`;
      if (window.location.hash !== "#masuk") {
        window.location.hash = "#masuk";
        return;
      }
    }
    if (activeRole !== "guest" && route.name === "masuk") {
      window.location.hash = "#dashboard";
      return;
    }

    const routeKey = `${route.name}:${route.param || (campaignAnchor ? "kampanye" : "")}`;
    const isSameRoute = lastRenderedRouteKey === routeKey;
    const savedScrollY = isSameRoute
      ? (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0)
      : 0;
    lastRenderedRouteKey = routeKey;

    document.body.classList.toggle("is-landing", route.name === "beranda");
    document.body.classList.toggle("is-auth", route.name === "masuk");
    document.body.classList.toggle("is-map", route.name === "peta");
    updateChrome();
    const main = document.getElementById("main-content");
    const prevHeight = isSameRoute && main ? main.offsetHeight : 0;
    if (prevHeight > 0) {
      main.style.minHeight = `${prevHeight}px`;
      main.style.overflowAnchor = "none";
    }

    switch (route.name) {
      case "beranda":
        renderLandingView(main);
        break;
      case "dashboard":
        renderDashboardView(main);
        break;
      case "peta":
        renderMapView(main);
        break;
      case "laporan-list":
        renderReportsDirectoryView(main);
        break;
      case "laporan":
        renderReportDetailView(main, route.param);
        break;
      case "lapor":
        renderCreateReportView(main);
        break;
      case "layanan":
        renderServicesView(main);
        break;
      case "tiket-layanan":
        renderServiceTicket(main, route.param);
        break;
      case "layanan-detail":
        renderServiceDetailView(main, route.param);
        break;
      case "musyawarah":
        renderDiscussionsView(main);
        break;
      case "musyawarah-detail":
        renderDiscussionDetailView(main, route.param);
        break;
      case "komunitas":
        renderCommunitiesView(main);
        break;
      case "analitik":
        renderAnalyticsView(main);
        break;
      case "notifikasi":
        renderNotificationsView(main);
        break;
      case "masuk":
        renderLoginView(main);
        break;
      case "tugas":
        renderTasksView(main);
        break;
      case "akun":
        renderAccountView(main);
        break;
      default:
        renderDashboardView(main);
    }
    if (main) {
      main.classList.remove("civ-enter");
      void main.offsetWidth;
      main.classList.add("civ-enter");
    }
    if (isSameRoute) {
      restoreScrollPosition(savedScrollY);
      requestAnimationFrame(() => {
        restoreScrollPosition(savedScrollY);
        if (main) {
          main.style.minHeight = "";
          main.style.overflowAnchor = "";
        }
      });
      setTimeout(() => restoreScrollPosition(savedScrollY), 40);
    } else {
      if (main) {
        main.style.minHeight = "";
        main.style.overflowAnchor = "";
      }
      restoreScrollPosition(0);
      if (campaignAnchor) document.getElementById("kampanye-relawan")?.scrollIntoView({ block: "start" });
    }
  }

  /* ---------- Global Quick Search Modal (Ctrl+K) ---------- */
export function openGlobalSearchModal() {
    openModal(
      "Pencarian Cepat CIVORA",
      "Cari kode laporan (CVR), jalan, layanan harian, komunitas, atau kampanye relawan.",
      `
        <div class="field" style="gap:10px;">
          <label class="field-label" for="gs-input">Kata Kunci Pencarian</label>
          <input type="search" class="input" id="gs-input" placeholder="Ketik: Pandanaran, CVR-003, drainase, loket..." autofocus />
          <div id="gs-results" class="search-result-list" role="region" aria-label="Hasil pencarian"></div>
        </div>
      `,
      (root) => {
        const input = root.querySelector<HTMLInputElement>("#gs-input");
        const box = root.querySelector("#gs-results");
        function updateResults() {
          const q = input.value.trim().toLowerCase();
          const items = [];
          state.reports.forEach((r) => {
            if (!q || `${r.id} ${r.title} ${r.address} ${r.district}`.toLowerCase().includes(q)) {
              items.push({ kind: "Laporan", code: r.id, title: r.title, sub: `${r.district} · ${DATA.STATUS_META[r.status].label}`, hash: `#laporan/${r.id}` });
            }
          });
          DATA.SERVICES.forEach((s) => {
            if (!q || `${s.title} ${s.summary} ${s.agency}`.toLowerCase().includes(q)) {
              items.push({ kind: "Layanan", code: s.typeLabel, title: s.title, sub: s.agency, hash: `#layanan/${s.slug}` });
            }
          });
          state.discussions.filter((d) => !d.hiddenByModerator).forEach((d) => {
            if (!q || `${d.title} ${d.district} ${d.body}`.toLowerCase().includes(q)) {
              items.push({ kind: "Forum Warga", code: d.id, title: d.title, sub: `${d.district} · ${visibleCommentCount(d.comments)} tanggapan`, hash: `#musyawarah/${d.id}` });
            }
          });
          (state.communities || []).forEach((c) => {
            if (!q || `${c.name} ${c.district}`.toLowerCase().includes(q)) items.push({ kind: "Komunitas", code: c.id, title: c.name, sub: c.district, hash: "#komunitas" });
          });
          (state.campaigns || []).forEach((c) => {
            if (!q || `${c.title} ${c.district}`.toLowerCase().includes(q)) items.push({ kind: "Kampanye", code: c.id, title: c.title, sub: c.district, hash: "#komunitas/kampanye" });
          });
          const top = items.slice(0, 8);
          box.innerHTML =
            top.length === 0
              ? `<div style="padding:14px; font-size:var(--text-xs); color:var(--ink-500);">Tidak ditemukan hasil untuk "${esc(q)}". Coba kode CVR atau nama kecamatan.</div>`
              : top
                  .map(
                    (it) => `
                    <a href="${esc(it.hash)}" class="search-result-item" data-gs-link>
                      <div style="min-width:0;">
                        <div style="font-size:var(--text-sm); font-weight:700; color:var(--ink-900);">${esc(it.title)}</div>
                        <div style="font-size:var(--text-xs); color:var(--ink-500);">${esc(it.sub)}</div>
                      </div>
                      <span class="dossier-code">${esc(it.kind)}</span>
                    </a>
                  `
                  )
                  .join("");
          box.querySelectorAll("[data-gs-link]").forEach((a) => a.addEventListener("click", closeModal));
        }
        input.addEventListener("input", updateResults);
        updateResults();
      }
    );
  }
