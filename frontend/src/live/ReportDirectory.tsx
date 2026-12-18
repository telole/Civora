import { useCallback, useMemo, useState } from 'react';
import type { LiveUser } from './api';
import { useQueue } from './useQueue';
import { ReportAnalytics } from './ReportAnalytics';
import { ReportMap } from './ReportMap';
import { emptyFilters, filterReports, initialFilters, ReportFilters, withFilters, type Filters } from './ReportFilters';
import {
  agency, categoryColors, CategoryIcon, CategoryTag, ReportCode, StatusBadge, UrgencyMeter,
  type Report, type Unit,
} from './ReportVisuals';
import './ReportDirectory.css';

export * from './ReportVisuals';

const compactLabels = { jalan: 'Jalan', drainase: 'Drainase', lampu: 'Lampu', lingkungan: 'Sampah', fasilitas: 'Fasum' };
const calendar = new Intl.DateTimeFormat('id-ID', {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta'});

function ReportSteps({ status }: { status: string }) {
  const steps = ['Diterima', 'Verifikasi', 'Penanganan', 'Tuntas'];
  // Exceptions are decisions, not promises of completion. Reflect only confirmed stages.
  const stage = { diterima: 1, diverifikasi: 2, ditindaklanjuti: 3, tuntas: 4 }[status];
  const reached = stage || (status === 'dialihkan' ? 2 : 1);
  const color = status === 'tuntas' ? 'is-tuntas' : stage ? 'is-done' : 'is-warn';
  return <div className="rep-step-bar" aria-label="Tahap laporan">
    {steps.map((label, i) => <div className="rep-step-seg" key={label}>
      <span className={'rep-step-line ' + (i < reached ? color : '')} />
      <span className={'rep-step-lbl ' + (i + 1 === stage ? 'is-now' : '')}
        aria-current={i + 1 === stage ? 'step' : undefined}>{label}</span>
    </div>)}
  </div>;
}

function PendingFlags({ report }: { report: Report }) {
  return <>
    {report.appeal === 'pending' && <span className="badge badge-dialihkan">Banding menunggu keputusan</span>}
    {report.escalation && <span className="badge badge-ditolak">Eskalasi Admin</span>}
  </>;
}

function Owner({ report, units }: { report: Report; units: Unit[] }) {
  return <span className="tag-subtle">{agency(units, report.agencyId)}
    {report.transferTo && <> · Menunggu {agency(units, report.transferTo)}</>}
  </span>;
}

export function ReportCard({ report: r, units }: { report: Report; units: Unit[] }) {
  return <article className="rep-sketch-card" role="listitem">
    <div className="rep-sketch-rail">
      <span className="rep-sketch-rail-icon" style={{ color: categoryColors[r.category] }}>
        <CategoryIcon category={r.category} size={18}/>
      </span>
      <span className="rep-sketch-rail-lbl">{compactLabels[r.category] || 'Umum'}</span>
    </div>
    <div className="rep-sketch-body">
      <div className="rep-sketch-top">
        <div className="rep-sketch-top-left">
          <ReportCode id={r.id} /><StatusBadge status={r.status}/><PendingFlags report={r}/>
        </div>
        <UrgencyMeter urgency={r.urgency} />
      </div>
      <div>
        <h2 className="ledger-title" style={{ fontSize: 'var(--text-md)' }}>{r.title}</h2>
        <div className="rep-sketch-meta">
          <span className="rep-sketch-addr">Kel. {r.kelurahan}, {r.district}</span>
          <time className="rep-sketch-date tabular" dateTime={r.updatedAt}>{calendar.format(new Date(r.updatedAt))}</time>
        </div>
      </div>
      <ReportSteps status={r.status} />
      <div className="rep-sketch-foot">
        <Owner report={r} units={units} />
        <a href={'#laporan/' + r.id} className="btn btn-primary btn-sm" data-report-id={r.id}
          aria-label={'Detail ' + r.title}>Detail &rarr;</a>
      </div>
    </div>
  </article>;
}

function GalleryCard({ report: r, units }: { report: Report; units: Unit[] }) {
  const [failed, setFailed] = useState('');
  // The list projection contains only a current, publicly releasable closure
  // proof. Never substitute intake evidence, archived proofs, or stock photos.
  const photo = r.status === 'tuntas' && r.afterPhoto && r.afterPhoto !== failed ? r.afterPhoto : '';
  return <article className="panel ri-gallery" role="listitem">
    <div className="ri-gallery-media">
      {photo ? <img src={photo} alt={'Bukti tuntas: ' + r.title} width="480" height="270" loading="lazy"
        onError={() => setFailed(photo)} /> : <>
        <span style={{ color: categoryColors[r.category] }}><CategoryIcon category={r.category} size={34}/></span>
        <span>{failed && failed === r.afterPhoto ? 'Foto tidak dapat dimuat' : 'Belum ada foto publik'}</span>
      </>}
    </div>
    <div className="ri-gallery-info">
      <div className="ledger-top">
        <ReportCode id={r.id}/><StatusBadge status={r.status}/><UrgencyMeter urgency={r.urgency}/>
        <PendingFlags report={r}/>
      </div>
      <h2>{r.title}</h2>
      <p>Kel. {r.kelurahan}, {r.district}</p>
      <Owner report={r} units={units}/>
      <div className="svc-foot">
        <CategoryTag category={r.category}/>
        <a href={'#laporan/' + r.id} className="btn btn-primary btn-sm" data-report-id={r.id}
          aria-label={'Buka detail ' + r.title}>Buka Detail</a>
      </div>
    </div>
  </article>;
}

const headings = {
  mine: ['Laporan Saya', 'Laporan yang Anda kirim melalui akun ini.'],
  followed: ['Saya Pantau', 'Laporan warga lain yang Anda ikuti.'],
  tasks: ['Ruang Tugas · Laporan', 'Laporan yang memerlukan keputusan atau tindak lanjut dari peran Anda.'],
  all: ['Daftar Laporan Warga', 'Pantau penanganan laporan warga Kota Semarang di CIVORA. Data ini bukan statistik resmi Pemkot.'],
};
const emptyMessages = {
  mine: 'Anda belum mengirim laporan.', followed: 'Belum memantau laporan warga lain.',
  tasks: 'Tidak ada tugas laporan yang menunggu.', all: 'Belum ada laporan.',
};

export function Directory({ route, user }: { route: string; user: LiveUser | null }) {
  const [path, search] = route.split('?');
  const scope = path === 'laporan/saya' ? 'mine' : path === 'laporan/pantau' ? 'followed'
    : path === 'tugas/laporan' ? 'tasks' : 'all';
  const { items, total, units, error, refresh } = useQueue<Report>(user, 'reports?scope=' + scope);
  const [filters, setFilters] = useState(() => initialFilters(search));
  const [gallery, setGallery] = useState(false);
  const filtered = useMemo(() => path === 'analitik' || !items ? [] : filterReports(items, filters), [items, filters, path]);
  const change = useCallback((key: keyof Filters, value: string) => {
    setFilters(old => ({ ...old, [key]: value, ...(key === 'district' ? {kelurahan: ''} : {}) }));
  }, []);
  const controls = { filters, change, reset: () => setFilters(emptyFilters) };
  if (error) return <div className="container"><div className="banner banner-danger" role="alert">
    {error} <button className="btn btn-outline btn-sm" onClick={refresh} type="button">Muat Ulang</button>
  </div></div>;
  if (!items) return <div className="container" role="status">Memuat laporan…</div>;
  if (path === 'analitik') return <ReportAnalytics reports={items}/>;
  if (path === 'peta') return <ReportMap {...controls} reports={filtered} total={total} />;

  const [title, subtitle] = headings[scope];
  return <div className="container ri-directory">
    <header className="page-head">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      <div className="chip-group" role="group" aria-label="Tampilan daftar">
        <button type="button" className={'chip-btn' + (!gallery ? ' is-active' : '')} data-dir-mode="table"
          aria-pressed={!gallery} onClick={() => setGallery(false)}>Kartu Terstruktur</button>
        <button type="button" className={'chip-btn' + (gallery ? ' is-active' : '')} data-dir-mode="gallery"
          aria-pressed={gallery} onClick={() => setGallery(true)}>Galeri Foto</button>
      </div>
    </header>
    {scope !== 'all' && <nav className="ri-links" aria-label="Pilihan laporan">
      {scope === 'tasks' ? <a href="#tugas" className="prose-link">Kembali ke Ruang Tugas</a>
        : <a href={scope === 'mine' ? '#laporan/pantau' : '#laporan/saya'} className="prose-link">
          {scope === 'mine' ? 'Saya Pantau' : 'Laporan Saya'}</a>}
      <a href="#laporan" className="prose-link">Semua Laporan</a>
    </nav>}
    <ReportFilters {...controls} prefix="dir" count={filtered.length} total={total} />
    {!filtered.length ? <div className="empty-state">
      <h2>{total ? 'Tidak ada laporan sesuai filter' : emptyMessages[scope]}</h2>
      {total ? <>
        <p>Hapus filter aktif untuk melihat seluruh daftar laporan.</p>
        <button type="button" className="btn btn-outline btn-sm" id="dir-reset" onClick={controls.reset}>Reset Filter</button>
      </> : user?.role === 'warga' && scope !== 'followed' && <a href="#lapor" className="btn btn-action">Buat Laporan</a>}
    </div> : <div className={gallery ? 'grid-cards' : 'rep-sketch-grid'} role="list" aria-label={title}>
      {filtered.map(r => gallery ? <GalleryCard key={r.id} report={r} units={units}/>
        : <ReportCard key={r.id} report={r} units={units}/>)}
    </div>}
    <nav className="ri-links" aria-label="Navigasi laporan">
      {scope === 'all' && <>
        <a href={withFilters('peta', filters)} className="prose-link">Buka Peta</a>
        {user?.role === 'warga' && <>
          <a href="#laporan/saya" className="prose-link">Laporan Saya</a>
          <a href="#laporan/pantau" className="prose-link">Saya Pantau</a>
        </>}
      </>}
      <button className="btn btn-outline btn-sm" onClick={refresh} type="button">Muat Ulang</button>
    </nav>
  </div>;
}
