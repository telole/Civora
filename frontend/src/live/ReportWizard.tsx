import { examplePhoto, localExamples, sample } from './examples';
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, errorMessage, type LiveUser } from './api';
import { DISTRICTS, SEMARANG_WILAYAH } from './regions';
import { CategoryIcon, categoryColors, categoryLabels, statusLabels, type Results } from './ReportVisuals';
import { ReportModal, photoError, refresh, urgencyLabels, type ReportDetail } from './ReportWidgets';
import { LocationPicker, privateAddress, type LocationFields } from './LocationPicker';

type Fields = LocationFields & {
  title: string;
  category: string;
  urgency: string;
  description: string;
  photo?: File;
  photoEdited?: boolean;
};
type Draft = {step: number; fields: Fields};
type DraftStore = {
  draft: Draft | null;
  save: (draft: Draft) => void;
  clear: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};
const DraftContext = createContext<DraftStore | null>(null);

// This provider belongs INSIDE the account-keyed Portal, but outside the route.
// Private drafts live only in React memory. A new session gets an empty draft.
// Consent, errors and pending submissions are never part of the draft.
export function ReportDraftProvider({children}: {children: ReactNode}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  return <DraftContext.Provider value={{draft, save: setDraft, clear: () => setDraft(null), busy, setBusy}}>
    {children}
  </DraftContext.Provider>;
}

export function useReportDraft() {
  const store = useContext(DraftContext);
  if (!store) throw new Error('ReportDraftProvider missing');
  return store;
}

const steps = [
  {label: 'Masalah', title: 'Pilih Jenis Masalah & Urgensi'},
  {label: 'Wilayah & Peta', title: 'Tentukan Kecamatan, Kelurahan & Patokan Lokasi'},
  {label: 'Bukti & Detail', title: 'Unggah Foto & Uraikan Kondisi Lapangan'},
  {label: 'Tinjau & Kirim', title: 'Periksa Kelengkapan Formulir Laporan'},
];
const examples: Record<string, string> = {
  jalan: 'Jalan berlubang, trotoar rusak',
  drainase: 'Saluran tersumbat, genangan',
  lampu: 'Lampu padam atau rusak',
  lingkungan: 'Sampah menumpuk',
  fasilitas: 'Halte, taman, dan ruang publik',
};
const titleFor = (f: Fields) => f.title.trim() || categoryLabels[f.category] + ' di Kel. ' + f.kelurahan;
const sizeOf = (value: string) => Array.from(value.trim()).length;
const chooseDistrict = (user: LiveUser) => DISTRICTS.find(d => d === user.district || d === 'Kec. ' + user.district) || '';
type StepProps = { fields: Fields; update: (changes: Partial<Fields>) => void };

function Emergency() {
  return <div className="wiz-emergency-note" role="note">
    <strong>Darurat jiwa (kebakaran, medis, kecelakaan berat)?</strong> Hubungi langsung <strong><a href="tel:112">112</a></strong>.
    {' '}CIVORA bukan kanal pengaduan resmi atau layanan darurat.
  </div>;
}

function ProblemStep({fields, update}: StepProps) {
  const ids = Object.keys(categoryLabels);
  return <div className="wiz-section">
    <div className="field">
      <span className="field-label" id="cat-group-lbl">Kategori Permasalahan Lapangan *</span>
      <div className="wiz-cat-grid" role="radiogroup" aria-labelledby="cat-group-lbl">
        {ids.map((id, index) => {
          const active = fields.category === id;
          return <button type="button" key={id} role="radio" aria-checked={active} tabIndex={active ? 0 : -1}
            data-category={id} data-cat={id} className={'wiz-cat-card' + (active ? ' is-active' : '')}
            onClick={() => update({category: id})} onKeyDown={event => {
              if (!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(event.key)) return;
              event.preventDefault();
              const offset = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1;
              const next = (index + ids.length + offset) % ids.length;
              update({category: ids[next]});
              event.currentTarget.parentElement.querySelectorAll<HTMLButtonElement>('[role=radio]')[next].focus();
            }}>
            <span className="wiz-cat-ico" style={{color: categoryColors[id]}} aria-hidden="true"><CategoryIcon category={id} size={20}/></span>
            <span className="wiz-cat-copy"><strong>{categoryLabels[id]}</strong><small>{examples[id]}</small></span>
          </button>;
        })}
      </div>
    </div>
    <div className="field">
      <label className="field-label" htmlFor="rep-urgency">Tingkat Urgensi Lapangan *</label>
      <select className="select" id="rep-urgency" name="urgency" required value={fields.urgency} onChange={e => update({urgency: e.currentTarget.value})}>
        <option value="normal">Normal — keluhan rutin fasilitas atau kebersihan</option>
        <option value="tinggi">Tinggi — mengganggu kelancaran akses harian warga</option>
        <option value="kritis">Kritis — membahayakan keselamatan langsung</option>
      </select>
    </div>
    <div className="field">
      <label className="field-label" htmlFor="rep-title">Judul Singkat Laporan (Opsional)</label>
      <input className="input" id="rep-title" name="title" minLength={5} maxLength={120}
        value={fields.title} onChange={e => update({title: e.currentTarget.value})} placeholder="Contoh: Jalan berlubang cukup dalam depan SMPN 10"/>
      <span className="field-hint">Judul pribadi, 5–120 karakter. Kosongkan untuk memakai kategori dan kelurahan.</span>
    </div>
  </div>;
}

// The API has district and kelurahan, not true point coordinates. Never claim
// an exact distance to another report or assume a matching report is a duplicate.
function RelatedReports({fields}: {fields: Fields}) {
  const [result, setResult] = useState<Results | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    setFailed(false);
    api<Results>('reports?scope=all', {signal: request.signal})
      .then(data => {if (!request.signal.aborted) setResult(data);})
      .catch(() => {if (!request.signal.aborted) setFailed(true);});
    return () => request.abort();
  }, [attempt]);
  if (failed) return <p className="field-hint">Laporan serupa belum dapat diperiksa.{' '}
    <button type="button" className="prose-link" onClick={() => setAttempt(n => n + 1)}>Coba lagi</button></p>;
  const matches = (result?.items || []).filter(item =>
    item.category === fields.category && item.district === fields.district && item.kelurahan === fields.kelurahan &&
    ['diterima','diverifikasi','ditindaklanjuti','dialihkan'].includes(item.status));
  if (!matches.length) return null;
  return <div id="dup-warning-box">
    <div className="banner banner-warning rf-duplicates">
      <strong>Ada {matches.length} laporan aktif dalam kategori dan kelurahan yang sama.</strong>
      {matches.slice(0, 3).map(item => <div className="rf-match" key={item.id}>
        <span>{item.id} · {statusLabels[item.status]}</span>
        <a className="btn btn-outline btn-sm" href={'#laporan/' + item.id}>
          {item.mine || item.followed ? 'Lihat Laporan' : 'Lihat & Pantau'}
        </a>
      </div>)}
    </div>
  </div>;
}

function LocationStep({fields, update, home}: StepProps & {home: string}) {
  const district = fields.district;
  const pick = (d: string) => {
    if (d === district) return;
    const reset = district ? {point: undefined, rt: '', rw: '', address: ''} : {};
    update({...reset, district: d, kelurahan: ''});
  };
  return <div className="wiz-section">
    <div className="wilayah-pair-grid">
      <div className="field">
        <label className="field-label" htmlFor="rep-district">Kecamatan ({DISTRICTS.length} Kecamatan Semarang) *</label>
        <select className="select" id="rep-district" name="district" required value={district} onChange={e => pick(e.currentTarget.value)}>
          <option value="">Pilih kecamatan</option>
          {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rep-kelurahan">Kelurahan *</label>
        <select className="select" id="rep-kelurahan" name="kelurahan" required disabled={!district}
          value={fields.kelurahan} onChange={e => update({kelurahan: e.currentTarget.value})}>
          <option value="">Pilih kelurahan</option>
          {(SEMARANG_WILAYAH[district] || []).map((k: string) => <option key={k} value={k}>Kel. {k}</option>)}
        </select>
      </div>
    </div>
    <div className="field">
      <label className="field-label" htmlFor="rep-address">Nama Jalan / Patokan Lokasi *</label>
      <input className="input" id="rep-address" name="address" minLength={5} maxLength={300} required
        value={fields.address} placeholder="Contoh: Depan Halte Trans Semarang Jl. Pandanaran KM 2"
        onChange={e => update({address: e.currentTarget.value})}/>
    </div>
    <div className="field">
      <div className="wiz-map-head">
        <span className="field-label">Wilayah di Peta</span>
        {home && <button type="button" className="btn btn-outline btn-sm" disabled={district === home}
          onClick={() => pick(home)}>Gunakan Kecamatan Saya</button>}
      </div>
      <LocationPicker fields={fields} update={update}/>
      <span className="field-hint">Peta publik hanya menampilkan pusat kecamatan. Patokan dan koordinat disimpan bersama alamat terbatas.</span>
    </div>
    {fields.kelurahan && <RelatedReports fields={fields}/>}
  </div>;
}

function EvidenceStep({fields, update}: StepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [warning, setWarning] = useState('');
  const [preview, setPreview] = useState('');
  const latest = useRef(update);
  latest.current = update;
  useEffect(() => {
    if (!localExamples || fields.photo || fields.photoEdited) return;
    const c = new AbortController();
    examplePhoto(c.signal).then(photo => {
      if (photo && !c.signal.aborted) latest.current({photo, photoEdited:true});
    }).catch(() => { if (!c.signal.aborted) setWarning('Foto contoh tidak tersedia.'); });
    return () => c.abort();
  }, [fields.photo, fields.photoEdited]);
  useEffect(() => {
    if (!fields.photo) {setPreview(''); return;}
    const url = URL.createObjectURL(fields.photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [fields.photo]);

  function choose(file?: File) {
    if (!file) return;
    const error = photoError(file);
    setWarning(error);
    // A rejected replacement must never silently reattach an earlier file.
    update({photo: error ? undefined : file, photoEdited:true});
    input.current.value = '';
  }
  return <div className="wiz-section">
    <div className="field">
      <label className="field-label" htmlFor="rep-photo">Foto Kondisi Lapangan (Opsional)</label>
      <input ref={input} type="file" name="photo" id="rep-photo" accept="image/jpeg,image/png" hidden
        onChange={e => choose(e.currentTarget.files?.[0])}/>
      <div className={'wiz-dropzone' + (fields.photo ? ' has-photo' : '')} id="wiz-dropzone"
        onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); choose(e.dataTransfer.files[0]);}}>
        {fields.photo ? <div className="wiz-photo-preview">
          {preview && <img src={preview} alt="Pratinjau foto kondisi lapangan"/>}
          <div className="wiz-photo-meta">
            <strong>Foto siap dilampirkan</strong>
            <span>Metadata GPS dan kamera akan dihapus saat foto diproses di server.</span>
            <div className="rf-buttons">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current.click()}>Ganti Foto</button>
              <button type="button" className="btn btn-ghost btn-sm" id="btn-remove-photo"
                onClick={() => update({photo: undefined})}>Hapus Foto</button>
            </div>
          </div>
        </div> : <div className="wiz-dropzone-empty">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          <strong>Unggah foto kondisi lapangan</strong>
          <p>JPEG atau PNG hingga 5 MiB dan 13 megapiksel. Foto awal tidak tampil ke publik.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => input.current.click()}>Pilih Foto dari Perangkat</button>
        </div>}
      </div>
      {warning && <span role="alert" className="field-error">{warning} Foto tidak dilampirkan.</span>}
      <span className="field-hint">Hindari wajah warga, pelat kendaraan, nomor rumah, dan dokumen pribadi.</span>
    </div>
    <div className="field">
      <div className="wiz-map-head">
        <label className="field-label" htmlFor="rep-desc">Uraian Kondisi Lapangan *</label>
        <span className="field-hint tabular" id="desc-count">{fields.description.length}/1600</span>
      </div>
      <textarea className="textarea" name="description" id="rep-desc" rows={4} minLength={10} maxLength={1600} required
        placeholder="Contoh: Lubang selebar 40 cm di depan halte membuat pesepeda harus menghindar. Jangan tulis NIK, kontak, atau identitas pribadi."
        value={fields.description} onChange={e => update({description: e.currentTarget.value})}/>
    </div>
  </div>;
}

function ReviewStep({fields, jump}: {fields: Fields; jump: (step: number) => void}) {
  function edit(step: number, label: string) {
    return <div className="wiz-review-head">
      <h3>{step}. {label}</h3>
      <button type="button" className="prose-link" data-jump-step={step} onClick={() => jump(step)}>Ubah</button>
    </div>;
  }
  return <div className="wiz-section">
    {fields.urgency === 'kritis' && <Emergency/>}
    <div className="wiz-review-group">
      {edit(1, 'Kategori & Urgensi')}
      <dl className="wiz-review-dl">
        <div><dt>Kategori</dt><dd>{categoryLabels[fields.category]}</dd></div>
        <div><dt>Urgensi</dt><dd>{urgencyLabels[fields.urgency]}</dd></div>
        <div><dt>Judul pribadi</dt><dd>{titleFor(fields)}</dd></div>
      </dl>
    </div>
    <div className="wiz-review-group">
      {edit(2, 'Lokasi Wilayah')}
      <dl className="wiz-review-dl">
        <div><dt>Wilayah</dt><dd>Kel. {fields.kelurahan}, {fields.district}</dd></div>
        <div><dt>Patokan / Alamat</dt><dd>{privateAddress(fields)}</dd></div>
      </dl>
    </div>
    <div className="wiz-review-group">
      {edit(3, 'Bukti Foto & Uraian')}
      <dl className="wiz-review-dl">
        <div><dt>Foto Bukti</dt><dd>{fields.photo ? 'Terlampir (terbatas)' : 'Tidak dilampirkan'}</dd></div>
        <div><dt>Uraian</dt><dd className="rf-lines">{fields.description.trim()}</dd></div>
      </dl>
    </div>
    <label className="acct-check-consent" htmlFor="rep-consent">
      <input type="checkbox" id="rep-consent" required/>
      <span>Saya sudah memeriksa isi laporan dan menyetujui pengiriman ke CIVORA.</span>
    </label>
    <div className="banner banner-info rf-disclosure" role="note">
      <div><strong>Bukan pengaduan resmi.</strong> Gunakan data fiktif untuk pengujian. Publik melihat kategori, kelurahan,
        kecamatan, urgensi, status, dan bukti Tuntas. Judul asli, patokan, uraian, serta foto awal hanya untuk pelapor
        dan tim yang berwenang. Batas pengiriman: 12 laporan per jam.</div>
    </div>
  </div>;
}

export function Create({user}: {user: LiveUser}) {
  const {draft, save, clear, busy, setBusy} = useReportDraft();
  const home = chooseDistrict(user);
  const {fields, step} = draft || {step: 1, fields: {
    category: 'jalan', urgency: 'normal', title: sample('Aspal berlubang di jalur pesepeda'),
    district: sample('Kec. Semarang Tengah') || home, kelurahan: sample('Pekunden'),
    address: sample('Depan halte di Jalan Pandanaran'),
    description: sample('Lubang selebar 40 cm tergenang saat hujan dan menyulitkan pesepeda.'),
  } as Fields};
  const [modal, setModal] = useState<'send' | 'draft' | 'discard' | null>(null);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  function update(changes: Partial<Fields>) {
    save({step, fields: {...fields, ...changes}});
    setError('');
  }
  function jump(next: number) {
    save({step: next, fields});
    setError('');
    heading.current.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
  function invalid(id: string, message: string) {
    setError(message);
    document.getElementById(id)?.focus();
  }
  function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (step === 1 && fields.title.trim() && sizeOf(fields.title) < 5)
      return invalid('rep-title', 'Tulis minimal 5 karakter atau kosongkan untuk membuat judul otomatis.');
    if (step === 2) {
      if (!fields.district) return invalid('rep-district', 'Pilih kecamatan tempat kejadian.');
      if (!SEMARANG_WILAYAH[fields.district]?.includes(fields.kelurahan))
        return invalid('rep-kelurahan', 'Pilih kelurahan di kecamatan tersebut.');
      if (sizeOf(fields.address) < 5) return invalid('rep-address', 'Tuliskan nama jalan atau patokan lokasi minimal 5 karakter.');
      if (sizeOf(privateAddress(fields)) > 300) return invalid('rep-address', 'Ringkas patokan agar alamat termasuk koordinat maksimal 300 karakter.');
    }
    if (step === 3 && sizeOf(fields.description) < 10)
      return invalid('rep-desc', 'Uraikan kondisi lapangan minimal 10 karakter.');
    if (step < 4) return jump(step + 1);
    if (!e.currentTarget.querySelector<HTMLInputElement>('#rep-consent')?.checked)
      return invalid('rep-consent', 'Centang persetujuan sebelum mengirim laporan.');
    setError('');
    setModal('send');
  }

  async function send() {
    if (busy || step !== 4 || modal !== 'send') return;
    const form = new FormData();
    form.set('title', titleFor(fields));
    form.set('address', privateAddress(fields));
    for (const key of ['category','urgency','district','kelurahan','description'] as const)
      form.set(key, fields[key].trim());
    if (fields.photo) form.set('photo', fields.photo);
    setBusy(true);
    try {
      const result = await api<ReportDetail>('reports', {method: 'POST', body: form});
      clear();
      refresh();
      // If the resident has already left the wizard, do not hijack the new page.
      if (location.hash.split('?')[0] === '#lapor') location.hash = 'laporan/' + result.report.id;
    } catch (e) {
      setError(errorMessage(e));
      setModal(null);
    } finally {
      setBusy(false);
    }
  }

  if (busy && modal !== 'send') return <div className="container wiz-container"><p role="status">Laporan sedang dikirim…</p></div>;
  return <div className="container wiz-container rf-wizard">
    <header className="wiz-header">
      <div className="wiz-header-top">
        <span className="wiz-step-kicker tabular">Langkah {step} dari 4</span>
        <button type="button" className="tag-subtle" id="wiz-draft-status" onClick={() => setModal('draft')}>
          {draft ? 'Draf tersimpan di tab ini' : 'Draf sementara di tab ini'}
        </button>
      </div>
      <h1 ref={heading} tabIndex={-1}>Buat Laporan Warga</h1>
      <p aria-live="polite">{steps[step - 1].title}</p>
    </header>
    <nav className="wiz-stepper" aria-label="Tahapan formulir laporan">
      {steps.map((item, index) => {
        const n = index + 1;
        return <button key={n} type="button" className={'wiz-step-item' + (n === step ? ' is-current' : n < step ? ' is-done' : '')}
          data-step-nav={n} disabled={n > step} aria-current={n === step ? 'step' : undefined}
          onClick={() => {if (n < step) jump(n);}}>
          <span className="wiz-step-num tabular">{n < step ? '✓' : n}</span>
          <span className="wiz-step-lbl">{item.label}</span>
        </button>;
      })}
    </nav>
    {step === 1 && <Emergency/>}
    <form key={step} id="report-create" className="wiz-card" method="post" encType="multipart/form-data"
      autoComplete="off" noValidate onSubmit={next}>
      {step === 1 && <ProblemStep fields={fields} update={update}/>}
      {step === 2 && <LocationStep fields={fields} update={update} home={home}/>}
      {step === 3 && <EvidenceStep fields={fields} update={update}/>}
      {step === 4 && <ReviewStep fields={fields} jump={jump}/>}
      {error && <div className="banner banner-danger rf-error" role="alert">{error}</div>}
      <div className="wiz-footer">
        <div className="wiz-footer-left">
          {step > 1
            ? <button type="button" className="btn btn-outline" id="wiz-prev" onClick={() => jump(step - 1)}>Sebelumnya</button>
            : <button type="button" className="btn btn-ghost" id="btn-save-draft"
                onClick={() => {save({step, fields}); setModal('draft');}}>Simpan Draf</button>}
        </div>
        <div className="wiz-footer-right">
          {step < 4
            ? <button type="submit" className="btn btn-primary" id="wiz-next">Lanjut ke {steps[step].label}</button>
            : <button type="submit" className="btn btn-action" disabled={busy}>Kirim Laporan ke CIVORA</button>}
        </div>
      </div>
    </form>
    {modal === 'send' && <ReportModal title="Konfirmasi Kirim Laporan" subtitle="Periksa kembali ringkasan laporan."
      busy={busy} dismiss={() => setModal(null)}>
      <div className="wiz-review-group">
        <strong>{categoryLabels[fields.category]} · Urgensi {urgencyLabels[fields.urgency]}</strong>
        <p>{titleFor(fields)}</p><p>{privateAddress(fields)}, Kel. {fields.kelurahan}, {fields.district}</p>
      </div>
      <p>Laporan akan masuk ke antrean verifikasi CIVORA, bukan ke kanal resmi pemerintah.</p>
      <div className="rf-buttons">
        <button type="button" className="btn btn-outline" id="confirm-cancel" disabled={busy} onClick={() => setModal(null)}>Periksa Ulang</button>
        <button type="button" className="btn btn-primary" id="confirm-ok" disabled={busy} onClick={send}>{busy ? 'Mengirim…' : 'Ya, Kirim Laporan'}</button>
      </div>
    </ReportModal>}
    {modal === 'draft' && <ReportModal title="Draf sementara" subtitle="Hanya di tab ini" dismiss={() => setModal(null)}>
      <p>Isian dan foto tetap ada saat Anda berpindah halaman di CIVORA. Draf hilang jika Anda memuat ulang atau menutup tab, keluar dari akun, atau mengirim laporan.</p>
      <div className="rf-buttons">
        {draft && <button type="button" className="btn btn-danger-outline" onClick={() => setModal('discard')}>Hapus Draf</button>}
        <button type="button" className="btn btn-primary" onClick={() => setModal(null)}>Lanjut Menulis</button>
      </div>
    </ReportModal>}
    {modal === 'discard' && <ReportModal title="Hapus draf?" subtitle="Isian dan foto ini tidak bisa dikembalikan." dismiss={() => setModal(null)}>
      <div className="rf-buttons">
        <button type="button" className="btn btn-outline" onClick={() => setModal(null)}>Batal</button>
        <button type="button" className="btn btn-danger-solid" onClick={() => {clear(); setError(''); setModal(null); window.scrollTo(0, 0);}}>Ya, Hapus Draf</button>
      </div>
    </ReportModal>}
  </div>;
}
