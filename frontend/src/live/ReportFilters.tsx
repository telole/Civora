import { DISTRICTS, SEMARANG_WILAYAH } from './regions';
import { categoryLabels, isActive, shortCode, statusLabels, type Report } from './ReportVisuals';

export const emptyFilters = { q: '', district: '', kelurahan: '', category: '', status: '', urgency: '' };
export type Filters = typeof emptyFilters;
export type FilterControl = {
  filters: Filters;
  change: (key: keyof Filters, value: string) => void;
  reset: () => void;
};

const urgencyLabels = { kritis: 'Kritis', tinggi: 'Tinggi', normal: 'Normal' };

export function initialFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  const district = DISTRICTS.find(d => d === params.get('district')) || '';
  const allowed = (key: keyof Filters, values: string[]) => values.find(v => v === params.get(key)) || '';
  return {
    q: params.get('q') || '', district, kelurahan: allowed('kelurahan', SEMARANG_WILAYAH[district] || []),
    category: allowed('category', Object.keys(categoryLabels)),
    status: allowed('status', Object.keys(statusLabels)), urgency: allowed('urgency', Object.keys(urgencyLabels)),
  };
}

export function withFilters(route: string, filters: Filters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return '#' + route + (params.size ? '?' + params.toString() : '');
}

export function filterReports(items: Report[], filters: Filters) {
  const { district, kelurahan, category, status, urgency } = filters;
  const query = filters.q.trim().toLocaleLowerCase('id-ID');
  const score = (r: Report) => !isActive(r) ? 0 : r.urgency === 'kritis' ? 3 : r.urgency === 'tinggi' ? 2 : 1;
  return items.filter(r => {
    if (district && district !== r.district || kelurahan && kelurahan !== r.kelurahan) return false;
    if (category && category !== r.category || status && status !== r.status || urgency && urgency !== r.urgency) return false;
    return !query || [r.title, r.id, shortCode(r.id), r.kelurahan, r.district, categoryLabels[r.category]]
      .join(' ').toLocaleLowerCase('id-ID').includes(query);
  // Stable priority sort preserves the server's most-recent-update ordering within each class.
  }).sort((a, b) => score(b) - score(a));
}

export function ReportFilters({ prefix, filters, change, reset, count, total }: FilterControl & {
  prefix: 'map' | 'dir'; count: number; total: number;
}) {
  const map = prefix === 'map';
  const active = Object.values(filters).some(Boolean);
  const villages: string[] = SEMARANG_WILAYAH[filters.district] || [];
  const options = Object.entries(statusLabels).map(([key, text]) => <option key={key} value={key}>{text}</option>);
  return <div className={map ? 'filter-strip' : 'panel panel-pad dir-filter-panel'} role="search" aria-label="Filter laporan">
    <label htmlFor={prefix + '-search'} className="sr-only">Cari laporan</label>
    <input type="search" className="input" id={prefix + '-search'}
      placeholder={map ? 'Cari jalan, kelurahan, kode CVR...' : 'Cari jalan, kelurahan, CVR...'}
      value={filters.q} onChange={e => change('q', e.currentTarget.value)} />
    <select className="select" id={prefix + '-district'} aria-label="Filter kecamatan"
      value={filters.district} onChange={e => change('district', e.currentTarget.value)}>
      <option value="">Semua {DISTRICTS.length} Kecamatan</option>
      {DISTRICTS.map(d => <option key={d}>{d}</option>)}
    </select>
    <select className="select" id={prefix + '-kelurahan'} aria-label="Filter kelurahan" disabled={!villages.length}
      value={filters.kelurahan} onChange={e => change('kelurahan', e.currentTarget.value)}>
      <option value="">{villages.length ? 'Semua Kelurahan (' + villages.length + ')' : 'Pilih Kecamatan dulu'}</option>
      {villages.map(k => <option key={k} value={k}>Kel. {k}</option>)}
    </select>
    <select className="select" id={prefix + '-cat'} aria-label="Filter kategori" value={filters.category}
      onChange={e => change('category', e.currentTarget.value)}>
      <option value="">Semua Kategori</option>
      {Object.entries(categoryLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
    <select className="select" id={prefix + '-status'} aria-label="Filter status" value={filters.status}
      onChange={e => change('status', e.currentTarget.value)}>
      <option value="">Semua Status</option>
      {map ? <>
        <optgroup label="4 Status Utama">{options.slice(0, 4)}</optgroup>
        <optgroup label="3 Status Pengecualian">{options.slice(4)}</optgroup>
      </> : options}
    </select>
    <select className="select" id={map ? 'map-urgency' : 'dir-urg'} aria-label="Filter urgensi" value={filters.urgency}
      onChange={e => change('urgency', e.currentTarget.value)}>
      <option value="">Semua Urgensi</option>
      {Object.entries(urgencyLabels).map(([id, label]) =>
        <option key={id} value={id}>{map && 'Urgensi '}{label}</option>)}
    </select>
    {map ? active && <button type="button" className="btn btn-outline btn-sm" id="map-reset-filter" onClick={reset}>
      Reset Filter
    </button> : <div className="tag-subtle tabular dir-filter-count">
      <span role="status">Menampilkan {count} dari {total} laporan</span>
      {active && count > 0 && <button type="button" className="prose-link ri-reset" onClick={reset}>Reset Filter</button>}
    </div>}
  </div>;
}
