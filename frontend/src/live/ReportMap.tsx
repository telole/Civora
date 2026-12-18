import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { DISTRICT_CENTERS } from './regions';
import { ReportFilters, withFilters, type FilterControl } from './ReportFilters';
import {
  categoryLabels, categoryColors, categoryPaths, CategoryIcon, CategoryTag, isActive,
  ReportCode, StatusBadge, type Report,
} from './ReportVisuals';

type MapProps = FilterControl & { reports: Report[]; total: number };
type Layers = { pins: boolean; heat: boolean; satellite: boolean };

const center = (district: string) => DISTRICT_CENTERS[district] as L.LatLngTuple | undefined;
const critical = (r: Report) => r.urgency === 'kritis' && isActive(r);

function pinIcon(group: Report[]) {
  const category = group[0].category;
  const same = group.every(r => r.category === category);
  const inactive = group.every(r => r.status === 'ditolak' || r.status === 'digabung');
  const urgent = group.some(critical);
  const closed = group.every(r => r.status === 'tuntas');
  const color = inactive ? 'civ-pin-muted' : same ? 'civ-pin-' + category : 'ri-mixed-pin';
  const wrap = L.DomUtil.create('div', 'civ-pin-wrap');
  if (urgent) L.DomUtil.create('span', 'civ-pin-pulse', wrap);
  const pin = L.DomUtil.create('div', 'civ-pin ' + color + (urgent ? ' civ-pin-critical' : ''), wrap);
  const inner = L.DomUtil.create('span', 'civ-pin-inner', pin);
  if (group.length > 1) {
    inner.textContent = String(group.length);
  } else {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', categoryPaths[category]);
    svg.append(path);
    inner.append(svg);
  }
  if (closed || urgent) {
    const symbol = L.DomUtil.create('span', closed ? 'civ-pin-done-mark' : 'civ-pin-crit-mark', wrap);
    symbol.textContent = closed ? '✓' : '!';
  }
  return L.divIcon({
    className: 'rp-marker', html: wrap, iconSize: [32, 32], iconAnchor: [16, 30], popupAnchor: [0, -30],
  });
}

// One symbol per district, not a point at the address. Density is a display
// weight for active issues only, not a government metric or a service deadline.
function addHeat(layers: L.LayerGroup, point: L.LatLngTuple, group: Report[]) {
  const score = group.reduce((value, r) => !isActive(r) ? value
    : value + (r.urgency === 'kritis' ? 1 : r.urgency === 'tinggi' ? 0.62 : 0.34), 0);
  if (!score) return;
  const size = Math.min(150, 72 + Math.round(24 * Math.sqrt(score)));
  const intensity = score >= 1 ? 'ri-high' : score >= 0.6 ? 'ri-medium' : 'ri-low';
  const icon = L.divIcon({className: 'ri-intensity ' + intensity, iconSize: [size, size]});
  L.marker(point, { icon, interactive: false, keyboard: false, zIndexOffset: -1000 }).addTo(layers);
}

function DistrictLayer({ reports, district, onPin, layers, focus }: {
  reports: Report[]; district: string; onPin: (district: string) => void;
  layers: Layers; focus: { current: (r: Report) => void };
}) {
  const frame = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const [missing, setMissing] = useState(false);
  const { pins, heat, satellite } = layers;
  const previousArea = useRef<string>(undefined);

  useLayoutEffect(() => {
    document.body.classList.add('is-map');
    const m = L.map(frame.current, { scrollWheelZoom: false }).setView([-7.016, 110.401], 12);
    map.current = m;
    const observer = new ResizeObserver(() => m.invalidateSize({animate: false}));
    observer.observe(frame.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
      document.body.classList.remove('is-map');
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const url = satellite
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution = satellite ? '&copy; Esri'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
    setMissing(false);
    const onError = () => setMissing(true);
    const tiles = L.tileLayer(url, { attribution, maxZoom: 18 }).on('tileerror', onError).addTo(m);
    return () => { tiles.off('tileerror', onError); tiles.remove(); };
  }, [satellite]);

  useEffect(() => {
    const m = map.current;
    const groupLayer = L.layerGroup().addTo(m);
    const groups = new Map<string, Report[]>();
    for (const r of reports) {
      if (!center(r.district)) continue;
      if (!groups.has(r.district)) groups.set(r.district, []);
      groups.get(r.district).push(r);
    }
    const points = Array.from(groups.keys(), center);
    const areaKey = district || Array.from(groups.keys()).sort().join('|');
    if (areaKey !== previousArea.current) {
      previousArea.current = areaKey;
      const target = center(district);
      if (target) m.setView(target, 13, { animate: false });
      else if (points.length) m.fitBounds(points, {maxZoom: 12, padding: [32, 48], animate: false});
      else m.setView([-7.016, 110.401], 12, {animate: false});
    }
    groups.forEach((group, area) => {
      const point = center(area);
      const name = area + ': ' + group.length + ' laporan. Pusat kecamatan, bukan alamat laporan.';
      if (heat) addHeat(groupLayer, point, group);
      if (pins) {
        const marker = L.marker(point, { icon: pinIcon(group), title: name, alt: name }).addTo(groupLayer);
        marker.getElement()?.setAttribute('aria-label', name);
        marker.on('click', () => onPin(area));
      }
    });
    focus.current = (r: Report) => {
      const point = center(r.district);
      if (!point) return;
      m.setView(point, 13, {animate: false});
      const popup = L.DomUtil.create('div', 'map-popup-card');
      L.DomUtil.create('p', 'map-popup-meta', popup).textContent = r.district + ' · Pusat kecamatan';
      L.DomUtil.create('p', 'map-popup-title', popup).textContent = r.title;
      const link = L.DomUtil.create('a', 'prose-link', popup) as HTMLAnchorElement;
      link.href = '#laporan/' + encodeURIComponent(r.id);
      link.textContent = 'Buka Detail';
      L.popup({offset: [0, -25], maxWidth: 220}).setLatLng(point).setContent(popup).openOn(m);
    };
    return () => { m.closePopup(); groupLayer.remove(); };
  }, [reports, district, onPin, focus, pins, heat]);

  return <>
    <div id="main-map" ref={frame} className="rp-map-frame" aria-label="Peta pusat kecamatan, bukan alamat laporan" />
    {missing && <span className="ri-map-alert" role="status">Sebagian peta dasar tidak tersedia. Daftar laporan tetap bisa dibuka.</span>}
  </>;
}

function LayerPicker({ layers, setLayers }: { layers: Layers; setLayers: (next: Layers) => void }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return <div className="map-layers-ctrl" ref={panel}>
    <button type="button" className={'map-layers-fab' + (open ? ' is-open' : '')} id="btn-map-layers" aria-expanded={open}
      aria-controls="map-layers-popover" aria-label="Pilih jenis peta dan lapisan data" title="Jenis Peta &amp; Lapisan"
      ref={trigger} onClick={() => setOpen(!open)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>
      </svg>
      {layers.heat && <span className="map-layers-dot" aria-hidden="true" />}
    </button>
    <div className="map-layers-popover" id="map-layers-popover" role="dialog" aria-label="Pengaturan lapisan peta" hidden={!open}>
      <div className="map-pop-head">
        <strong>Jenis Peta &amp; Lapisan</strong>
        <button type="button" className="map-pop-close" id="btn-map-layers-close" aria-label="Tutup panel lapisan"
          onClick={() => { setOpen(false); trigger.current?.focus(); }}>&times;</button>
      </div>
      <div className="map-pop-section">
        <span className="map-pop-label">Peta Dasar</span>
        <div className="map-opt-grid" role="group" aria-label="Pilih peta dasar">
          {[false, true].map(satellite => <button key={String(satellite)} type="button"
            className={'map-opt-card' + (layers.satellite === satellite ? ' is-active' : '')}
            data-map-layer={satellite ? 'satellite' : 'standard'} aria-pressed={layers.satellite === satellite}
            onClick={() => setLayers({ ...layers, satellite })}>
            <span className={'map-opt-ico ' + (satellite ? 'is-sat' : 'is-road')} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {satellite ? <><circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></>
                  : <path d="M3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21ZM9 3v15M15 6v15"/>}
              </svg>
            </span>
            <span>{satellite ? 'Citra Satelit' : 'Peta Jalan'}</span>
          </button>)}
        </div>
      </div>
      <div className="map-pop-section">
        <span className="map-pop-label">Lapisan Laporan (pilih minimal satu)</span>
        <div className="map-check-list">
          {(['pins', 'heat'] as const).map(key => <button key={key} type="button"
            className={'map-check-row' + (layers[key] ? ' is-active' : '')} data-toggle-layer={key}
            role="checkbox" aria-checked={layers[key]} disabled={layers[key] && !(layers.heat && layers.pins)}
            onClick={() => setLayers({ ...layers, [key]: !layers[key] })}>
            <span className="map-check-box" aria-hidden="true">{layers[key] ? '✓' : ''}</span>
            <span className="map-check-copy">
              <strong>{key === 'pins' ? 'Tanda Lokasi (Pin)' : 'Heatmap Urgensi'}</strong>
              <small>{key === 'pins' ? 'Pusat kecamatan, bukan alamat pribadi.' : 'Jumlah dan urgensi laporan aktif per kecamatan.'}</small>
            </span>
          </button>)}
        </div>
      </div>
    </div>
  </div>;
}

function MapRow({ report: r, selected, focus }: { report: Report; selected: boolean; focus: () => void }) {
  return <article className={'ledger-row is-interactive' + (selected ? ' is-selected' : '')}>
    <div className="ledger-main">
      <div className="ledger-top">
        <ReportCode id={r.id}/><StatusBadge status={r.status}/>
        {critical(r) && <span className="escalate-flag">Kritis</span>}
      </div>
      <h2 className="ledger-title" style={{ fontSize: 'var(--text-sm)' }}>
        <button type="button" className="ri-focus" aria-label={'Fokus peta ke ' + r.district + ': ' + r.title}
          onClick={focus}>{r.title}</button>
      </h2>
      <div className="ri-map-row-links">
        <CategoryTag category={r.category}/>
        <a href={'#laporan/' + r.id} className="prose-link" data-report-id={r.id} aria-label={'Buka Detail: ' + r.title}>Buka Detail</a>
      </div>
    </div>
    <div className="thumb-sm ri-map-thumb">
      {r.status === 'tuntas' && r.afterPhoto ? <img src={r.afterPhoto} alt="Bukti tuntas" width="52" height="52" loading="lazy"/>
        : <span title="Belum ada foto publik" style={{ color: categoryColors[r.category] }}>
          <CategoryIcon category={r.category} size={22}/><span className="sr-only">Belum ada foto publik</span>
        </span>}
    </div>
  </article>;
}

export function ReportMap({ reports, filters, change, reset, total }: MapProps) {
  const [layers, setLayers] = useState<Layers>({ pins: true, heat: false, satellite: false });
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState('');
  const focus = useRef<(r: Report) => void>(() => {});
  const list = useRef<HTMLDivElement>(null);
  const onPin = useCallback((area: string) => {
    setSelected('');
    change('district', area);
    list.current?.scrollTo(0, 0);
  }, [change]);
  const listLink = withFilters('laporan', filters);
  const summary = reports.length + ' laporan · pusat kecamatan';

  return <section className={'map-workspace ri-map' + (paused ? ' ri-paused' : '')} aria-label="Peta Laporan Publik Kota Semarang">
    <h1 className="sr-only">Peta Laporan Publik Kota Semarang</h1>
    <ReportFilters prefix="map" filters={filters} change={change} reset={reset} total={total} count={reports.length}/>
    <div className="map-legend" aria-label="Legenda peta laporan">
      <div className="map-legend-items">
        {layers.heat && <>
          <span className="legend-item"><strong>Heatmap:</strong></span>
          <span className="legend-item">Normal</span>
          <span className="heat-legend-bar" aria-hidden="true" />
          <span className="legend-item legend-item-critical">Kritis / Padat</span>
          <span className="legend-item legend-item-note tabular">({reports.filter(isActive).length} aktif)</span>
        </>}
        {layers.pins && <>
          {Object.entries(categoryLabels).map(([key, label]) =>
            <span className="legend-item" key={key}><span className="legend-swatch" style={{ background: categoryColors[key] }} />{label}</span>)}
          <span className="legend-item legend-item-critical"><span className="legend-swatch-critical" aria-hidden="true" />Kritis (berkedip merah)</span>
        </>}
      </div>
      {layers.pins && <button type="button" className="pulse-pause-btn" data-toggle-pulse="" aria-pressed={paused}
        onClick={() => setPaused(!paused)}>{paused ? 'Aktifkan Kedipan' : 'Jeda Kedipan'}</button>}
    </div>
    <div className="map-body">
      <div className="map-stage">
        <LayerPicker layers={layers} setLayers={setLayers}/>
        <DistrictLayer reports={reports} district={filters.district} layers={layers} focus={focus}
          onPin={onPin} />
      </div>
      <aside className={'map-sheet' + (expanded ? ' is-expanded' : '')} id="map-sheet" aria-label="Daftar laporan pada peta">
        <button type="button" className="sheet-handle-btn ri-mobile" id="sheet-toggle" aria-expanded={expanded}
          aria-controls="map-report-list" onClick={() => setExpanded(!expanded)}>
          <span className="sheet-pill" />
          <span className="sheet-summary"><span className="tabular">{summary}</span>
            <span style={{ color: 'var(--navy-700)' }}>{expanded ? 'Tutup Daftar' : 'Buka Daftar'}</span>
          </span>
        </button>
        <a href={listLink} className="sheet-handle-btn ri-desktop">
          <span className="sheet-summary"><span className="tabular">{summary}</span>
            <span style={{ color: 'var(--navy-700)' }}>Buka Daftar</span>
          </span>
        </a>
        <div className="sheet-list" id="map-report-list" ref={list}>
          {!reports.length ? <div className="ri-empty">
            <h2>{total ? 'Tidak ada titik yang cocok' : 'Belum ada laporan'}</h2>
            {!!total && <>
              <p className="field-hint">Ubah kata kunci atau reset filter untuk menampilkan seluruh laporan Kota Semarang.</p>
              <button type="button" className="btn btn-outline btn-sm" id="empty-reset-btn" onClick={reset}>Tampilkan Semua</button>
            </>}
          </div> : reports.map(r => <MapRow key={r.id} report={r} selected={selected === r.id} focus={() => {
            setSelected(r.id);
            setExpanded(false);
            focus.current(r);
          }}/>)}
          {!!reports.length && <a href={listLink} className="ri-mobile btn btn-outline">Buka Daftar Laporan</a>}
        </div>
      </aside>
    </div>
  </section>;
}
