import { examplePhoto, localExamples, sample } from './examples';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, errorMessage, type LiveUser } from './api';
import { roleLabel } from './navigation';
import { agency, type Report, type Results } from './ReportVisuals';
import { DistrictPreview, ReportModal, photoError, refresh, type ReportDetail } from './ReportWidgets';

export const actionLabels: Record<string, string> = {
  create: 'Laporan dibuat', verify: 'Verifikasi Lapangan', unverify: 'Batalkan Verifikasi',
  start: 'Mulai Penanganan', transfer: 'Alihkan Dinas', accept: 'Terima Pengalihan', return: 'Kembalikan',
  close: 'Unggah Bukti & Tuntas', dispute: 'Belum Selesai? Sanggah', resolve: 'Selesaikan Eskalasi',
  reject: 'Tolak Laporan', appeal: 'Ajukan Banding', accept_appeal: 'Terima Banding', reject_appeal: 'Tolak Banding',
  merge: 'Gabungkan Duplikat', unmerge: 'Pisahkan Laporan', follow: 'Ikut Pantau', unfollow: 'Berhenti Memantau',
};
const actionHints: Record<string, string> = {
  verify: 'Pilih unit yang berwenang setelah memeriksa lokasi. Verifikator tidak boleh menutup laporan yang sama.',
  transfer: 'Unit asal tetap bertanggung jawab hingga tujuan menerima. Pengalihan ketiga dan seterusnya memerlukan tinjauan Admin.',
  accept: 'Unit Anda akan bertanggung jawab dan melanjutkan penanganan laporan.',
  return: 'Status sebelumnya dipulihkan. Jelaskan alasan pengembalian kepada unit asal.',
  dispute: 'Laporan akan dibuka kembali dengan status Diverifikasi. Bukti Tuntas sebelumnya menjadi arsip.',
  accept_appeal: 'Kembali ke Diterima untuk verifikasi ulang.',
  reject_appeal: 'Penolakan banding bersifat final.',
  appeal: 'Anda hanya dapat mengajukan banding satu kali.',
  resolve: 'Keputusan ini mengakhiri peninjauan Admin, bukan menutup laporan.',
};
const instant = ['start', 'follow', 'unfollow'];
const onLocation = ['follow', 'unfollow', 'dispute'];
const destructive = ['reject', 'reject_appeal', 'dispute', 'return'];

type ActionProps = {
  data: ReportDetail;
  user: LiveUser | null;
  initialAction?: string;
  change: (value: ReportDetail) => void;
  reload: () => void;
};

function MergeTarget({report, user}: {report: Report; user: LiveUser}) {
  const [items, setItems] = useState<Report[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const c = new AbortController();
    api<Results>('reports', {signal: c.signal}).then(d => {
      if (!c.signal.aborted) setItems(d.items.filter(x =>
        x.id !== report.id && x.district === report.district && x.category === report.category &&
        ['diterima','diverifikasi','ditindaklanjuti'].includes(x.status) &&
        (user.role !== 'petugas' || x.agencyId === report.agencyId)));
    }).catch(e => {if (!c.signal.aborted) setError(errorMessage(e));});
    return () => c.abort();
  }, [report, user.role]);
  return <label className="field"><span className="field-label">Laporan induk</span>
    <select name="targetId" className="select" required defaultValue="">
      <option value="">Pilih laporan induk</option>
      {items?.map(item => <option key={item.id} value={item.id}>{item.title} · {item.id}</option>)}
    </select>
    {error ? <span role="alert" className="field-error">{error}</span>
      : !items ? <span className="field-hint">Memuat laporan…</span>
      : items.length ? <span className="field-hint">Hanya laporan aktif di kecamatan dan kategori yang sama. Petugas hanya dapat menggabungkan laporan satu unit.</span>
      : <span className="field-hint">Belum ada laporan aktif yang memenuhi syarat untuk digabung.</span>}
  </label>;
}

function EvidenceInput({closing}: {closing: boolean}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!localExamples) return;
    const c = new AbortController();
    examplePhoto(c.signal).then(file => {
      if (!file || c.signal.aborted || !input.current || input.current.files.length) return;
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.current.files = transfer.files;
    }).catch(() => { /* A manual upload remains available. */ });
    return () => c.abort();
  }, []);
  return <label className="field">
    <span className="field-label">{closing ? 'Foto Bukti Tuntas' : 'Foto Kondisi Terkini'}</span>
    <input ref={input} name="photo" type="file" accept="image/jpeg,image/png" required className="input"/>
    <span className="field-hint">JPEG/PNG hingga 5 MiB dan 13 megapiksel. {closing
      ? 'Foto akan tampil kepada publik, juga dalam arsip. Hindari wajah, pelat, nomor rumah, dan dokumen.'
      : 'Foto ini tidak tampil di halaman publik.'}</span>
  </label>;
}

function ForumLinks({id, user}: {id: string; user: LiveUser | null}) {
  const [topics, setTopics] = useState<{id: string; title: string}[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    api<{items: {id: string; title: string}[]}>('community/topics?report=' + encodeURIComponent(id), {signal: c.signal})
      .then(data => {if (!c.signal.aborted) setTopics(data.items || []);})
      .catch(() => {if (!c.signal.aborted) setFailed(true);});
    return () => c.abort();
  }, [id]);
  return <>
    {failed && <span className="field-hint">Diskusi belum dapat dimuat.</span>}
    {topics.map(topic => <a key={topic.id} className="prose-link" href={'#musyawarah/' + topic.id}>{topic.title}</a>)}
    <a className="btn btn-ghost btn-block" href={user ? '#musyawarah/buat?report=' + encodeURIComponent(id) : '#musyawarah'}>
      {topics.length && user ? 'Mulai Diskusi Lain' : 'Bahas di Forum Warga'}
    </a>
  </>;
}

export function ReportActions({data, user, initialAction, change, reload}: ActionProps) {
  const {report: r, destinations, units} = data;
  // A deep link can open only an authorized form; it never performs a write.
  const [action, setAction] = useState(() => initialAction && r.actions.includes(initialAction)
    && !instant.includes(initialAction) ? initialAction : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [stale, setStale] = useState(false);

  async function send(verb: string, body: FormData) {
    if (busy || stale || !r.actions.includes(verb)) return;
    const file = body.get('photo');
    if (file instanceof File && photoError(file)) { setError(photoError(file)); return; }
    if (!instant.includes(verb) && Array.from(String(body.get('reason') || '').trim()).length < 5) {
      setError('Tuliskan alasan atau catatan minimal 5 karakter.'); return;
    }
    body.set('action', verb);
    body.set('version', String(r.version));
    setBusy(true); setError(''); setSuccess('');
    try {
      const result = await api<ReportDetail>('reports/' + r.id + '/actions', {method: 'POST', body});
      change(result);
      setAction('');
      setSuccess(verb === 'dispute' ? 'Sanggahan tersimpan. Laporan dibuka kembali.' :
        verb === 'follow' ? 'Anda memantau perubahan status laporan ini.' :
        verb === 'unfollow' ? 'Anda berhenti memantau laporan ini.' : 'Tindakan berhasil: ' + actionLabels[verb] + '.');
      refresh();
      if (!['follow','unfollow'].includes(verb)) window.scrollTo(0, 0);
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError && e.status === 409) setStale(true);
    } finally {setBusy(false);}
  }

  function button(verb: string, first: boolean) {
    const kind = destructive.includes(verb) ? 'btn-danger-outline' : ['close','unfollow','accept','accept_appeal'].includes(verb)
      ? 'btn-teal' : first ? 'btn-primary' : 'btn-outline';
    return <button type="button" key={verb} className={'btn btn-block ' + kind}
      data-report-action={verb} disabled={busy || stale}
      id={verb === 'dispute' ? 'btn-dispute' : ['follow','unfollow'].includes(verb) ? 'btn-follow' : undefined}
      onClick={() => {
        setSuccess(''); setError('');
        if (instant.includes(verb)) void send(verb, new FormData());
        else setAction(verb);
      }}>
      {actionLabels[verb]}{verb === 'accept_appeal' && ' (Kembali ke Diterima)'}
    </button>;
  }

  function dismiss() {
    setError(''); setAction('');
    if (stale) reload();
  }
  const workers = r.actions.filter(verb => !onLocation.includes(verb));
  const needsUnit = ['verify','transfer'].includes(action);
  const showCitizen = ['reject','accept_appeal','reject_appeal'].includes(action);
  const feedback = error && <div className="banner banner-danger" role="alert">
    <div>{error} {stale && <button type="button" className="btn btn-outline btn-sm" onClick={reload}>Muat Ulang</button>}</div>
  </div>;
  return <aside className="col-4 sticky-col rf-stack">
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Lokasi Laporan</h2>
        <span className="tag-subtle">Kel. {r.kelurahan}, {r.district}</span>
      </div>
      <DistrictPreview district={r.district} category={r.category} status={r.status} urgency={r.urgency}/>
      <div className="rf-controls">
        {r.address && <p className="field-hint">{r.address} (terbatas)</p>}
        <p className="field-hint">Pin menandai pusat kecamatan, bukan titik kejadian.</p>
        <a href={'#peta?district=' + encodeURIComponent(r.district)} className="btn btn-outline btn-block">Buka di Peta Penuh</a>
        {user && r.actions.filter(verb => onLocation.includes(verb)).map(verb => button(verb, false))}
        {!action && feedback}
        {success && <p role="status" className="banner banner-success">{success}</p>}
        <ForumLinks id={r.id} user={user}/>
      </div>
    </section>
    {!user ? <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Ingin Ikut Menanggapi?</h2></div>
      <div className="rf-controls">
        <p className="field-hint">Masuk untuk memantau laporan atau ikut berdiskusi.</p>
        <a className="btn btn-primary btn-block" href="#masuk">Masuk ke CIVORA</a>
      </div>
    </section> : workers.length > 0 && <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Tindakan {roleLabel[user.role]}</h2></div>
      <div className="rf-controls">{workers.map((verb, i) => button(verb, i === 0))}</div>
    </section>}
    {user && action && <ReportModal title={actionLabels[action]} subtitle={r.id} dismiss={dismiss} busy={busy}>
      <form id="report-action" className="rf-form" method="post" autoComplete="off" encType="multipart/form-data"
        onSubmit={e => {e.preventDefault(); void send(action, new FormData(e.currentTarget));}}>
        {actionHints[action] && <p>{actionHints[action]}</p>}
        {r.transferTo && <p className="field-hint">{agency(units, r.agencyId)} → {agency(units, r.transferTo)}</p>}
        {needsUnit && <label className="field"><span className="field-label">Unit tujuan</span>
          <select name="agencyId" className="select" required defaultValue="">
            <option value="">Pilih unit yang berwenang</option>
            {destinations.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {!destinations.length && <span className="field-error">Belum ada unit lain dengan petugas yang dapat menutup laporan ini. Hubungi pengelola CIVORA.</span>}
        </label>}
        {action === 'merge' && <MergeTarget report={r} user={user}/>}
        {(action === 'close' || action === 'dispute') && <EvidenceInput closing={action === 'close'}/>}
        <label className="field"><span className="field-label">Alasan atau catatan</span>
          <textarea name="reason" defaultValue={sample("Foto terbaru menunjukkan saluran masih tersumbat.")} placeholder="Contoh: Foto terbaru menunjukkan saluran masih tersumbat." className="textarea" minLength={5} maxLength={1000} required/>
          <span className="field-hint">{showCitizen ? 'Pelapor dapat membaca keputusan ini.' : 'Catatan tidak ditampilkan ke publik.'} Minimal 5 karakter.</span>
        </label>
        {feedback}
        <div className="rf-buttons">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={dismiss}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy || stale || (needsUnit && !destinations.length)}>
            {busy ? 'Menyimpan…' : action === 'dispute' ? 'Kirim Sanggahan' : 'Konfirmasi ' + actionLabels[action]}
          </button>
        </div>
      </form>
    </ReportModal>}
  </aside>;
}
