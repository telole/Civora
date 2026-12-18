import { useLayoutEffect, useRef, useState } from 'react';
import { shortDate, type LiveUser } from './api';
import { taskReports } from './navigation';
import { Review } from './Community';
import { TicketList } from './Services';
import { useReportDraft } from './ReportWizard';
import { emptyFilters, filterReports } from './ReportFilters';
import { ReportModal } from './ReportWidgets';
import { CategoryTag, ReportCode, StatusBadge, UrgencyMeter, agency, type Report, type Unit } from './ReportVisuals';
import { reportUrl, taskUrl, type RoleQueues } from './WorkspaceData';

type Tab = { id: string; label: string; count?: number; reports?: Report[]; empty?: string };
const reportTab = (id: string, label: string, reports: Report[] | undefined, empty: string): Tab =>
  ({ id, label, reports: reports && filterReports(reports, emptyFilters), count: reports?.length, empty });

function tabsFor(user: LiveUser, q: RoleQueues, hasDraft: boolean): Tab[] {
  const services = { id: 'layanan', label: user.role === 'petugas' ? 'Layanan' : 'Pengajuan Saya', count: q.tickets.activeCount };
  const verify = reportTab('verifikasi', 'Verifikasi', q.verify, 'Antrean verifikasi kosong');
  switch (user.role) {
    case 'warga': return [
      reportTab('laporan', 'Laporan Saya', q.mine.items, 'Belum ada laporan Anda'),
      reportTab('pantau', 'Saya Pantau', q.followed.items, 'Belum ada laporan yang dipantau'),
      services, { id: 'draf', label: 'Draf', count: hasDraft ? 1 : 0 },
    ];
    case 'komunitas': return [
      verify, reportTab('tugas', 'Tugas', q.tasks, 'Belum ada tugas lapangan'), services,
    ];
    case 'petugas': return taskReports(user) ? [
      reportTab('laporan', 'Laporan', q.assigned.items, 'Antrean ' + q.agency + ' kosong'),
      reportTab('alih', 'Pengalihan Masuk', q.incoming, 'Tidak ada pengalihan yang menunggu keputusan'),
    ] : [services];
    default: return [
      verify,
      reportTab('eskalasi', 'Eskalasi', q.escalations, 'Tidak ada eskalasi menunggu keputusan'),
      reportTab('banding', 'Banding', q.appeals, 'Tidak ada banding menunggu keputusan'),
      reportTab('duplikat', 'Digabung', q.merged, 'Belum ada laporan yang digabung'),
      { id: 'musyawarah', label: 'Moderasi', count: q.moderation.items?.length },
    ];
  }
}

function DraftView() {
  const { draft, clear } = useReportDraft();
  const [confirm, setConfirm] = useState(false);
  if (!draft) return <div className="empty-state">
    <h2>Tidak ada draf laporan tersimpan</h2>
    <p>Draf hanya disimpan sementara di tab ini sampai Anda memuat ulang atau keluar.</p>
    <a className="btn btn-action btn-sm" href="#lapor">Buat Laporan</a>
  </div>;
  return <div className="panel panel-pad ws-stack">
    <h2>Draf Laporan</h2>
    <p>Lanjutkan sebelum Anda memuat ulang halaman, menutup tab, atau keluar dari akun.</p>
    <div className="ws-actions">
      <a className="btn btn-action btn-sm" href="#lapor">Lanjutkan Pengisian</a>
      <button className="btn btn-danger-outline btn-sm" id="btn-clear-draft" type="button" onClick={() => setConfirm(true)}>Hapus Draf</button>
    </div>
    {confirm && <ReportModal title="Hapus draf laporan?" subtitle="Isian di tab ini tidak dapat dikembalikan." dismiss={() => setConfirm(false)}>
      <div className="ws-actions">
        <button type="button" className="btn btn-outline" onClick={() => setConfirm(false)}>Batal</button>
        <button type="button" className="btn btn-danger-solid" onClick={() => { clear(); setConfirm(false); }}>Ya, Hapus Draf</button>
      </div>
    </ReportModal>}
  </div>;
}

function ReportLabels({ r, category }: { r: Report; category?: boolean }) {
  return <div className="ledger-top">
    <ReportCode id={r.id}/><StatusBadge status={r.status}/><UrgencyMeter urgency={r.urgency}/>
    {category && <CategoryTag category={r.category}/>}
  </div>;
}

const actionLabels = {
  verify: 'Verifikasi', merge: 'Gabungkan Duplikat', reject: 'Tolak Laporan',
  start: 'Lihat Penanganan', close: 'Unggah Bukti & Tuntas', transfer: 'Alihkan Dinas',
  accept: 'Terima Pengalihan', return: 'Kembalikan', resolve: 'Tinjau Eskalasi',
  accept_appeal: 'Terima Banding', reject_appeal: 'Tolak Banding', unmerge: 'Pisahkan Laporan',
};

// Open the detail view's existing workflow, never duplicate a mutation here.
// The server must still authorize the selected action for this case version.
function ReportLinks({ r }: { r: Report }) {
  const actions = r.actions.filter(action => action in actionLabels);
  return <div className="ws-actions ws-report-actions">
    {actions.map((action, index) => <a key={action} className={'btn btn-sm ' + (index ? 'btn-outline' : 'btn-primary')}
      href={reportUrl(r) + (action === 'start' ? '' : '?action=' + action)} data-task-action={action}>
      {actionLabels[action]}
    </a>)}
    {!actions.includes('start') && <a href={reportUrl(r)} className="btn btn-ghost btn-sm" data-report-id={r.id}>Buka Detail</a>}
  </div>;
}

const area = (r: Report) => 'Kel. ' + r.kelurahan + ', ' + r.district;
function OfficerReports({ reports, units }: { reports: Report[]; units: Unit[] }) {
  const [selected, select] = useState('');
  const current = reports.find(r => r.id === selected) || reports[0];
  return <div className="grid-12">
    <div className="col-5"><div className="ledger">
      {reports.map(r => <div key={r.id} data-p-sel={r.id} role="button" tabIndex={0} aria-pressed={r === current}
        className={'ledger-row is-interactive' + (r === current ? ' is-selected' : '')}
        onClick={() => select(r.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(r.id); } }}>
        <div className="ledger-main">
          <ReportLabels r={r}/>
          <h2 className="ledger-title">{r.title}</h2>
          <div className="ledger-sub">{area(r)}</div>
        </div>
      </div>)}
    </div></div>
    <div className="col-7">
      <article className="panel panel-pad ws-stack" aria-live="polite">
        <div className="ws-split">
          <ReportLabels r={current}/>
          <a href={reportUrl(current)} className="prose-link" data-report-id={current.id}>Buka Halaman Detail</a>
        </div>
        <h2>{current.title}</h2>
        <p className="tag-subtle">{area(current)} · {agency(units, current.agencyId)}</p>
        {current.transferTo && <p className="banner banner-info">Menunggu keputusan {agency(units, current.transferTo)}. Unit asal tetap bertanggung jawab hingga pengalihan diterima.</p>}
        <ReportLinks r={current}/>
      </article>
    </div>
  </div>;
}

function ReportPanel({ tab, user, q }: { tab: Tab; user: LiveUser; q: RoleQueues }) {
  const reports = tab.reports;
  const citizen = user.role === 'warga', followed = tab.id === 'pantau';
  if (!reports?.length) return <div className="empty-state">
    <h2>{tab.empty}</h2>
    {citizen ? <>
      <p>{followed ? 'Pilih laporan warga lain di peta, lalu tekan Ikut Pantau.' : 'Laporan yang Anda kirim akan muncul di sini.'}</p>
      <a href={followed ? '#peta' : '#lapor'} className="btn btn-primary btn-sm">{followed ? 'Buka Peta Laporan' : 'Buat Laporan'}</a>
    </> : <a href="#laporan" className="btn btn-outline btn-sm">Lihat Semua Laporan</a>}
  </div>;
  if (user.role === 'petugas') return <OfficerReports reports={reports} units={q.assigned.units || []}/>;
  return <div className="ledger">{reports.map(r => {
    const content = <div className="ledger-main">
      <ReportLabels r={r} category/>
      <h2 className="ledger-title">{r.title}</h2>
      <div className="ledger-sub">{area(r)} · Pembaruan: {shortDate(r.updatedAt)}</div>
      {r.mergedInto && <div className="field-hint">Digabung ke {r.mergedInto}</div>}
      {!citizen && <ReportLinks r={r}/>}
    </div>;
    return citizen ? <a className="ledger-row" key={r.id} href={reportUrl(r)} data-report-id={r.id}>
      {content}<span className="ops-text-action">Periksa</span>
    </a> : <article className="ledger-row" key={r.id}>{content}</article>;
  })}</div>;
}

function TaskPanel({ tab, user, q }: { tab: Tab; user: LiveUser; q: RoleQueues }) {
  if (tab.count === undefined) return q.error ? null : <p role="status">Memuat antrean…</p>;
  switch (tab.id) {
    case 'draf': return <DraftView/>;
    case 'layanan': return <div className="ws-stack">
      <div className="ws-split">
        <span className="field-hint">{q.tickets.activeCount} aktif · {user.role === 'petugas' ? 'Tiket bantuan unit Anda' : 'Tiket bantuan CIVORA, bukan nomor pengajuan resmi.'}</span>
        <a className="prose-link" href="#tugas/layanan">Semua tiket ({q.tickets.total})</a>
      </div>
      {q.tickets.items.length ? <TicketList items={q.tickets.items}/> : <div className="empty-state">
        <h2>{user.role === 'petugas' ? 'Antrean sudah kosong' : 'Belum ada tiket bantuan'}</h2>
        <a href="#layanan" className="btn btn-outline btn-sm">Direktori Layanan</a>
      </div>}
      {q.tickets.total > q.tickets.pageSize && <a className="prose-link" href="#tugas/layanan">Buka semua halaman tiket</a>}
    </div>;
    case 'musyawarah': return <div className="ws-stack">
      {q.moderation.items.length ? q.moderation.items.map(item => <Review key={item.id} item={item} reload={q.moderation.refresh}/>) :
        <div className="empty-state"><h2>Tidak ada laporan forum menunggu keputusan</h2></div>}
    </div>;
    default: return <ReportPanel tab={tab} user={user} q={q}/>;
  }
}

export function TaskWorkspace({ user, q, route }: { user: LiveUser; q: RoleQueues; route: string }) {
  const { draft } = useReportDraft();
  const tabs = tabsFor(user, q, !!draft);
  const chosen = new URLSearchParams(route.split('?')[1]).get('tab');
  const active = tabs.find(tab => tab.id === chosen) || tabs[0];
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-selected=true]');
    // Position a deep-linked tab within its row, without scrolling the page.
    if (current) list.current.scrollLeft = current.offsetLeft - (list.current.clientWidth - current.offsetWidth) / 2;
  }, [active.id]);
  const labels = {
    warga: ['Laporan & Aktivitas Saya', 'Pantau laporan yang Anda kirim atau ikuti, tiket layanan harian, serta draf di tab ini.', 'data-tab'],
    komunitas: ['Meja Kerja Komunitas Lapangan', 'Periksa antrean verifikasi laporan awal dan tindak lanjuti tugas lapangan di wilayah Anda.', 'data-ktab'],
    petugas: ['Ruang Kerja ' + q.agency, taskReports(user) ? 'Kerjakan laporan terverifikasi dan tanggapi pengalihan antarinstansi.' : 'Tanggapi tiket bantuan layanan warga yang ditugaskan ke unit Anda.', 'data-ptab'],
    admin: ['Pusat Kendali & Tata Kelola Admin', 'Periksa laporan masuk, eskalasi, banding, duplikat, serta moderasi Forum Warga.', 'data-atab'],
  };
  const [title, sub, attr] = labels[user.role];
  return <div className="container ws-tasks">
    <header className="ops-head">
      <div><h1>{title}</h1><p className="ops-sub">{sub}</p></div>
      <div className="ops-head-links">
        {user.role === 'admin' && <a href="#komunitas/kelola" className="btn btn-outline btn-sm">Kelola Program</a>}
        <a href="#akun" className="btn btn-outline btn-sm">Profil Akun</a>
      </div>
    </header>
    <div id="role-workspace">
      {user.role === 'komunitas' && <div className="banner banner-info ws-spacing">
        <span><strong>Pemisahan Kewenangan Komunitas:</strong> Boleh memverifikasi laporan awal dan menutup Tuntas laporan yang ditugaskan ke Komunitas Lapangan, tetapi <strong>dilarang menutup laporan yang diverifikasi oleh akun yang sama</strong>.</span>
      </div>}
      {q.error && <div className="auth-error" role="alert">{q.error} <button className="prose-link" type="button" onClick={q.retry}>Muat ulang</button></div>}
      <div className="tabs-wrap">
        <div className="tabs" ref={list} role="tablist" aria-label={title}>
          {tabs.map((tab, idx) => <button key={tab.id} id={'ws-tab-' + tab.id} type="button" role="tab" className="tab-btn"
            aria-selected={tab === active} aria-controls="ws-active-panel" tabIndex={tab === active ? 0 : -1}
            {...{ [attr]: tab.id }} onClick={() => { location.hash = taskUrl(tab.id); }}
            onKeyDown={e => {
              const next = { ArrowLeft: idx + tabs.length - 1, ArrowRight: idx + 1, Home: 0, End: tabs.length - 1 }[e.key];
              if (next === undefined) return;
              e.preventDefault();
              (list.current.children[next % tabs.length] as HTMLElement).focus();
            }}>
            {tab.label} ({tab.count ?? (q.error ? '–' : '…')})
          </button>)}
        </div>
      </div>
      <div id="ws-active-panel" role="tabpanel" aria-labelledby={'ws-tab-' + active.id}>
        <TaskPanel tab={active} user={user} q={q}/>
      </div>
    </div>
  </div>;
}
