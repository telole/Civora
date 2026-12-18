import { DISTRICTS, SEMARANG_WILAYAH } from './regions';
import { categoryColors, categoryLabels, CategoryTag, isActive, statusLabels, type Report } from './ReportVisuals';

type Facet = 'district' | 'category' | 'status';
const mapLink = (facet: Facet, value: string) => '#peta?' + facet + '=' + encodeURIComponent(value);

function DistrictTable({ reports }: { reports: Report[] }) {
  return <div className="table-region" tabIndex={0} role="region" aria-label="Sebaran laporan per kecamatan"
    style={{ marginBottom: 24 }}>
    <table className="civic-table is-stackable">
      <thead>
        <tr>
          <th>Kecamatan</th><th>Total Laporan</th><th>Masih Diproses</th><th>Urgensi Kritis Aktif</th><th>Tuntas</th>
        </tr>
      </thead>
      <tbody>
        {DISTRICTS.map(district => {
          const items = reports.filter(r => r.district === district);
          const active = items.filter(isActive);
          const complete = items.filter(r => r.status === 'tuntas').length;
          const critical = active.filter(r => r.urgency === 'kritis').length;
          return <tr key={district}>
            <td data-label="Kecamatan">
              <a href={mapLink('district', district)} className="prose-link" data-ana-dist={district}
                style={{ fontWeight: 700 }}>{district}</a>{' '}
              <span className="tag-subtle tabular">({SEMARANG_WILAYAH[district].length} kel.)</span>
            </td>
            <td data-label="Total" className="tabular">{items.length}</td>
            <td data-label="Diproses" className="tabular">{active.length}</td>
            <td data-label="Kritis" className="tabular">
              {critical > 0 ? <span className="escalate-flag">{critical} laporan</span> : '0'}
            </td>
            <td data-label="Tuntas" className="tabular">{complete}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

function Bars({ facet, items }: { facet: 'status' | 'category'; items: Report[] }) {
  const byStatus = facet === 'status';
  const counts = new Map<string, number>();
  for (const report of items) counts.set(report[facet], (counts.get(report[facet]) || 0) + 1);
  return <div className="panel-pad bar-list">
    {Object.entries(byStatus ? statusLabels : categoryLabels).map(([id, label], index) => {
      const count = counts.get(id) || 0;
      const pct = items.length ? Math.round(count * 100 / items.length) : 0;
      const color = !byStatus ? categoryColors[id] : id === 'tuntas' ? 'var(--teal-700)'
        : id === 'ditolak' ? 'var(--danger)' : 'var(--navy-700)';
      return <a key={id} className="bar-row" data-ana-status={byStatus ? id : undefined}
        data-ana-cat={byStatus ? undefined : id} href={mapLink(facet, id)}
        style={{ padding: '3px 0', textAlign: 'left', width: '100%' }}>
        <div className="bar-row-head">
          {byStatus ? <span>{label} <span className="tag-subtle">{index < 4 ? '(Utama)' : '(Pengecualian)'}</span></span>
            : <CategoryTag category={id}/>}
          <span className="tabular">{count}{byStatus && ' laporan'} ({pct}%)</span>
        </div>
        <div className="bar-track"><div className="bar-fill" style={{ width: pct + '%', background: color }} /></div>
      </a>;
    })}
  </div>;
}

export function ReportAnalytics({ reports }: { reports: Report[] }) {
  return <div className="container ri-analytics">
    <header className="page-head">
      <div>
        <h1>Sebaran Wilayah &amp; Beban Penanganan</h1>
        <p>Data dihitung dari {reports.length} laporan CIVORA di Kota Semarang, bukan statistik resmi Pemkot. Pilih kecamatan, status, atau kategori untuk memfilter peta.</p>
      </div>
      <a href="#peta" className="btn btn-outline btn-sm">Buka Peta</a>
    </header>
    <DistrictTable reports={reports}/>
    <div className="grid-12">
      <section className="panel col-7">
        <div className="panel-head"><h2 className="panel-title">Sebaran Tahap Penanganan Laporan</h2></div>
        <Bars items={reports} facet="status"/>
      </section>
      <section className="panel col-5">
        <div className="panel-head"><h2 className="panel-title">Jenis masalah apa yang paling banyak dilaporkan?</h2></div>
        <Bars items={reports} facet="category"/>
      </section>
    </div>
  </div>;
}
