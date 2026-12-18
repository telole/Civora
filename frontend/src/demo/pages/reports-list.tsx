import { parseMarkup, renderMarkup } from "../renderMarkup";
import { CategoryOptions, DistrictFilters, getFilteredReports, resetReportFilters, StatusOptions, updateFilter, type Report } from "./map";

const categoryLabels: Record<string, string> = {
  jalan: "Jalan", drainase: "Drainase", lampu: "Lampu", pju: "Lampu", lingkungan: "Sampah", fasilitas: "Fasum", fasum: "Fasum",
};
const steps = ["Diterima", "Verifikasi", "Penanganan", "Tuntas"];

function formatSlashDate(raw: string) {
  const date = String(raw || "").split(" ")[0];
  const parts = date.split("-");
  return parts.length === 3 ? parts.reverse().join("/") : date;
}

function stageStep(status: string) {
  if (["diverifikasi", "dialihkan", "dibuka_kembali"].includes(status)) return 2;
  if (status === "ditindaklanjuti") return 3;
  if (status === "tuntas") return 4;
  return 1;
}

function UrgencyMeter({ urgency }: { urgency?: string }) {
  const level = urgency === "kritis" ? 3 : urgency === "tinggi" ? 2 : 1;
  const label = level === 3 ? "Kritis" : level === 2 ? "Tinggi" : "Normal";
  const modifier = level === 3 ? "is-kritis" : level === 2 ? "is-tinggi" : "";
  return (
    <span className={`urg-meter ${modifier}`} aria-label={`Urgensi ${label}`}>
      <span>{label}</span>
      <span className="urg-bars" aria-hidden="true">
        {[1, 2, 3].map(n => <i key={n} className={level >= n ? "is-on" : ""} />)}
      </span>
    </span>
  );
}

function ReportSteps({ status }: { status: string }) {
  const step = stageStep(status);
  const isException = ["ditolak", "digabung", "dialihkan", "dibuka_kembali"].includes(status);
  return (
    <div className="rep-step-bar" aria-label="Tahap laporan">
      {steps.map((label, index) => {
        const n = index + 1;
        const line = n <= step ? (status === "tuntas" ? "is-tuntas" : isException ? "is-warn" : "is-done") : "";
        return (
          <div className="rep-step-seg" key={label}>
            <span className={`rep-step-line ${line}`} />
            <span className={`rep-step-lbl ${n === step ? "is-now" : ""}`}>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

function StructuredCard({ report: r }: { report: Report }) {
  return (
    <article className="rep-sketch-card" role="listitem">
      <div className="rep-sketch-rail">
        <span className="rep-sketch-rail-icon" style={{ color: getCategoryColor(r.category) }} aria-hidden="true">
          {parseMarkup(getCategoryIcon(r.category, 18))}
        </span>
        <span className="rep-sketch-rail-lbl">{categoryLabels[r.category] || "Umum"}</span>
      </div>
      <div className="rep-sketch-body">
        <div className="rep-sketch-top">
          <div className="rep-sketch-top-left">
            <span className="dossier-code">{r.id}</span>
            {parseMarkup(renderStatusBadge(r.status))}
          </div>
          <UrgencyMeter urgency={r.urgency} />
        </div>
        <div>
          <h2 className="ledger-title" style={{ fontSize: "var(--text-md)" }}>{r.title}</h2>
          <div className="rep-sketch-meta">
            <span className="rep-sketch-addr">{r.address}</span>
            <span className="rep-sketch-date tabular">{formatSlashDate(r.updatedAt)}</span>
          </div>
        </div>
        <ReportSteps status={r.status} />
        <div className="rep-sketch-foot">
          <span className="tag-subtle">{r.assignedTo}</span>
          <a href={`#laporan/${r.id}`} className="btn btn-primary btn-sm">Detail &rarr;</a>
        </div>
      </div>
    </article>
  );
}

function GalleryCard({ report: r }: { report: Report }) {
  return (
    <article className="panel" style={{ display: "flex", flexDirection: "column" }}>
      {r.beforePhoto && (
        <div style={{ aspectRatio: "16/9", background: "var(--surface-panel)", borderBottom: "1px solid var(--border-hairline)", overflow: "hidden" }}>
          <img src={r.afterPhoto || r.beforePhoto} alt={r.title} width="480" height="270" loading="lazy"
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      )}
      <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
        <div className="ledger-top">
          <span className="dossier-code">{r.id}</span>
          {parseMarkup(renderStatusBadge(r.status))}
          {parseMarkup(renderUrgencyBadge(r.urgency))}
        </div>
        <h2 style={{ fontSize: "var(--text-base)", lineHeight: 1.35 }}>{r.title}</h2>
        <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-500)" }}>{r.address}</p>
        <div className="svc-foot" style={{ marginTop: "auto" }}>
          {parseMarkup(renderCategoryTag(r.category))}
          <a href={`#laporan/${r.id}`} className="btn btn-primary btn-sm">Buka Detail</a>
        </div>
      </div>
    </article>
  );
}

function DirectoryFilters({ count }: { count: number }) {
  const filters = ui.mapFilters;
  return (
    <div className="panel panel-pad dir-filter-panel">
      <label htmlFor="dir-search" className="sr-only">Cari laporan</label>
      <input type="search" className="input" id="dir-search" placeholder="Cari Pandanaran atau CVR-001..."
        defaultValue={filters.q} onInput={e => updateFilter("q", e.currentTarget.value)} />
      <DistrictFilters prefix="dir" />
      <select className="select" id="dir-cat" aria-label="Filter kategori"
        defaultValue={filters.category} onChange={e => updateFilter("category", e.currentTarget.value)}>
        <CategoryOptions />
      </select>
      <select className="select" id="dir-status" aria-label="Filter status"
        defaultValue={filters.status} onChange={e => updateFilter("status", e.currentTarget.value)}>
        <option value="all">Semua Status</option>{" "}
        <StatusOptions keys={Object.keys(DATA.STATUS_META)} />
      </select>
      <select className="select" id="dir-urg" aria-label="Filter urgensi"
        defaultValue={filters.urgency} onChange={e => updateFilter("urgency", e.currentTarget.value)}>
        <option value="all">Semua Urgensi</option>{" "}
        <option value="kritis">Kritis</option>{" "}
        <option value="tinggi">Tinggi</option>{" "}
        <option value="normal">Normal</option>
      </select>
      <span className="tag-subtle tabular dir-filter-count">Menampilkan {count} dari {state.reports.length} laporan</span>
    </div>
  );
}

export function ReportsDirectory() {
  const filtered = getFilteredReports();
  const mode = ui.directoryMode;
  function setMode(value: "table" | "gallery") {
    ui.directoryMode = value;
    renderRoute();
  }
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1>Daftar Laporan Warga</h1>
          <p>8 status penanganan terbuka Kota Semarang untuk pemantauan publik dan triage petugas.</p>
        </div>
        <div className="chip-group" role="group" aria-label="Tampilan daftar">
          <button type="button" className={`chip-btn ${mode === "table" ? "is-active" : ""}`} data-dir-mode="table" aria-pressed={mode === "table"} onClick={() => setMode("table")}>Kartu Terstruktur</button>
          <button type="button" className={`chip-btn ${mode === "gallery" ? "is-active" : ""}`} data-dir-mode="gallery" aria-pressed={mode === "gallery"} onClick={() => setMode("gallery")}>Galeri Foto</button>
        </div>
      </div>
      <DirectoryFilters count={filtered.length} />
      {filtered.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada laporan sesuai filter</h2>
          <p>Hapus filter aktif untuk melihat seluruh daftar laporan Kota Semarang.</p>
          <button type="button" className="btn btn-outline btn-sm" id="dir-reset" onClick={resetReportFilters}>Reset Filter</button>
        </div>
      ) : mode === "table" ? (
        <div className="rep-sketch-grid" role="list" aria-label="Daftar laporan warga">
          {filtered.map(r => <StructuredCard key={r.id} report={r} />)}
        </div>
      ) : (
        <div className="grid-cards">
          {filtered.map(r => <GalleryCard key={r.id} report={r} />)}
        </div>
      )}
    </div>
  );
}

export function renderReportsDirectoryView(_main: HTMLElement) {
  renderMarkup(<ReportsDirectory />);
}
