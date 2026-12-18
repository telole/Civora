import { useState } from 'react';
import { shortDate, type LiveUser } from './api';
import { taskServices } from './navigation';
import { DISTRICTS, SEMARANG_WILAYAH } from './regions';
import { agency, CategoryIcon, categoryLabels, isActive, shortCode, statusLabels, UrgencyMeter, type Report } from './ReportVisuals';
import { useReportDraft } from './ReportWizard';
import { TicketList } from './Services';
import { relativeTime, reportUrl, taskUrl, type RoleQueues } from './WorkspaceData';

const categories = {
  all: 'Semua', jalan: 'Jalan', drainase: 'Drainase', lampu: 'Lampu', lingkungan: 'Sampah', fasilitas: 'Fasum',
};
const covers = {
  jalan: 'prop-mobility', drainase: 'impact-before', lampu: 'report-pju',
  lingkungan: 'prop-green', fasilitas: 'prop-community',
};
const greetings = {
  warga: ['Halo, selamat datang', 'Cari laporan, jalan, atau kelurahan...', 'Buka Peta Laporan'],
  komunitas: ['Komunitas Lapangan', 'Cari laporan wilayah atau kelurahan...', 'Buka Peta Wilayah'],
  petugas: ['Meja Operasional Dinas', 'Cari kode CVR, jalan, atau tiket dinas...', 'Buka Peta Titik Dinas'],
  admin: ['Pusat Kendali Administrator', 'Cari kode CVR, eskalasi, atau dinas...', 'Buka Peta Kota'],
};
const emptyFilters = { category: 'all', district: 'all', kelurahan: 'all', segment: 'all', q: '' };
type Filters = typeof emptyFilters;
type FilterProps = { filters: Filters; update: (changes: Partial<Filters>) => void };
type Props = { user: LiveUser; q: RoleQueues };

function DashboardHeader({ user, q, filters, update }: Props & FilterProps) {
  const [greeting, search, quick] = greetings[user.role];
  const placeholder = user.role === 'petugas' && taskServices(user) ? 'Cari kode tiket atau layanan...' : search;
  return <div className="airy-top">
    <div className="airy-greet-only">
      <small>{greeting}</small>
      <h1>{q.agency || user.displayName}</h1>
    </div>
    <div className="airy-search-row">
      <div className="airy-search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="search" id="dash-live-search" className="airy-search-input" value={filters.q}
          onChange={e => update({ q: e.target.value })} placeholder={placeholder} aria-label={placeholder} />
      </div>
      <a href="#peta" className="airy-filter-sq" aria-label={quick} title={quick}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
      </a>
    </div>
  </div>;
}

function CategoryCircles({ filters, update }: FilterProps) {
  return <div className="airy-cat-row" role="group" aria-label="Filter kategori laporan">
    {Object.entries(categories).map(([id, label]) => <button type="button" key={id} data-dash-cat={id}
      className={'airy-cat-item' + (filters.category === id ? ' is-active' : '')}
      onClick={() => update({ category: id })} aria-pressed={filters.category === id}>
      <span className="airy-cat-circle" aria-hidden="true">
        {id === 'all' ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
          : <CategoryIcon category={id} size={18}/>}
      </span>
      <span className="airy-cat-lbl">{label}</span>
    </button>)}
  </div>;
}

function AreaFilters({ filters, update }: FilterProps) {
  const kels: string[] = SEMARANG_WILAYAH[filters.district] || [];
  return <div className="dash-wilayah-bar" role="region" aria-label="Filter wilayah kecamatan dan kelurahan">
    <div className="dash-wilayah-field">
      <select className="select" id="dash-district-sel" aria-label="Pilih kecamatan Kota Semarang"
        value={filters.district} onChange={e => update({ district: e.target.value, kelurahan: 'all' })}>
        <option value="all">Semua {DISTRICTS.length} Kecamatan</option>
        {DISTRICTS.map(d => <option key={d}>{d}</option>)}
      </select>
    </div>
    <div className="dash-wilayah-field">
      <select className="select" id="dash-kelurahan-sel" aria-label="Pilih kelurahan" disabled={!kels.length}
        value={filters.kelurahan} onChange={e => update({ kelurahan: e.target.value })}>
        <option value="all">{!kels.length ? 'Pilih Kecamatan dulu' : 'Semua Kelurahan (' + kels.length + ')'}</option>
        {kels.map(k => <option key={k} value={k}>Kel. {k}</option>)}
      </select>
    </div>
  </div>;
}

const priority = (r: Report) => !isActive(r) ? 0 : r.urgency === 'kritis' ? 3 : r.urgency === 'tinggi' ? 2 : 1;
const queueOrder = (a: Report, b: Report) => priority(b) - priority(a) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
const nextStep = (r: Report) => r.escalation ? 'Eskalasi' : r.appeal === 'pending' ? 'Banding'
  : r.mergedInto ? 'Digabung ke ' + shortCode(r.mergedInto) : 'Verifikasi';
function matches(r: Report, f: Filters, q: RoleQueues) {
  const search = f.q.trim().toLowerCase();
  return (f.district === 'all' || r.district === f.district) && (f.kelurahan === 'all' || r.kelurahan === f.kelurahan)
    && (f.category === 'all' || r.category === f.category)
    && (!search || [r.id, shortCode(r.id), r.title, r.kelurahan, r.district, categoryLabels[r.category], r.agencyId,
      agency(q.all.units || q.assigned.units || [], r.agencyId), statusLabels[r.status], r.escalation ? 'eskalasi' : '',
      r.appeal === 'pending' ? 'banding' : ''].join(' ').toLowerCase().includes(search));
}

function PhotoCard({ report: r }: { report: Report }) {
  const [failed, setFailed] = useState('');
  // Only the projected closure photo is safe for this feed. An illustration
  // is visibly labelled so it can never be taken as the citizen's evidence.
  const proof = r.status === 'tuntas' && r.afterPhoto && r.afterPhoto !== failed ? r.afterPhoto : '';
  const cover = 'assets/img/' + (covers[r.category] || covers.fasilitas) + '.webp';
  return <a href={reportUrl(r)} className="airy-photo-card" data-report-id={r.id}>
    <div className="airy-photo-wrap">
      <img src={proof || cover} alt={proof ? 'Bukti Tuntas' : ''} width="480" height="270" loading="lazy"
        onError={proof ? () => setFailed(proof) : undefined}/>
      {!proof && <span className="ws-illustration">Ilustrasi</span>}
      <span className="airy-photo-tag" title={r.id}>{shortCode(r.id)} · {statusLabels[r.status]}</span>
      <span className={'airy-photo-crit airy-photo-urg is-' + r.urgency}>
        {r.urgency === 'kritis' ? <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span>Kritis</span></> : r.urgency === 'tinggi' ? 'Tinggi' : 'Normal'}
      </span>
    </div>
    <div className="airy-photo-body">
      <h3>{r.title}</h3>
      <div className="airy-photo-meta"><span>{r.district}</span><span aria-hidden="true">·</span>
        <span>{categoryLabels[r.category]}</span><span aria-hidden="true">·</span>
        <time dateTime={r.updatedAt} title={shortDate(r.updatedAt)}>{relativeTime(r.updatedAt)}</time>
      </div>
    </div>
  </a>;
}

function CitizenDashboard({ q, filters, update }: { q: RoleQueues } & FilterProps) {
  const reports = q.all.items;
  const filtered = reports?.filter(r => matches(r, filters, q) && (filters.segment === 'all'
    || (filters.segment === 'aktif' ? isActive(r) : r.status === 'tuntas'))).sort(queueOrder);
  return <>
    <CategoryCircles filters={filters} update={update}/>
    <AreaFilters filters={filters} update={update}/>
    <div className="airy-seg-bar">
      <div className="airy-seg-group" role="group" aria-label="Filter status">
        {[['all', 'Semua'], ['aktif', 'Aktif'], ['tuntas', 'Tuntas']].map(([id, label]) =>
          <button type="button" key={id} className={'airy-seg-btn' + (filters.segment === id ? ' is-active' : '')}
            data-dash-seg={id} aria-pressed={filters.segment === id} onClick={() => update({ segment: id })}>{label}</button>)}
      </div>
      <span className="tag-subtle tabular live-summary">{filtered?.length ?? (q.all.error ? '–' : '…')} hasil{filters.category !== 'all' && ' · ' + categoryLabels[filters.category]}</span>
    </div>
    <div className="airy-sec-head"><h2>Laporan Sekitar Semarang</h2>
      <a href="#laporan" className="airy-see-all">Lihat Semua{reports && ' (' + reports.length + ')'}</a>
    </div>
    {!reports ? !q.all.error && <p role="status">Memuat laporan…</p> : filtered.length ?
      <div className="airy-card-grid">{filtered.slice(0, 6).map(r => <PhotoCard report={r} key={r.id}/>)}</div> :
      <div className="empty-state">
        {reports.length ? <><h3>Belum ada laporan yang cocok</h3>
          <p>Ubah kategori atau kata kunci pencarian untuk melihat laporan lainnya.</p>
          <button type="button" className="btn btn-outline btn-sm" id="dash-reset-btn" onClick={() => update(emptyFilters)}>Tampilkan Semua</button></>
          : <><h3>Belum ada laporan di Semarang</h3><p>Laporan warga akan tampil di sini setelah dikirim.</p>
            <a className="btn btn-action btn-sm" href="#lapor">Buat Laporan</a></>}
      </div>}
    {reports && <section className="airy-inline-cta" aria-label="Pintasan aktivitas warga">
      <div>
        <strong>{reports.filter(r => r.mine).length} laporan Anda · {reports.filter(r => !r.mine && r.followed).length} laporan lain dipantau</strong>
        <span>Kelola tiket layanan harian atau kirim laporan baru di wilayah Anda.</span>
      </div>
      <div className="ws-actions">
        <a href={taskUrl('laporan')} className="btn btn-outline btn-sm">Laporan Saya</a>
        <a href="#lapor" className="btn btn-action btn-sm">+ Buat Laporan</a>
      </div>
    </section>}
  </>;
}

type Metric = [label: string, value: number | undefined, href: string, tone?: string];
function Stats({ user, q }: Props) {
  const labels = { admin: 'Ringkasan kendali admin', komunitas: 'Ringkasan komunitas', petugas: 'Ringkasan dinas' };
  const metrics: Metric[] = user.role === 'komunitas' ? [
    ['Perlu Verifikasi', q.verify?.length, taskUrl('verifikasi'), 'is-teal'],
    ['Tugas Komunitas', q.tasks?.length, taskUrl('tugas')],
    ['Komunitas Aktif', q.programs.items?.filter(p => p.kind === 'group' && !p.closed).length, '#komunitas'],
    ['Semua Laporan', q.all.total, '#laporan'],
  ] : user.role === 'admin' ? [
    ['Eskalasi', q.escalations?.length, taskUrl('eskalasi'), q.escalations?.length ? 'is-danger' : ''],
    ['Banding 1x', q.appeals?.length, taskUrl('banding')],
    ['Digabung', q.merged?.length, taskUrl('duplikat')],
    ['Moderasi Forum', q.moderation.items?.length, taskUrl('musyawarah')],
  ] : [
    ...(taskServices(user) ? [
      ['Layanan Masuk', q.tickets.activeCount, taskUrl('layanan')],
      ['Direktori Layanan', q.catalog.items?.length, '#layanan'],
    ] : [
      ['Tiket Dinas', q.assigned.total, taskUrl('laporan')],
      ['Pengalihan Masuk', q.incoming?.length, taskUrl('alih')],
    ]) as Metric[],
    ['Laporan Kota', q.all.total, '#laporan'],
    ['Laporan Tuntas', q.all.items?.filter(r => r.status === 'tuntas').length, '#laporan?status=tuntas', 'is-teal'],
  ];
  return <div className="ops-stat-strip" role="region" aria-label={labels[user.role]}>
    {metrics.map(([label, value, href, tone]) => <a key={label} href={href} className="ops-stat">
      <span>{label}</span><strong className={'tabular live-summary ' + (tone || '')}>{value ?? (q.error ? '–' : '…')}</strong>
    </a>)}
  </div>;
}

const region = (r: Report) => 'Kel. ' + r.kelurahan + ', ' + r.district;
function CommunityPreview({ q, filters }: { q: RoleQueues; filters: Filters }) {
  return <>{[q.verify, q.tasks].map((list, i) => {
    const items = list?.filter(r => matches(r, filters, q)).sort(queueOrder);
    const tab = i ? 'tugas' : 'verifikasi';
    return <section key={tab} className="ops-surface">
      <div className="ops-surface-head">
        <h2>{i ? 'Tugas Lapangan Komunitas' : 'Antrean Verifikasi Awal'} ({items?.length ?? (q.assigned.error ? '–' : '…')})</h2>
        <a className="prose-link" href={taskUrl(tab)}>{i ? 'Lihat semua' : 'Buka ruang tugas'}</a>
      </div>
      <div className="ops-rows">
        {items?.length === 0 && <div className="ops-empty">{i ? 'Belum ada tugas lapangan yang cocok pada filter ini.' : 'Tidak ada laporan baru menunggu verifikasi pada filter ini.'}</div>}
        {items?.slice(0, 6).map(r => <a key={r.id} href={reportUrl(r)} className="ops-row" data-report-id={r.id}>
          <div className="ops-row-main">
            <div className="ops-meta-line"><span className="ops-code" title={r.id}>{shortCode(r.id)}</span><span>{i ? statusLabels[r.status] : categoryLabels[r.category]}</span></div>
            <div className="ops-row-title">{r.title}</div><div className="ops-row-sub">{region(r)}</div>
          </div>
          <span className="ops-text-action">{i ? 'Buka' : 'Periksa'}</span>
        </a>)}
      </div>
    </section>;
  })}</>;
}

function ReportPreview({ user, q, filters, update }: Props & FilterProps) {
  const admin = user.role === 'admin';
  const units = q.assigned.units || [];
  const combined = q.assigned.items && q.merged ? [...q.assigned.items, ...q.merged] : q.assigned.items;
  const groups = { all: combined, verifikasi: q.verify, eskalasi: q.escalations, banding: q.appeals, digabung: q.merged };
  const filtered = groups[filters.segment]?.filter((r: Report) => matches(r, filters, q)).sort(queueOrder);
  const tab = filters.segment === 'digabung' ? 'duplikat' : filters.segment;
  return <>
    {admin && <div className="airy-seg-bar">
      <div className="airy-seg-group ws-admin-filters" role="group" aria-label="Filter antrean admin">
        {Object.entries({ all: 'Semua', verifikasi: 'Verifikasi', eskalasi: 'Eskalasi', banding: 'Banding', digabung: 'Digabung' }).map(([id, label]) =>
          <button type="button" className={'airy-seg-btn' + (filters.segment === id ? ' is-active' : '')} key={id}
            aria-pressed={filters.segment === id} onClick={() => update({ segment: id })} data-adm-filter={id}>
            {label} ({groups[id]?.length ?? (q.error ? '–' : '…')})
          </button>)}
      </div>
      <div className="ws-actions">
        <a href="#komunitas/kelola" className="btn btn-outline btn-sm">Kelola Program</a>
        <a href="#laporan" className="btn btn-outline btn-sm">Semua Laporan</a>
      </div>
    </div>}
    <section className="ops-surface">
      <div className="ops-surface-head">
        <h2>{admin ? 'Antrean Tindak Lanjut Admin' : 'Antrean Tiket ' + q.agency} ({filtered?.length ?? (q.error ? '–' : '…')})</h2>
        <a href={tab === 'all' ? '#tugas' : taskUrl(tab)} className="prose-link">{admin ? 'Buka ruang kelola' : 'Buka ruang kerja'}</a>
      </div>
      <div className="ops-table-wrap">
        <table className="ops-table">
          <thead><tr>
            <th>Kode</th><th>{admin ? 'Laporan' : 'Laporan & Wilayah'}</th>{admin && <th>Dinas / Wilayah</th>}
            <th>Status</th><th>{admin ? 'Perlu Tindakan' : 'Alih'}</th><th><span className="sr-only">Aksi</span></th>
          </tr></thead>
          <tbody>
            {!filtered ? <tr><td colSpan={admin ? 6 : 5} className="ops-table-empty">{q.error ? 'Antrean belum tersedia.' : 'Memuat antrean…'}</td></tr>
              : filtered.length === 0 && <tr><td colSpan={admin ? 6 : 5} className="ops-table-empty">Tidak ada item pada filter ini.</td></tr>}
            {filtered?.slice(0, 6).map((r: Report) => <tr key={r.id} data-report-id={r.id}>
              <td className="ops-cell-code tabular" title={r.id}>{shortCode(r.id)}</td>
              <td><a className="ops-table-link" href={reportUrl(r)}>{r.title}</a>{!admin && <div className="ops-table-sub">{region(r)}</div>}</td>
              {admin && <td className="ops-cell-muted"><div>{agency(units, r.agencyId)}</div><div className="ops-table-sub">{r.district}</div></td>}
              <td><span className={'ops-status-text is-' + r.status}>{statusLabels[r.status]}</span>
                {!admin && <div><UrgencyMeter urgency={r.urgency}/></div>}</td>
              {admin ? <td className="ops-flag-text">{nextStep(r)}</td> :
                <td className="ops-cell-muted">{r.transferTo ? 'Dari ' + agency(units, r.agencyId) : '–'}</td>}
              <td className="ops-cell-act"><a className="ops-text-action" href={reportUrl(r)}>{admin ? 'Tinjau' : 'Buka'}</a></td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}

function TicketPreview({ q, filters }: { q: RoleQueues; filters: Filters }) {
  const search = filters.q.trim().toLowerCase();
  const matches = q.tickets.items?.filter(t => [t.id, t.serviceTitle, t.status].join(' ').toLowerCase().includes(search));
  return <section className="ops-surface">
    <div className="ops-surface-head"><h2>Antrean Layanan {q.agency} ({q.tickets.activeCount ?? (q.tickets.error ? '–' : '…')})</h2>
      <a href={taskUrl('layanan')} className="prose-link">Buka ruang kerja</a></div>
    {matches?.length ? <TicketList items={matches.slice(0, 6)}/> : matches && <div className="ops-empty">Tidak ada tiket yang cocok pada halaman ini.</div>}
    {q.tickets.total > q.tickets.pageSize && <p className="panel-pad field-hint">
      Pencarian mencakup {q.tickets.pageSize} tiket terbaru. <a className="prose-link" href="#tugas/layanan">Lihat semua halaman</a>
    </p>}
  </section>;
}

export function Dashboard({ user, q }: Props) {
  const { draft } = useReportDraft();
  const [filters, setFilters] = useState(emptyFilters);
  const props = { user, q, filters, update: (changes: Partial<Filters>) => setFilters(old => ({ ...old, ...changes })) };
  return <div className="container airy-container ws-dashboard">
    {user.role === 'warga' && draft && <section className="banner banner-info">Ada laporan yang belum selesai di tab ini. <a href="#lapor" className="prose-link">Lanjutkan pengisian</a></section>}
    <DashboardHeader {...props}/>
    {q.error && <div className="auth-error" role="alert">{q.error} <button className="prose-link" type="button" onClick={q.retry}>Muat ulang</button></div>}
    {user.role === 'warga' ? <CitizenDashboard {...props}/> : <>
      <Stats {...props}/>
      {user.role === 'petugas' && taskServices(user) ? <TicketPreview {...props}/> : <>
        <AreaFilters {...props}/>
        {user.role === 'komunitas' ? <CommunityPreview {...props}/> : <ReportPreview {...props}/>}
      </>}
    </>}
  </div>;
}
