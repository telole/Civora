import { createContext, useContext, useState } from "react";
import { parseMarkup, renderMarkup } from "../renderMarkup";

interface DashboardFilters {
  category: string;
  segment: "all" | "aktif" | "tuntas";
  district: string;
  kelurahan: string;
  q: string;
}

interface DashboardControls {
  dashUi: DashboardFilters;
  update: (change: Partial<DashboardFilters>) => void;
}

const initialFilters: DashboardFilters = {
  category: "all",
  segment: "all",
  district: "all",
  kelurahan: "all",
  q: "",
};

// Retain this session's filters across route changes, as in the public portal.
let savedFilters = initialFilters;
const DashboardContext = createContext<DashboardControls | null>(null);
function useDashboard() {
  const controls = useContext(DashboardContext);
  if (!controls) throw new Error("Dashboard controls require a dashboard");
  return controls;
}

function jumpTo(tab: string) {
  ui.akunTab = tab;
}

type UserProps = { u: PortalUser };

function statusLabel(status: string): string {
  const meta: Readonly<Record<string, { label: string }>> = DATA.STATUS_META;
  return meta[status]?.label || status;
}

function getDashCoverImg(r: ReportRecord) {
  if (r.afterPhoto) return r.afterPhoto;
  if (r.beforePhoto) return r.beforePhoto;
  const byId: Record<string, string> = {
    "CVR-001": "assets/img/impact-after.webp",
    "CVR-002": "assets/img/report-pju.webp",
    "CVR-003": "assets/img/prop-mobility.webp",
    "CVR-004": "assets/img/impact-before.webp",
    "CVR-005": "assets/img/prop-community.webp",
    "CVR-006": "assets/img/prop-green.webp",
    "CVR-007": "assets/img/prop-mobility.webp",
    "CVR-008": "assets/img/svc-admin.webp",
  };
  if (byId[r.id]) return byId[r.id];
  const byCat: Record<string, string> = {
    jalan: "assets/img/prop-mobility.webp",
    drainase: "assets/img/impact-before.webp",
    lampu: "assets/img/report-pju.webp",
    pju: "assets/img/report-pju.webp",
    lingkungan: "assets/img/prop-green.webp",
    fasum: "assets/img/prop-community.webp",
    fasilitas: "assets/img/prop-community.webp",
  };
  return byCat[r.category] || "assets/img/prop-community.webp";
}

interface HeaderProps {
  greetingSub: string;
  displayName: string;
  searchPlaceholder: string;
  quickBtnLabel: string;
}

function DashboardHeader({ greetingSub, displayName, searchPlaceholder, quickBtnLabel }: HeaderProps) {
  const { dashUi, update } = useDashboard();
  return (
    <div className="airy-top">
      <div className="airy-greet-only">
        <small>{greetingSub}</small>
        <h1>{displayName}</h1>
      </div>

      <div className="airy-search-row">
        <div className="airy-search-box">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="dash-live-search" className="airy-search-input" value={dashUi.q}
            onChange={({ currentTarget }) => {
              const q = currentTarget.value;
              update({ q });
              const pos = currentTarget.selectionStart || q.length;
              currentTarget.setSelectionRange(pos, pos);
            }} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
        </div>
        <a href="#peta" className="airy-filter-sq" aria-label={quickBtnLabel} title={quickBtnLabel}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
        </a>
      </div>
    </div>
  );
}

function CategoryCircles() {
  const { dashUi, update } = useDashboard();
  const items = [
    { id: "all", label: "Semua", icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>` },
    { id: "jalan", label: "Jalan", icon: getCategoryIcon("jalan", 18) },
    { id: "drainase", label: "Drainase", icon: getCategoryIcon("drainase", 18) },
    { id: "lampu", label: "Lampu", icon: getCategoryIcon("lampu", 18) },
    { id: "lingkungan", label: "Sampah", icon: getCategoryIcon("lingkungan", 18) },
    { id: "fasilitas", label: "Fasum", icon: getCategoryIcon("fasilitas", 18) }
  ];
  return (
    <div className="airy-cat-row" role="tablist" aria-label="Filter kategori laporan">
      {items.map((it) => (
        <button type="button" className={`airy-cat-item ${dashUi.category === it.id ? "is-active" : ""}`} key={it.id} data-dash-cat={it.id} onClick={() => update({ category: it.id })} role="tab" aria-selected={dashUi.category === it.id}>
          <span className="airy-cat-circle" aria-hidden="true">{parseMarkup(it.icon)}</span>
          <span className="airy-cat-lbl">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

function AreaFilters() {
  const { dashUi, update } = useDashboard();
  const kels = getKelurahanList(dashUi.district);
  return (
    <div className="dash-wilayah-bar" role="region" aria-label="Filter wilayah kecamatan dan kelurahan">
      <div className="dash-wilayah-field">
        <label htmlFor="dash-district-sel" className="sr-only">Filter Kecamatan</label>
        <select className="select" id="dash-district-sel" aria-label="Pilih kecamatan Kota Semarang"
          value={dashUi.district} onChange={(e) => update({ district: e.target.value, kelurahan: "all" })}>
          <option value="all">Semua 16 Kecamatan</option>
          {DATA.DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="dash-wilayah-field">
        <label htmlFor="dash-kelurahan-sel" className="sr-only">Filter Kelurahan</label>
        <select className="select" id="dash-kelurahan-sel" aria-label="Pilih kelurahan" disabled={!kels.length}
          value={dashUi.kelurahan} onChange={(e) => update({ kelurahan: e.target.value })}>
          <option value="all">{kels.length === 0 ? "Pilih Kecamatan dulu" : `Semua Kelurahan (${kels.length})`}</option>
          {kels.map((k) => <option key={k} value={k}>{`Kel. ${k}`}</option>)}
        </select>
      </div>
    </div>
  );
}

function getDashFilteredReports(sourceList: ReportRecord[], dashUi: DashboardFilters) {
  const q = (dashUi.q || "").trim().toLowerCase();
  return sourceList.filter((r) => {
    if (dashUi.category !== "all" && r.category !== dashUi.category) return false;
    if (dashUi.district !== "all" && r.district !== dashUi.district) return false;
    if (dashUi.kelurahan !== "all" && (r.kelurahan || "") !== dashUi.kelurahan) return false;
    if (dashUi.segment === "tuntas" && r.status !== "tuntas") return false;
    if (dashUi.segment === "aktif" && ["tuntas", "ditolak", "digabung"].includes(r.status)) return false;
    if (q && !`${r.id} ${r.title} ${r.district} ${r.kelurahan || ""} ${r.address}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function PhotoFeed({ heading }: { heading: string }) {
  const { dashUi, update } = useDashboard();
  const reports = getDashFilteredReports(state.reports, dashUi);
  const activeCatLabel = dashUi.category === "all" ? "" : ` · ${getCategoryLabel(dashUi.category)}`;
  const segments = [
    { id: "all", label: "Semua" },
    { id: "aktif", label: "Aktif" },
    { id: "tuntas", label: "Tuntas" },
  ] as const;

  return (
    <>
      <div className="airy-seg-bar">
        <div className="airy-seg-group" role="tablist" aria-label="Filter status">
          {segments.map(({ id, label }) => (
            <button type="button" key={id} className={`airy-seg-btn ${dashUi.segment === id ? "is-active" : ""}`}
              data-dash-seg={id} role="tab" aria-selected={dashUi.segment === id} onClick={() => update({ segment: id })}>
              {label}
            </button>
          ))}
        </div>
        <span className="tag-subtle tabular">{`${reports.length} hasil${activeCatLabel}`}</span>
      </div>
      <div className="airy-sec-head">
        <h2>{heading}</h2>
        <a href="#laporan" className="airy-see-all">{`Lihat Semua (${state.reports.length})`}</a>
      </div>
      {reports.length === 0 ? (
        <div className="empty-state">
          <h3>Belum ada laporan yang cocok</h3>
          <p>Ubah kategori atau kata kunci pencarian untuk melihat laporan lainnya.</p>
          <button type="button" className="btn btn-outline btn-sm" id="dash-reset-btn" onClick={() => update(initialFilters)}>
            Tampilkan Semua
          </button>
        </div>
      ) : (
        <div className="airy-card-grid">
          {sortReportsByPriority(reports).slice(0, 6).map((r) => (
            <a key={r.id} href={`#laporan/${r.id}`} className="airy-photo-card">
              <div className="airy-photo-wrap">
                <img src={getDashCoverImg(r)} alt={r.title} width="480" height="270" loading="lazy" />
                <span className="airy-photo-tag">{`${r.id} · ${statusLabel(r.status)}`}</span>
                <span className={`airy-photo-crit airy-photo-urg is-${r.urgency || "normal"}`}>
                  {r.urgency === "kritis" ? <>{parseMarkup(URG_WARN_SVG)}<span>Kritis</span></> : r.urgency === "tinggi" ? "Tinggi" : "Normal"}
                </span>
              </div>
              <div className="airy-photo-body">
                <h3>{r.title}</h3>
                <div className="airy-photo-meta">
                  <span>{r.district}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{getCategoryLabel(r.category)}</span>
                  <span aria-hidden="true">&middot;</span>
                  {parseMarkup(renderRelativeTime(r.updatedAt))}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </>
  );
}

function GuestDashboard() {
  const tuntasCount = state.reports.filter((r) => r.status === "tuntas").length;
  return (
    <div className="container airy-container">
      <DashboardHeader greetingSub="Mode Baca Publik · Kota Semarang" displayName="Pantauan Laporan Warga" searchPlaceholder="Cari Pandanaran atau CVR-001..." quickBtnLabel="Buka Peta & Heatmap" />
      <CategoryCircles />
      <AreaFilters />
      <PhotoFeed heading="Laporan Terbaru Kota" />
      <section className="airy-inline-cta" aria-label="Masuk untuk melapor">
        <div>
          <strong>Ingin mengirim laporan atau mengurus layanan harian?</strong>
          <span>{`${state.reports.length} laporan tercatat · ${tuntasCount} tuntas berbukti foto.`}</span>
        </div>
        <a href="#masuk" className="btn btn-primary btn-sm">Masuk dengan OTP</a>
      </section>
    </div>
  );
}

function CitizenDashboard({ u }: UserProps) {
  const dispName = state.accountPrefs?.displayName || u.name;
  const myReports = state.reports.filter((r) => r.reporterId === u.id);
  const canReport = canRoleByRbac("warga", "create_report");
  return (
    <div className="container airy-container">
      {parseMarkup(renderDraftRecoveryStrip())}
      <DashboardHeader greetingSub="Halo, selamat datang" displayName={dispName} searchPlaceholder="Cari drainase atau Pandanaran..." quickBtnLabel="Buka Peta & Heatmap" />
      <CategoryCircles />
      <AreaFilters />
      <PhotoFeed heading="Laporan Sekitar Semarang" />
      <section className="airy-inline-cta" aria-label="Pintasan aktivitas warga">
        <div>
          <strong>{`${myReports.length} laporan Anda · ${getFollowedReportIds(u.id).length} laporan lain dipantau`}</strong>
          <span>Kelola tiket layanan harian atau kirim laporan baru di wilayah Anda.</span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href="#tugas" className="btn btn-outline btn-sm" data-jump-tab="laporan" onClick={() => jumpTo("laporan")}>Laporan Saya</a>
          {canReport && <a href="#lapor" className="btn btn-action btn-sm">+ Buat Laporan</a>}
        </div>
      </section>
    </div>
  );
}

type SummaryEntry = { label: string; value: number; tab?: string; href?: string };
function StaffDashboard({ u }: UserProps) {
  const counts = getRoleQueueCounts();
  const dashboards: Record<string, { title: string; entries: SummaryEntry[]; primaryTab: string }> = {
    komunitas: { title: "Ringkasan komunitas", primaryTab: "verifikasi", entries: [
      { label: "Perlu Verifikasi", value: counts.komVerify, tab: "verifikasi" },
      { label: "Tugas Komunitas", value: counts.komTasks, tab: "tugas" },
      { label: "Komunitas Aktif", value: (state.communities || []).length, href: "#komunitas" },
      { label: "Semua Laporan", value: state.reports.length, href: "#laporan" },
    ] },
    petugas: { title: "Ringkasan dinas", primaryTab: "laporan", entries: [
      { label: "Tiket Dinas", value: counts.petQueue, tab: "laporan" },
      { label: "Layanan Masuk", value: counts.petSvc, tab: "layanan" },
      { label: "Laporan Kota", value: state.reports.length, href: "#laporan" },
      { label: "Wilayah dengan Laporan", value: new Set(state.reports.map(r => r.district)).size, href: "#analitik" },
    ] },
    admin: { title: "Ringkasan kendali admin", primaryTab: "eskalasi", entries: [
      { label: "Eskalasi", value: counts.admEsc, tab: "eskalasi" },
      { label: "Banding", value: counts.admAppeal, tab: "banding" },
      { label: "Digabung", value: counts.admMerged, tab: "duplikat" },
      { label: "Moderasi Forum", value: counts.admMod, tab: "musyawarah" },
    ] },
  };
  const { title, entries, primaryTab } = dashboards[u.role];
  return (
    <div className="container airy-container">
      <header className="airy-top">
        <div className="airy-greet-only"><small>{title}</small><h1>{u.role === "petugas" ? u.agency || u.name : u.name}</h1></div>
      </header>
      <div className="ops-stat-strip" role="region" aria-label={title}>
        {entries.map(({label, value, tab, href}) =>
          <a key={label} href={href || "#tugas"} className="ops-stat" data-jump-tab={tab}
            onClick={() => { if (tab) jumpTo(tab); }}>
            <span>{label}</span><strong className="tabular">{value}</strong>
          </a>
        )}
      </div>
      <section className="airy-inline-cta">
        <div><strong>Ruang Tugas</strong><span>Pilih angka di atas untuk membuka antrean terkait. Penanganan tugas dilakukan dari ruang kerja.</span></div>
        <a href="#tugas" className="btn btn-primary btn-sm" data-jump-tab={primaryTab} onClick={() => jumpTo(primaryTab)}>Buka Ruang Tugas</a>
      </section>
      <div className="section-head"><h2>Pantauan wilayah</h2></div>
      <div className="chip-group"><a href="#peta" className="btn btn-outline btn-sm">Peta Laporan</a>
        <a href="#analitik" className="btn btn-outline btn-sm">Data Wilayah</a>
        {u.role === "admin" && <a href="#tugas" data-jump-tab="audit" onClick={() => jumpTo("audit")} className="btn btn-outline btn-sm">Jejak Audit</a>}
      </div>
    </div>
  );
}

function Dashboard({ u }: UserProps) {
  const [dashUi, setFilters] = useState(savedFilters);
  function update(change: Partial<DashboardFilters>) {
    savedFilters = { ...dashUi, ...change };
    setFilters(savedFilters);
  }

  const Page = {
    komunitas: StaffDashboard,
    petugas: StaffDashboard,
    admin: StaffDashboard,
    warga: CitizenDashboard,
    guest: GuestDashboard,
  }[u.role] ?? GuestDashboard;

  return (
    <DashboardContext.Provider value={{ dashUi, update }}>
      <Page u={u} />
    </DashboardContext.Provider>
  );
}

export function renderDashboardView(_main: HTMLElement) {
  renderMarkup(<Dashboard u={getUser()} />);
}
