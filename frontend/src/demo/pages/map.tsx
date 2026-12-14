import { useLayoutEffect, useRef, useState } from "react";
import { renderMarkup, parseMarkup } from "../renderMarkup";

export type Report = ReportRecord;
type Filter = keyof PortalUI["mapFilters"];

export function getFilteredReports(): Report[] {
  const { q, category, status, urgency, district, kelurahan } = ui.mapFilters;
  const query = q.trim().toLowerCase();
  return sortReportsByPriority(state.reports.filter((r) => {
    if (category !== "all" && r.category !== category) return false;
    if (status !== "all" && r.status !== status) return false;
    if (urgency !== "all" && (r.urgency || "normal") !== urgency) return false;
    if (district && district !== "all" && r.district !== district) return false;
    if (kelurahan && kelurahan !== "all" && (r.kelurahan || "") !== kelurahan) return false;
    if (query && !`${r.id} ${r.title} ${r.address} ${r.district} ${r.kelurahan || ""}`.toLowerCase().includes(query)) return false;
    return true;
  }));
}

export function updateFilter(name: Filter, value: string) {
  ui.mapFilters[name] = value;
  if (name === "district") ui.mapFilters.kelurahan = "all";
  renderRoute();
}

export function resetReportFilters() {
  ui.mapFilters = { q: "", category: "all", status: "all", urgency: "all", district: "all", kelurahan: "all" };
  renderRoute();
}

export function DistrictFilters({ prefix }: { prefix: "map" | "dir" }) {
  const { district, kelurahan } = ui.mapFilters;
  const kels = getKelurahanList(district);
  return <>
    <select className="select" id={`${prefix}-district`} aria-label="Filter kecamatan" defaultValue={district}
      onChange={e => updateFilter("district", e.currentTarget.value)}>
      <option value="all">Semua 16 Kecamatan</option>{" "}
      {DATA.DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
    </select>
    <select className="select" id={`${prefix}-kelurahan`} aria-label="Filter kelurahan" disabled={kels.length === 0}
      defaultValue={kelurahan} onChange={e => updateFilter("kelurahan", e.currentTarget.value)}>
      <option value="all">{kels.length === 0 ? "Pilih Kecamatan dulu" : `Semua Kelurahan (${kels.length})`}</option>{" "}
      {kels.map(k => <option key={k} value={k}>Kel. {k}</option>)}
    </select>
  </>;
}

export function CategoryOptions() {
  return <>
    <option value="all">Semua Kategori</option>{" "}
    {DATA.CATEGORIES.map((c: CategoryRecord) => <option key={c.id} value={c.id}>{c.label}</option>)}
  </>;
}

export function StatusOptions({ keys }: { keys: string[] }) {
  return <>{keys.map(k => <option key={k} value={k}>{DATA.STATUS_META[k].label}</option>)}</>;
}

function FilterStrip({ hasFilter }: { hasFilter: boolean }) {
  const filters = ui.mapFilters;
  return (
    <div className="filter-strip" role="search">
      <label htmlFor="map-search" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Cari laporan</label>
      <input type="search" className="input" id="map-search" placeholder="Cari jalan, kelurahan, kode CVR..." defaultValue={filters.q}
        onInput={e => updateFilter("q", e.currentTarget.value)} />
      <DistrictFilters prefix="map" />
      <select className="select" id="map-cat" aria-label="Filter kategori" defaultValue={filters.category}
        onChange={e => updateFilter("category", e.currentTarget.value)}>
        <CategoryOptions />
      </select>
      <select className="select" id="map-status" aria-label="Filter status" defaultValue={filters.status}
        onChange={e => updateFilter("status", e.currentTarget.value)}>
        <option value="all">Semua Status</option>{" "}
        <optgroup label="4 Status Utama">
          <StatusOptions keys={["diterima", "diverifikasi", "ditindaklanjuti", "tuntas"]} />
        </optgroup>{" "}
        <optgroup label="4 Status Pengecualian">
          <StatusOptions keys={["digabung", "dialihkan", "ditolak", "dibuka_kembali"]} />
        </optgroup>
      </select>
      <select className="select" id="map-urgency" aria-label="Filter urgensi" defaultValue={filters.urgency}
        onChange={e => updateFilter("urgency", e.currentTarget.value)}>
        <option value="all">Semua Urgensi</option>{" "}
        <option value="kritis">Urgensi Kritis</option>{" "}
        <option value="tinggi">Urgensi Tinggi</option>{" "}
        <option value="normal">Urgensi Normal</option>
      </select>
      {hasFilter && <button type="button" className="btn btn-outline btn-sm" id="map-reset-filter" onClick={resetReportFilters}>Reset Filter</button>}
    </div>
  );
}

function ReportRow({ report: r, selected, focusPin }: { report: Report; selected: boolean; focusPin: () => void }) {
  return (
    <div className={`ledger-row is-interactive ${selected ? "is-selected" : ""}`} data-report-id={r.id} tabIndex={0}
      role="button" aria-label={`Fokus peta ke ${r.id} ${r.title}`}
      onClick={e => { if (!(e.target as Element).closest("a")) focusPin(); }}
      onKeyDown={e => {
        if ((e.key === "Enter" || e.key === " ") && !(e.target as Element).closest("a")) {
          e.preventDefault();
          focusPin();
        }
      }}>
      <div className="ledger-main">
        <div className="ledger-top">
          <span className="dossier-code">{r.id}</span>{" "}
          {parseMarkup(renderStatusBadge(r.status))}{" "}
          {r.urgency === "kritis" && r.status !== "tuntas" && <span className="escalate-flag">Kritis</span>}{" "}
        </div>
        <h2 className="ledger-title" style={{ fontSize: "var(--text-sm)" }}>{r.title}</h2>{" "}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 }}>
          {parseMarkup(renderCategoryTag(r.category))}{" "}
          <a href={`#laporan/${r.id}`} className="prose-link" style={{ fontSize: "var(--text-xs)" }}>Buka Detail</a>
        </div>
      </div>
      {r.beforePhoto && <div className="thumb-sm"><img src={r.afterPhoto || r.beforePhoto} alt="" width="52" height="52" loading="lazy" /></div>}
    </div>
  );
}

// Leaflet expects popup HTML, unlike the React-controlled list beside the map.
function popupContent(r: Report): string {
  return `<div style="max-width:220px; font-family:var(--font-sans);">
    <div style="font-size:11px; font-weight:700; color:#4E6072; margin-bottom:3px;">${esc(r.id)} &middot; ${esc(getCategoryLabel(r.category))}${r.urgency === "kritis" && r.status !== "tuntas" ? " &middot; <span style='color:#A61E14;'>KRITIS</span>" : ""}</div>
    <div style="font-size:13px; font-weight:700; color:#0F1E2E; margin-bottom:5px; line-height:1.35;">${esc(r.title)}</div>
    <div style="font-size:12px; color:#4E6072; margin-bottom:8px;">${esc(r.address)}</div>
    <a href="#laporan/${esc(r.id)}" style="display:inline-block; padding:6px 10px; border-radius:6px; background:#12355B; color:#fff; font-size:12px; font-weight:600;">Buka Detail &amp; Bukti</a>
  </div>`;
}

export function ReportMap({ filtered }: { filtered: Report[] }) {
  const [expanded, setExpanded] = useState<boolean>(ui.sheetExpanded);
  const [selected, setSelected] = useState<string | null>(ui.selectedReportId);
  const focusMarker = useRef(new Map<string, () => void>());
  const { q, category, status, urgency, district } = ui.mapFilters;
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const hasFilter = !!q || category !== "all" || status !== "all" || urgency !== "all" || (!!district && district !== "all");

  function selectReport(id: string) {
    ui.selectedReportId = id;
    setSelected(id);
  }

  useLayoutEffect(() => {
    const scoped = district && district !== "all";
    const initialCenter = (scoped && DATA.DISTRICT_CENTERS[district]) || SEMARANG_CENTER;
    const map = createLeafletMap("main-map", initialCenter, scoped ? 13 : 12, ui.mapLayer);
    if (!map) return;
    mapRef.current = map;
    if (ui.mapShowHeat) addReportHeatmapLayer(map, filtered);
    const markers = focusMarker.current;
    filtered.forEach(r => {
      const marker = ui.mapShowPins
        ? window.L.marker([r.lat, r.lng], { icon: createPinIcon(r) }).addTo(map)
        : window.L.circleMarker([r.lat, r.lng], {
            radius: r.urgency === "kritis" ? 7 : 5,
            color: "#FFFFFF",
            weight: 1.5,
            fillColor: r.urgency === "kritis" ? "#B91C1C" : r.urgency === "tinggi" ? "#EA580C" : "#15803D",
            fillOpacity: 0.9,
          }).addTo(map);
      marker.bindPopup(popupContent(r), { maxWidth: 235, autoPanPaddingTopLeft: [16, 52], autoPanPaddingBottomRight: [52, 16] });
      marker.on("click", () => selectReport(r.id));
      markers.set(r.id, () => {
        map.setView([r.lat, r.lng], 15, { animate: true });
        marker.openPopup();
      });
    });
    // App routing releases the actual map instances through destroyMaps().
    return () => { markers.clear(); mapRef.current = null; };
  }, [filtered]);

  function toggleSheet() {
    if (window.innerWidth >= 1024) return;
    ui.sheetExpanded = !expanded;
    setExpanded(!expanded);
    setTimeout(() => mapRef.current?.invalidateSize(), 260);
  }

  const [layersOpen, setOpen] = useState<boolean>(ui.mapLayersOpen);
  function showLayers(open: boolean) {
    ui.mapLayersOpen = open;
    setOpen(open);
  }

  function toggleLayer(layer: "pins" | "heat") {
    if (layer === "pins" ? ui.mapShowPins && !ui.mapShowHeat : ui.mapShowHeat && !ui.mapShowPins) {
      showToast("Minimal satu lapisan laporan harus aktif pada peta.");
      return;
    }
    if (layer === "pins") ui.mapShowPins = !ui.mapShowPins;
    else ui.mapShowHeat = !ui.mapShowHeat;
    ui.mapDisplayMode = ui.mapShowHeat && !ui.mapShowPins ? "heatmap" : "pins";
    renderRoute();
  }

  function changeLayer(layer: "standard" | "satellite") {
    ui.mapLayer = layer;
    renderRoute();
  }

  return (
    <section className="map-workspace" aria-label="Peta Laporan Publik Kota Semarang" onClick={() => { if (layersOpen) showLayers(false); }}>
      <h1 style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>Peta Laporan Publik Kota Semarang</h1>
      <FilterStrip hasFilter={hasFilter} />
      <div className="map-legend" aria-label="Legenda peta laporan">
        <div className="map-legend-items">
          {ui.mapShowHeat && <>
            <span className="legend-item"><strong>Heatmap:</strong></span>
            <span className="legend-item">Normal</span>
            <span className="heat-legend-bar" aria-hidden="true" />
            <span className="legend-item legend-item-critical">Kritis / Padat</span>
            <span className="legend-item legend-item-note tabular">({filtered.filter(r => getReportHeatWeight(r) > 0).length} aktif)</span>
          </>}
          {ui.mapShowPins && <>
            {DATA.CATEGORIES.map((c: CategoryRecord) => (
              <span className="legend-item" key={c.id}><span className="legend-swatch" style={{ background: c.color }} />{c.label}</span>
            ))}
            <span className="legend-item legend-item-critical"><span className="legend-swatch-critical" aria-hidden="true" />Kritis (berkedip merah)</span>
          </>}
        </div>
        {ui.mapShowPins && <button type="button" className="pulse-pause-btn" data-toggle-pulse="" aria-pressed={ui.motionPaused} onClick={toggleMotionPause}>
          {ui.motionPaused ? "Aktifkan Kedipan" : "Jeda Kedipan"}
        </button>}
      </div>
      <div className="map-body">
        <div className="map-stage">
          <div className="map-layers-ctrl">
            <button type="button" className={`map-layers-fab ${layersOpen ? "is-open" : ""}`} id="btn-map-layers" aria-expanded={layersOpen}
              aria-controls="map-layers-popover" aria-label="Pilih jenis peta dan lapisan data" title="Jenis Peta &amp; Lapisan"
              onClick={e => { e.stopPropagation(); showLayers(!layersOpen); }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="12 2 2 7 12 12 22 7 12 2"/>
                <polyline points="2 12 12 17 22 12"/>
                <polyline points="2 17 12 22 22 17"/>
              </svg>
              {ui.mapShowHeat && <span className="map-layers-dot" aria-hidden="true" />}
            </button>
            <div className="map-layers-popover" id="map-layers-popover" role="dialog" aria-label="Pengaturan lapisan peta" hidden={!layersOpen} onClick={e => e.stopPropagation()}>
              <div className="map-pop-head">
                <strong>Jenis Peta &amp; Lapisan</strong>
                <button type="button" className="map-pop-close" id="btn-map-layers-close" aria-label="Tutup panel lapisan" onClick={() => showLayers(false)}>&times;</button>
              </div>
              <div className="map-pop-section">
                <span className="map-pop-label">Peta Dasar</span>
                <div className="map-opt-grid" role="radiogroup" aria-label="Pilih peta dasar">
                  <button type="button" className={`map-opt-card ${ui.mapLayer === "standard" ? "is-active" : ""}`} data-map-layer="standard" role="radio" aria-checked={ui.mapLayer === "standard"} onClick={() => changeLayer("standard")}>
                    <span className="map-opt-ico is-road" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
                    </span>
                    <span>Peta Jalan</span>
                  </button>
                  <button type="button" className={`map-opt-card ${ui.mapLayer === "satellite" ? "is-active" : ""}`} data-map-layer="satellite" role="radio" aria-checked={ui.mapLayer === "satellite"} onClick={() => changeLayer("satellite")}>
                    <span className="map-opt-ico is-sat" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M2 12h20"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/></svg>
                    </span>
                    <span>Citra Satelit</span>
                  </button>
                </div>
              </div>
              <div className="map-pop-section">
                <span className="map-pop-label">Lapisan Laporan (Bisa Pilih Lebih dari Satu)</span>
                <div className="map-check-list">
                  <button type="button" className={`map-check-row ${ui.mapShowPins ? "is-active" : ""}`} data-toggle-layer="pins" role="checkbox" aria-checked={ui.mapShowPins} onClick={() => toggleLayer("pins")}>
                    <span className="map-check-box" aria-hidden="true">{ui.mapShowPins ? "✓" : ""}</span>{" "}
                    <span className="map-check-copy">
                      <strong>Tanda Lokasi (Pin)</strong>{" "}
                      <small>Warna kategori &amp; kedipan merah Kritis</small>
                    </span>
                  </button>
                  <button type="button" className={`map-check-row ${ui.mapShowHeat ? "is-active" : ""}`} data-toggle-layer="heat" role="checkbox" aria-checked={ui.mapShowHeat} onClick={() => toggleLayer("heat")}>
                    <span className="map-check-box" aria-hidden="true">{ui.mapShowHeat ? "✓" : ""}</span>{" "}
                    <span className="map-check-copy">
                      <strong>Heatmap Urgensi</strong>{" "}
                      <small>Memanas sesuai jumlah &amp; tingkat urgensi</small>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div id="main-map" />
        </div>
        <aside className={`map-sheet ${expanded ? "is-expanded" : ""}`} id="map-sheet" aria-label="Daftar laporan pada peta">
          <button type="button" className="sheet-handle-btn" id="sheet-toggle" aria-expanded={expanded} onClick={toggleSheet}>
            <span className="sheet-pill" />
            <span className="sheet-summary">
              <span className="tabular">{filtered.length} titik laporan</span>{" "}
              <span style={{ color: "var(--navy-700)" }}>{expanded ? "Tutup Daftar" : "Buka Daftar"}</span>
            </span>
          </button>
          <div className="sheet-list" id="map-report-list">
            {filtered.length === 0 ? (
              <div style={{ padding: "24px 16px", textAlign: "center" }}>
                <h2 style={{ fontSize: "var(--text-base)", marginBottom: 6 }}>Tidak ada titik yang cocok</h2>
                <p className="field-hint" style={{ margin: "0 auto 12px" }}>Ubah kata kunci atau reset filter untuk menampilkan seluruh laporan Kota Semarang.</p>
                <button type="button" className="btn btn-outline btn-sm" id="empty-reset-btn" onClick={resetReportFilters}>Tampilkan Semua</button>
              </div>
            ) : filtered.map(r => (
              <ReportRow key={r.id} report={r} selected={selected === r.id} focusPin={() => {
                selectReport(r.id);
                focusMarker.current.get(r.id)?.();
              }} />
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

export function renderMapView(_main: HTMLElement) {
  renderMarkup(<ReportMap filtered={getFilteredReports()} />);
}
