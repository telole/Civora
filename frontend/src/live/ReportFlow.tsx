import { useEffect, useState } from 'react';
import { api, errorMessage, shortDate, type LiveUser } from './api';
import { taskReports } from './navigation';
import { CategoryTag, StatusBadge, agency, statusLabels, type Report, type Unit } from './ReportVisuals';
import { ReportActions, actionLabels } from './ReportActions';
import { ReportModal, urgencyLabels, type ReportDetail } from './ReportWidgets';
export { Create } from './ReportWizard';

const phases = ['diterima', 'diverifikasi', 'ditindaklanjuti', 'tuntas'];
const hints: Record<string, string> = {
  diterima: 'Laporan tercatat dan menunggu pemeriksaan awal.',
  diverifikasi: 'Laporan sudah diperiksa dan menunggu penanganan unit yang ditunjuk.',
  ditindaklanjuti: 'Unit penanggung jawab sedang menangani laporan.',
  tuntas: 'Bukti penanganan tersedia untuk diperiksa.',
  dialihkan: 'Pengalihan menunggu keputusan unit tujuan.',
  ditolak: 'Penanganan dihentikan setelah peninjauan.',
  digabung: 'Pembaruan penanganan tersedia pada laporan induk.',
};
const dots: Record<string, string> = {
  tuntas: 'is-teal', ditindaklanjuti: 'is-orange', dialihkan: 'is-orange', ditolak: 'is-danger',
};

function StatusBanners({report: r, units}: {report: Report; units: Unit[]}) {
  const rejected = (r.timeline || []).slice().reverse().find(item => item.action === 'reject');
  return <>
    {r.escalation && <div className="banner banner-danger">
      <div><strong>Eskalasi Admin Aktif:</strong> {r.escalation === 'reopen_repeat' ? 'Sanggahan' : 'Pengalihan'} berulang. Laporan memerlukan tinjauan Admin.</div>
    </div>}
    {r.transferTo && <div className="banner banner-info">
      <div><strong>Menunggu keputusan {agency(units, r.transferTo)}.</strong> {agency(units, r.agencyId)} tetap bertanggung jawab sampai pengalihan diterima.</div>
    </div>}
    {r.mergedInto && <div className="banner banner-info">
      <div>Laporan digabung. Ikuti pembaruan pada <a className="prose-link" href={'#laporan/' + r.mergedInto}>laporan induk {r.mergedInto}</a>.</div>
    </div>}
    {r.status === 'ditolak' && <div className="banner banner-danger">
      <div>
        {rejected?.reason ? <><strong>Alasan Penolakan:</strong> {rejected.reason}</> : <strong>Laporan ditolak setelah peninjauan.</strong>}
        {r.appeal === 'pending' && <p>Banding menunggu keputusan Admin.</p>}
        {['rejected','exhausted'].includes(r.appeal) && <p>Hak banding satu kali telah digunakan. Keputusan final.</p>}
      </div>
    </div>}
  </>;
}

function Progress({report: r}: {report: Report}) {
  // An exception suspends progress at the last real phase. After a reopening
  // show the current phase, not the furthest phase reached in an older cycle.
  const exception = !phases.includes(r.status);
  const previous = (r.timeline || []).slice().reverse().find(step => phases.includes(step.status));
  const active = phases.indexOf(exception ? previous?.status : r.status);
  const reopened = r.history?.at(-1)?.disputedAt === previous?.at && r.status === 'diverifikasi';
  const hint = reopened ? 'Laporan dibuka kembali setelah sanggahan. Bukti Tuntas sebelumnya berada di riwayat.' : hints[r.status];
  return <section className="panel dossier-stepper-card" aria-label="Tahap penanganan laporan">
    <div className="dossier-stepper-grid">
      {phases.map((phase, index) => {
        const done = index < active;
        const kind = done ? 'is-done' : index === active ?
          r.status === 'tuntas' ? 'is-tuntas' : exception ? 'is-warn' : 'is-now' : '';
        return <div key={phase} className={'dossier-step ' + kind}
          aria-current={index === active && !exception ? 'step' : undefined}>
          <span className="dossier-step-dot tabular">{done || r.status === 'tuntas' ? '✓' : index + 1}</span>
          <span className="dossier-step-lbl" title={statusLabels[phase]}>{statusLabels[phase]}</span>
        </div>;
      })}
    </div>
    <p className="dossier-step-hint" aria-live="polite"><strong>{statusLabels[r.status]}:</strong> {hint}</p>
  </section>;
}

function Summary({report: r, units}: {report: Report; units: Unit[]}) {
  const transfers = r.timeline?.filter((item, i, events) =>
    item.status === 'dialihkan' && events[i - 1]?.status !== 'dialihkan').length;
  return <article className="panel panel-pad">
    <div className="ledger-top">
      <StatusBadge status={r.status}/>
      <span className={r.urgency === 'kritis' ? 'escalate-flag' : r.urgency === 'tinggi' ? 'badge badge-ditindaklanjuti' : 'tag-subtle'}>
        Urgensi: {urgencyLabels[r.urgency]}
      </span>
      <CategoryTag category={r.category}/>
    </div>
    <h1>{r.title}</h1>
    <p className="rf-summary rf-lines">{r.description || 'Alamat, uraian, dan foto awal hanya dapat dilihat oleh pelapor dan tim yang berwenang.'}</p>
    <dl className="dossier-meta-grid">
      <div><dt>Penanggung Jawab</dt><dd>{agency(units, r.agencyId)}</dd></div>
      <div><dt>Identitas Pelapor</dt><dd>{r.mine ? 'Anda (identitas dilindungi)' : 'Identitas dilindungi'}</dd></div>
      <div><dt>Tanggal Masuk</dt><dd className="tabular">{shortDate(r.createdAt)}</dd></div>
      {transfers !== undefined && <div><dt>Riwayat Pengalihan</dt><dd className="tabular">{transfers} kali</dd></div>}
      <div><dt>Wilayah</dt><dd>Kel. {r.kelurahan}, {r.district}</dd></div>
      {r.transferTo ? <div><dt>Menunggu Penerimaan</dt><dd>{agency(units, r.transferTo)}</dd></div>
        : <div><dt>Pembaruan Terakhir</dt><dd className="tabular">{shortDate(r.updatedAt)}</dd></div>}
    </dl>
  </article>;
}

type Photo = {url: string; label: string};
function ArchivePhoto({url, label}: Photo) {
  return <figure className="rp-proof">
    <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={label} loading="lazy"/></a>
    <figcaption className="field-hint">{label}</figcaption>
  </figure>;
}

function EvidenceHistory({report}: {report: Report}) {
  if (!report.history?.length) return null;
  return <section className="rf-archive-list">
    <h3 className="panel-title rf-archive-title">Riwayat Bukti Tuntas</h3>
    <p className="field-hint">Foto arsip berikut bukan bukti kondisi saat ini.</p>
    {report.history.map((cycle, i) => <details className="rp-archive" key={cycle.closedAt}>
      <summary>Penutupan #{i + 1} · {shortDate(cycle.closedAt)}</summary>
      <ArchivePhoto url={cycle.afterPhoto} label="Arsip foto Tuntas"/>
      <p>Dibuka kembali · {shortDate(cycle.disputedAt)}</p>
      {cycle.disputePhoto && <>
        <p className="rf-lines">{cycle.disputeReason}</p>
        <ArchivePhoto url={cycle.disputePhoto} label="Foto sanggahan (terbatas)"/>
      </>}
    </details>)}
  </section>;
}

function Comparison({before, after}: {before: Photo; after: Photo}) {
  const [split, setSplit] = useState(50);
  return <>
    <div className="compare-box" id="compare-box">
      <img src={after.url} alt={after.label} width="760" height="475" fetchPriority="high"/>
      <div className="compare-before" id="compare-before" style={{clipPath: 'inset(0 ' + (100 - split) + '% 0 0)'}}>
        <img src={before.url} alt={before.label} width="760" height="475"/>
      </div>
      <div className="compare-divider" id="compare-divider" style={{left: split + '%'}}>
        <div className="compare-knob" aria-hidden="true">Seret</div>
      </div>
      <span className="compare-label compare-label-left">Sebelum</span>
      <span className="compare-label compare-label-right">Sesudah (Tuntas)</span>
      <input type="range" min="5" max="95" value={split} className="compare-range" id="compare-range"
        aria-label="Geser perbandingan foto sebelum dan sesudah" onChange={e => setSplit(Number(e.currentTarget.value))}/>
    </div>
    <p className="field-hint">Geser pembatas dengan kursor, sentuhan, atau tombol panah. Foto awal tidak ditampilkan ke publik.</p>
  </>;
}

function PhotoEvidence({report: r}: {report: Report}) {
  const [open, setOpen] = useState(false);
  const before = r.beforePhoto && {url: r.beforePhoto, label: 'Foto awal (terbatas)'};
  const after = r.status === 'tuntas' && r.afterPhoto && {url: r.afterPhoto, label: 'Sesudah penanganan (Tuntas)'};
  const photos = [before, after].filter((item): item is Photo => Boolean(item));
  return <section className="panel rf-evidence" aria-label="Dokumentasi foto bukti">
    <div className="panel-head">
      <h2 className="panel-title">{after ? 'Dokumentasi & Bukti Tuntas' : 'Dokumentasi & Bukti'}</h2>
      {photos.length > 0 && <div className="rf-buttons">
        <span className="tag-subtle">EXIF dihapus otomatis</span>
        <button type="button" className="btn btn-outline btn-sm" id="btn-lightbox" onClick={() => setOpen(true)}>Lihat Penuh</button>
      </div>}
    </div>
    <div className="panel-pad">
      {before && after ? <Comparison before={before} after={after}/> : photos.length ?
        <figure>
          <div className="dossier-single-photo">
            <img src={photos[0].url} alt={photos[0].label} width="760" height="475" fetchPriority="high"/>
          </div>
          <figcaption className="field-hint">{photos[0].label}</figcaption>
        </figure> : <div className="empty-state"><p>Belum ada foto kondisi aktif yang dapat ditampilkan.</p></div>}
      <EvidenceHistory report={r}/>
    </div>
    {open && <ReportModal lightbox title={'Dokumentasi ' + r.id} subtitle="Metadata lokasi EXIF dihapus otomatis."
      dismiss={() => setOpen(false)}>
      {photos.map(photo => <figure key={photo.url}>
        <img src={photo.url} alt={photo.label}/><figcaption className="field-hint">{photo.label}</figcaption>
      </figure>)}
      <button type="button" className="btn btn-outline btn-block" id="lb-close" onClick={() => setOpen(false)}>Tutup Pratinjau</button>
    </ReportModal>}
  </section>;
}

function Timeline({report, units}: {report: Report; units: Unit[]}) {
  const events = report.timeline || [];
  const statuses = events.filter((entry, i) => !i || entry.status !== events[i - 1].status);
  const internal = events.filter(entry => entry.action && entry.reason);
  return <>
    <section className="panel" aria-label="Linimasa penanganan">
      <div className="panel-head"><h2 className="panel-title">Riwayat Status Publik ({statuses.length})</h2></div>
      <div className="panel-pad">
        <ol className="timeline">
          {statuses.map((entry, i) => <li key={i} className="timeline-item">
            <span className={'timeline-dot ' + (dots[entry.status] || '')} aria-hidden="true"/>
            <div className="rf-timeline-head">
              <strong>{statusLabels[entry.status]}</strong>
              <time className="tag-subtle tabular" dateTime={entry.at}>{shortDate(entry.at)}</time>
            </div>
          </li>)}
        </ol>
      </div>
    </section>
    {internal.length > 0 && <section className="panel" aria-label="Catatan terbatas">
      <div className="panel-head"><h2 className="panel-title">Catatan Terbatas</h2><span className="tag-subtle">Tidak tampil ke publik</span></div>
      <div className="panel-pad">
        <ol className="timeline">
          {internal.slice().reverse().map((entry, i) => <li key={i} className="timeline-item">
            <span className={'timeline-dot ' + (dots[entry.status] || '')} aria-hidden="true"/>
            <div className="rf-timeline-head">
              <strong>{entry.action === 'dispute' ? 'Sanggahan' : actionLabels[entry.action]}</strong>
              <time className="tag-subtle tabular" dateTime={entry.at}>{shortDate(entry.at)}</time>
            </div>
            {entry.agencyId && <p className="field-hint">{agency(units, entry.agencyId)}
              {entry.action === 'transfer' && entry.targetId && ' → ' + agency(units, entry.targetId)}</p>}
            <p className="rf-private-note rf-lines">{entry.reason}</p>
          </li>)}
        </ol>
      </div>
    </section>}
  </>;
}

function Breadcrumbs({report: r, back, reload}: {report: Report; back: string; reload: () => void}) {
  const [copy, setCopy] = useState('');
  async function copyId() {
    try {
      await navigator.clipboard.writeText(r.id);
      setCopy('Kode disalin.');
    } catch {
      setCopy('Pilih dan salin kode laporan secara manual.');
    }
  }
  return <nav aria-label="Breadcrumb" className="detail-breadcrumb">
    <div className="detail-crumb-links">
      <a href={back} className="btn btn-outline btn-sm">Kembali</a>
      <a href="#peta" className="prose-link">Peta</a><span aria-hidden="true">/</span>
      <a href="#laporan" className="prose-link">Daftar Laporan</a><span aria-hidden="true">/</span>
      <span className="dossier-code">{r.id}</span>
    </div>
    <div className="rf-stamp">
      <span className="tag-subtle tabular">Pembaruan: {shortDate(r.updatedAt)}</span>
      <button type="button" className="btn btn-outline btn-sm" id="btn-copy-code" onClick={copyId}>Salin Kode</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Muat Ulang</button>
      {copy && <span role="status" className="tag-subtle">{copy}</span>}
    </div>
  </nav>;
}

type Props = {id: string; user: LiveUser | null; initialAction?: string};
export function Single({id, user, initialAction}: Props) {
  const [data, setData] = useState<ReportDetail | null>(null);
  const [error, setError] = useState('');
  const [load, setLoad] = useState(0);
  const reload = () => {setError(''); setData(null); setLoad(n => n + 1);};
  useEffect(() => {
    const c = new AbortController();
    api<ReportDetail>('reports/' + encodeURIComponent(id), {signal: c.signal})
      .then(value => {if (!c.signal.aborted) setData(value);})
      .catch(e => {if (!c.signal.aborted) setError(errorMessage(e));});
    return () => c.abort();
  }, [id, load]);
  const back = user && taskReports(user) ? '#tugas/laporan' : user ? '#laporan' : '#peta';
  if (!data) return <div className="container"><div className="empty-state">
    {error ? <>
      <h1>Laporan tidak dapat dimuat</h1><p role="alert">{error}</p>
      <button type="button" className="btn btn-outline" onClick={reload}>Muat Ulang</button>
      <a href={back} className="btn btn-primary">Kembali</a>
    </> : <p role="status">Memuat laporan…</p>}
  </div></div>;
  const {report, units} = data;
  return <div className="container rf-dossier" data-report-detail={report.id}>
    <Breadcrumbs report={report} back={back} reload={reload}/>
    <StatusBanners report={report} units={units}/>
    <Progress report={report}/>
    <div className="grid-12">
      <div className="col-8 rf-stack">
        <Summary report={report} units={units}/>
        <PhotoEvidence report={report} key={report.version}/>
        <Timeline report={report} units={units}/>
      </div>
      <ReportActions user={user} data={data} change={setData} reload={reload} initialAction={load ? '' : initialAction}/>
    </div>
  </div>;
}
