import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import type { LatLng, LatLngTuple, Map as LeafletMap, Marker } from "leaflet";
import { browserStorage } from "../browser-storage";
import { parseMarkup, renderMarkup } from "../renderMarkup";

interface Draft {
  lat: number;
  lng: number;
  district: string;
  kelurahan: string;
  address: string;
  category: string;
  urgency: string;
  title: string;
  description: string;
  photoDataUrl: string;
}
interface StepProps {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
}
type RateLimit = { day: string; users: Record<string, { count: number; lastAt: number }> };

let wizardStep = 1;
const STEPS = [
  { n: 1, label: "Masalah", title: "Pilih Jenis Masalah & Urgensi" },
  { n: 2, label: "Wilayah & Peta", title: "Tentukan Kecamatan, Kelurahan & Titik Lokasi" },
  { n: 3, label: "Bukti & Detail", title: "Unggah Foto & Uraikan Kondisi Lapangan" },
  { n: 4, label: "Tinjau & Kirim", title: "Periksa Kelengkapan Formulir Laporan" }
];

function readDraft(): Draft {
  let rawSaved: Partial<Draft> | null = null;
  try { rawSaved = JSON.parse(browserStorage.getItem(DRAFT_KEY) || "null"); } catch (_) {}
  const defaultDistrict = (rawSaved && DATA.SEMARANG_WILAYAH[rawSaved.district]) ? rawSaved.district : "Kec. Semarang Tengah";
  const defaultKels = getKelurahanList(defaultDistrict);
  const defaultKelurahan = (rawSaved && defaultKels.includes(rawSaved.kelurahan)) ? rawSaved.kelurahan : (defaultKels[0] || "");

  return {
    lat: (rawSaved && Number.isFinite(rawSaved.lat)) ? rawSaved.lat : -6.9904,
    lng: (rawSaved && Number.isFinite(rawSaved.lng)) ? rawSaved.lng : 110.4229,
    district: defaultDistrict,
    kelurahan: defaultKelurahan,
    address: (rawSaved && rawSaved.address) ? rawSaved.address : "",
    category: (rawSaved && rawSaved.category) ? rawSaved.category : "jalan",
    urgency: (rawSaved && rawSaved.urgency) ? rawSaved.urgency : "normal",
    title: (rawSaved && rawSaved.title) ? rawSaved.title : "",
    description: (rawSaved && rawSaved.description) ? rawSaved.description : "",
    photoDataUrl: (rawSaved && rawSaved.photoDataUrl) ? rawSaved.photoDataUrl : ""
  };
}

function submitDraft(draftState: Draft) {
  requireLoginOrRun("mengirim laporan baru", () => {
    const curUser = getUser();
    const RATE_KEY = "civora_report_rate_limit_v1";
    const COOLDOWN_MS = 60 * 1000;
    const DAILY_LIMIT = 3;
    const todayKey = new Date().toISOString().slice(0, 10);
    let rl: RateLimit = { day: todayKey, users: {} };
    try {
      const rawRl = JSON.parse(browserStorage.getItem(RATE_KEY) || "null");
      if (rawRl && rawRl.day === todayKey && rawRl.users) rl = rawRl;
    } catch (_) {}
    const uRl = rl.users[curUser.id] || { count: 0, lastAt: 0 };
    const elapsed = Date.now() - (uRl.lastAt || 0);
    if (uRl.lastAt && elapsed < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
      showToast(`Tunggu ${waitSec} detik sebelum mengirim laporan berikutnya untuk mencegah spam.`, "info");
      return;
    }
    if ((uRl.count || 0) >= DAILY_LIMIT) {
      showToast(`Batas demo tercapai: maksimal ${DAILY_LIMIT} laporan baru per hari untuk akun ini.`, "info");
      return;
    }

    const catObj = getCategory(draftState.category);
    const urgLabel = draftState.urgency === "kritis" ? "Kritis" : draftState.urgency === "tinggi" ? "Tinggi" : "Normal";
    const computedTitle = draftState.title.trim() || `${catObj.label} di ${draftState.address.trim().slice(0, 48)}`;
    const addrClean = draftState.address.trim();
    const addrParts = [addrClean];
    if (draftState.kelurahan && !addrClean.toLowerCase().includes(draftState.kelurahan.toLowerCase())) {
      addrParts.push(`Kel. ${draftState.kelurahan}`);
    }
    if (draftState.district && !addrClean.toLowerCase().includes(draftState.district.toLowerCase())) {
      addrParts.push(draftState.district);
    }
    const fullAddress = addrParts.join(", ");

    openConfirmModal({
      title: "Konfirmasi Kirim Laporan Demo",
      subtitle: "Periksa kembali ringkasan sebelum laporan masuk ke antrean verifikasi demo.",
      detailLabel: `${catObj.label} · Urgensi ${urgLabel}`,
      detailText: `${computedTitle} — ${fullAddress}`,
      message: "Laporan berstatus Diterima dalam simulasi. Data hanya tersimpan di peramban ini dan tidak dikirim ke dinas atau kanal pengaduan resmi.",
      confirmLabel: "Ya, Kirim Laporan Demo",
      cancelLabel: "Periksa Ulang",
      confirmClass: "btn-primary",
      onConfirm: () => {
        const nextNum = String(state.reports.length + 1).padStart(3, "0");
        const newId = `CVR-${nextNum}`;
        const t = nowLabel();
        const newReport = {
          id: newId,
          title: computedTitle,
          category: draftState.category,
          urgency: draftState.urgency || "normal",
          status: "diterima",
          district: draftState.district,
          kelurahan: draftState.kelurahan,
          address: fullAddress,
          lat: draftState.lat,
          lng: draftState.lng,
          createdAt: t,
          updatedAt: t,
          description: draftState.description.trim(),
          reporterId: curUser.id,
          reporterPublicLabel: "Pelapor Terverifikasi (Identitas Dilindungi)",
          assignedTo: catObj.defaultAgency,
          verifierId: null,
          closerId: null,
          followers: 0,
          beforePhoto: draftState.photoDataUrl || null,
          afterPhoto: null,
          transferCount: 0,
          isOverdue: false,
          escalatedToAdmin: false,
          mergedInto: null,
          previousStatus: null,
          rejectReason: null,
          appealStatus: "none",
          appealReason: null,
          timeline: [
            {
              at: t,
              status: "diterima",
              actor: "Sistem CIVORA",
              note: `Laporan masuk dari warga di Kel. ${draftState.kelurahan}, ${draftState.district} (identitas dilindungi, EXIF dibersihkan otomatis).`
            }
          ]
        };
        state.reports.unshift(newReport);
        rl.users[curUser.id] = { count: (uRl.count || 0) + 1, lastAt: Date.now() };
        try { browserStorage.setItem(RATE_KEY, JSON.stringify(rl)); } catch (_) {}
        addAudit(`Warga mengirim laporan baru ${newId} (Kel. ${draftState.kelurahan}, ${draftState.district}).`);
        addNotification(`Laporan ${newId} di Kel. ${draftState.kelurahan}, ${draftState.district} diterima dan menunggu verifikasi.`, `#laporan/${newId}`);
        saveState();
        updateChrome();
        clearDraft();
        wizardStep = 1;
        showToast(`Laporan ${newId} tersimpan dalam demo.`, "success");
        window.location.hash = `#laporan/${newId}`;
      }
    });
  });
}

function NearbyDuplicates({ draft }: { draft: Draft }) {
  const activeKeys = new Set(["diterima", "diverifikasi", "ditindaklanjuti", "dialihkan"]);
  const nearby = state.reports
    .filter(r => activeKeys.has(toStatusKey(r.status)) && r.category === draft.category && distM(draft, r) <= 350)
    .map(report => ({ report, meters: Math.round(distM(draft, report)) }))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 3);

  function follow(id: string) {
    const nr = findReport(id);
    if (!nr) return;
    requireLoginOrRun("mengikuti laporan yang sudah ada", () => {
      setReportFollowed(nr, true);
      saveState();
      showToast(nr.reporterId === getUser().id ? `${id} sudah ada di Laporan Saya.` : `Anda mengikuti ${id}. Tidak perlu mengirim laporan ganda.`);
      window.location.hash = `#laporan/${id}`;
    });
  }

  return (
    <div id="dup-warning-box">
      {nearby.length > 0 && (
        <div className="banner banner-warning" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <strong>Ditemukan {nearby.length} laporan aktif serupa (≤ 350 m, kategori sama):</strong>
          {nearby.map(({ report: nr, meters }) => (
            <div key={nr.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 6, borderTop: "1px solid rgba(180,83,9,0.2)" }}>
              <div style={{ minWidth: 0, flex: 1, fontSize: 13 }}>
                <strong>{nr.id}</strong> (~{meters} m) &middot; {nr.title}{" "}
                <span className="tag-subtle">({DATA.STATUS_META[toStatusKey(nr.status)]?.label || nr.status})</span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-outline btn-sm" data-follow-dup={nr.id} onClick={() => follow(nr.id)}>Ikuti Laporan Ini</button>
                <a href={`#laporan/${nr.id}`} className="btn btn-ghost btn-sm">Lihat</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProblemStep({ draft, update }: StepProps) {
  return (
    <div className="wiz-section">
      <div className="field">
        <span className="field-label" id="cat-group-lbl">Kategori Permasalahan Lapangan *</span>
        <div className="wiz-cat-grid" role="radiogroup" aria-labelledby="cat-group-lbl">
          {DATA.CATEGORIES.map(c => {
            const active = draft.category === c.id;
            return (
              <button key={c.id} type="button" className={`wiz-cat-card ${active ? "is-active" : ""}`}
                data-cat={c.id} role="radio" aria-checked={active} onClick={() => update({ category: c.id })}>
                <span className="wiz-cat-ico" style={{ color: c.color }} aria-hidden="true">{parseMarkup(getCategoryIcon(c.id, 20))}</span>
                <span className="wiz-cat-copy">
                  <strong>{c.label}</strong>{" "}
                  <small>{c.defaultAgency}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rep-urgency">Tingkat Urgensi Lapangan *</label>
        <select className="select" id="rep-urgency" value={draft.urgency} onChange={e => update({ urgency: e.currentTarget.value })}>
          <option value="normal">Normal — keluhan rutin fasilitas atau kebersihan</option>{" "}
          <option value="tinggi">Tinggi — mengganggu kelancaran akses harian warga</option>{" "}
          <option value="kritis">Kritis — membahayakan keselamatan langsung (pin merah berkedip)</option>
        </select>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rep-title">Judul Singkat Laporan (Opsional)</label>
        <input className="input" id="rep-title" maxLength={90} value={draft.title} onChange={e => update({ title: e.currentTarget.value })} placeholder="Contoh: Jalan berlubang cukup dalam depan SMPN 10" />
        <span className="field-hint">Boleh dikosongkan — sistem akan membuat judul otomatis dari kategori dan lokasi Anda.</span>
      </div>
    </div>
  );
}

function LocationStep({ draft, update }: StepProps) {
  const picker = useRef<{ map: LeafletMap; marker: Marker } | null>(null);
  const kels = getKelurahanList(draft.district);

  useLayoutEffect(() => {
    const map = createLeafletMap("picker-map", [draft.lat, draft.lng], 14, "standard");
    if (!map) return;
    state.reports
      .filter(r => r.status !== "ditolak" && r.status !== "digabung")
      .forEach(r => {
        window.L.marker([r.lat, r.lng], { icon: createPinIcon(r, true) })
          .addTo(map)
          .bindPopup(`<div style="max-width:200px; font-family:var(--font-sans);"><strong>${esc(r.id)}</strong><br/>${esc(r.title)}</div>`);
      });
    const marker = window.L.marker([draft.lat, draft.lng], {
      draggable: true,
      zIndexOffset: 500,
      icon: createPinIcon({ category: draft.category, status: "diterima", urgency: draft.urgency || "normal" }),
    }).addTo(map);
    picker.current = { map, marker };
    map.once("unload", () => { picker.current = null; });
    const move = ({ lat, lng }: LatLng) => update({ lat, lng });
    marker.on("dragend", () => move(marker.getLatLng()));
    map.on("click", e => { marker.setLatLng(e.latlng); move(e.latlng); });
    return () => {
      // Navigation also cleans up all maps when leaving the wizard entirely.
      if (picker.current?.map === map) map.remove();
      picker.current = null;
    };
  }, []);

  function centerMap(point: LatLngTuple, zoom: number) {
    picker.current?.marker.setLatLng(point);
    picker.current?.map.setView(point, zoom);
  }

  function selectDistrict(district: string) {
    const kelurahan = getKelurahanList(district)[0] || "";
    const center = DATA.DISTRICT_CENTERS?.[district];
    if (center) {
      centerMap([center[0], center[1]], 14);
      update({ district, kelurahan, lat: center[0], lng: center[1] });
    } else {
      update({ district, kelurahan });
    }
  }

  function locate() {
    const applyLoc = (lat: number, lng: number, message: string) => {
      centerMap([lat, lng], 16);
      update({ lat, lng });
      showToast(message);
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => applyLoc(pos.coords.latitude, pos.coords.longitude, "Titik peta dipusatkan ke lokasi perangkat Anda."),
        () => applyLoc(-6.9904, 110.4229, "Akses GPS belum diizinkan; dipusatkan ke Simpang Lima.")
      );
    } else {
      applyLoc(-6.9904, 110.4229, "Dipusatkan ke titik referensi Simpang Lima.");
    }
  }

  return (
    <div className="wiz-section">
      <div className="wilayah-pair-grid">
        <div className="field">
          <label className="field-label" htmlFor="rep-district">Kecamatan (16 Kecamatan Semarang) *</label>
          <select className="select" id="rep-district" required value={draft.district} onChange={e => selectDistrict(e.currentTarget.value)}>
            {DATA.DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="rep-kelurahan">Kelurahan *</label>
          <select className="select" id="rep-kelurahan" required value={draft.kelurahan} onChange={e => update({ kelurahan: e.currentTarget.value })}>
            {kels.map(k => <option key={k} value={k}>Kel. {k}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rep-address">Nama Jalan / Patokan Lokasi *</label>
        <input className="input" id="rep-address" required value={draft.address} placeholder="Contoh: Depan Halte Trans Semarang Jl. Pandanaran KM 2" onChange={e => {
          setFieldError(e.currentTarget, document.getElementById("err-address"), "");
          update({ address: e.currentTarget.value });
        }} />
        <span className="field-error" id="err-address" hidden />
      </div>
      <div className="field">
        <div className="wiz-map-head">
          <span className="field-label" style={{ margin: 0 }}>Titik Lokasi di Peta</span>
          <button type="button" className="btn btn-outline btn-sm" id="btn-browser-gps" onClick={locate}>Gunakan Lokasi GPS Saya</button>
        </div>
        <div className="wiz-map-frame"><div id="picker-map" /></div>
        <span className="field-hint">Ketuk peta atau geser pin untuk menandai lokasi tepat masalah. Memilih kecamatan otomatis memindahkan peta ke wilayah tersebut.</span>
      </div>
      <NearbyDuplicates draft={draft} />
    </div>
  );
}

function EvidenceStep({ draft, update }: StepProps) {
  const hasPhoto = Boolean(draft.photoDataUrl);
  async function uploadPhoto(file?: File) {
    if (!file) return;
    try {
      update({ photoDataUrl: await stripExifAndCompress(file) });
      showToast("Foto dikompresi & metadata EXIF dihapus.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    }
  }
  return (
    <div className="wiz-section">
      <div className="field">
        <span className="field-label">Foto Kondisi Lapangan</span>
        <input key={draft.photoDataUrl} type="file" id="rep-photo" accept="image/*" className="sr-only" onChange={e => void uploadPhoto(e.currentTarget.files?.[0])} />
        <div className={`wiz-dropzone ${hasPhoto ? "has-photo" : ""}`} id="wiz-dropzone">
          {hasPhoto ? (
            <div className="wiz-photo-preview">
              <img src={draft.photoDataUrl} alt="Pratinjau foto kondisi lapangan" />
              <div className="wiz-photo-meta">
                <strong>Foto siap dilampirkan</strong>
                <span>Metadata GPS &amp; kamera (EXIF) dibersihkan otomatis.</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  <label htmlFor="rep-photo" className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>Ganti Foto</label>
                  <button type="button" className="btn btn-ghost btn-sm" id="btn-remove-photo" onClick={() => update({ photoDataUrl: "" })}>Hapus Foto</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="wiz-dropzone-empty">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              <strong>Unggah foto kondisi lapangan</strong>
              <p>Format JPG/PNG. EXIF kamera &amp; GPS otomatis dihapus demi privasi.</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: 4 }}>
                <label htmlFor="rep-photo" className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>Pilih Foto dari Perangkat</label>
                <button type="button" className="btn btn-outline btn-sm" id="btn-sample-photo" onClick={() => update({ photoDataUrl: "assets/img/report-pju.jpg" })}>Pakai Foto Contoh</button>
              </div>
            </div>
          )}
        </div>
        <span className="field-hint">Hindari memotret wajah warga atau pelat nomor kendaraan dari jarak dekat.</span>
      </div>
      <div className="field">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <label className="field-label" htmlFor="rep-desc" style={{ margin: 0 }}>Uraian Kondisi Lapangan *</label>
          <span className="field-hint tabular" id="desc-count">{draft.description.length}/280</span>
        </div>
        <textarea className="textarea" id="rep-desc" rows={4} maxLength={280} required placeholder="Jelaskan kondisi, perkiraan ukuran kerusakan, dan dampaknya agar petugas membawa peralatan yang tepat." value={draft.description}
          onChange={e => {
            setFieldError(e.currentTarget, document.getElementById("err-desc"), "");
            update({ description: e.currentTarget.value });
          }} />
        <span className="field-error" id="err-desc" hidden />
      </div>
    </div>
  );
}

function ReviewStep({ draft, jump }: { draft: Draft; jump: (n: number) => void }) {
  const catObj = getCategory(draft.category);
  const urgLabel = draft.urgency === "kritis" ? "Kritis" : draft.urgency === "tinggi" ? "Tinggi" : "Normal";
  const computedTitle = draft.title.trim() || `${catObj.label} di ${draft.address.trim().slice(0, 48)}`;
  return (
    <div className="wiz-section">
      {draft.urgency === "kritis" && (
        <div className="wiz-emergency-note" role="alert">
          <strong>Urgensi Kritis:</strong> Jika ada bahaya langsung, hubungi <strong>{DATA.EMERGENCY_NUMBER}</strong>. Laporan ini hanya simulasi dan tidak mengirim bantuan.
        </div>
      )}
      <div className="wiz-review-group">
        <div className="wiz-review-head">
          <h3>1. Kategori &amp; Urgensi</h3>
          <button type="button" className="prose-link" data-jump-step="1" onClick={() => jump(1)}>Ubah</button>
        </div>
        <dl className="wiz-review-dl">
          <div><dt>Kategori</dt><dd>{catObj.label} ({catObj.defaultAgency})</dd></div>
          <div><dt>Urgensi</dt><dd>{urgLabel}</dd></div>
          <div><dt>Judul</dt><dd>{computedTitle}</dd></div>
        </dl>
      </div>
      <div className="wiz-review-group">
        <div className="wiz-review-head">
          <h3>2. Lokasi Wilayah</h3>
          <button type="button" className="prose-link" data-jump-step="2" onClick={() => jump(2)}>Ubah</button>
        </div>
        <dl className="wiz-review-dl">
          <div><dt>Wilayah</dt><dd>Kel. {draft.kelurahan}, {draft.district}</dd></div>
          <div><dt>Patokan / Alamat</dt><dd>{draft.address}</dd></div>
        </dl>
      </div>
      <div className="wiz-review-group">
        <div className="wiz-review-head">
          <h3>3. Bukti Foto &amp; Uraian</h3>
          <button type="button" className="prose-link" data-jump-step="3" onClick={() => jump(3)}>Ubah</button>
        </div>
        <dl className="wiz-review-dl">
          <div><dt>Foto Bukti</dt><dd>{draft.photoDataUrl ? draft.photoDataUrl.startsWith("assets/img/") ? "Foto contoh untuk simulasi" : "Terlampir (metadata EXIF dibersihkan)" : "Tidak dilampirkan"}</dd></div>
          <div><dt>Uraian</dt><dd>{draft.description}</dd></div>
        </dl>
      </div>
      <label className="acct-check-consent" htmlFor="rep-consent">
        <input type="checkbox" id="rep-consent" />
        <span>Saya menyatakan laporan ini benar sesuai kondisi lapangan dan dapat dipertanggungjawabkan.</span>
      </label>
      <span className="field-error" id="err-consent" hidden />
      <div className="banner banner-info" style={{ marginTop: 12, fontSize: "var(--text-xs)" }} role="note">
        <span><strong>Catatan jujur &amp; batas anti-spam:</strong> Ini simulasi: laporan berstatus <strong>Diterima</strong> dan masuk antrean verifikasi demo, bukan antrean dinas resmi. Untuk mencegah laporan iseng, versi demo menerapkan jeda <strong>60 detik</strong> antar kirim dan batas <strong>3 laporan/hari</strong> per akun di peramban ini. Karena ini mockup tanpa backend, batas tersebut hanya simulasi sisi klien; pada sistem produksi wajib ditegakkan di server bersama verifikasi OTP asli.</span>
      </div>
    </div>
  );
}

function ReportWizard() {
  const [step, setStep] = useState(() => Math.min(4, Math.max(1, wizardStep || 1)));
  const [draft, setDraft] = useState(readDraft);
  const current = useRef(draft);
  const [savedAt, setSavedAt] = useState("");

  function update(patch: Partial<Draft>) {
    // Map callbacks and async uploads must not overwrite more recent field edits.
    current.current = { ...current.current, ...patch };
    setDraft(current.current);
    saveDraft(current.current);
    setSavedAt("photoDataUrl" in patch ? "" : nowLabel().slice(11));
  }

  function jump(n: number) {
    wizardStep = n;
    setStep(n);
    setSavedAt("");
  }

  function invalid(field: string, message: string) {
    const input = document.getElementById(`rep-${field}`);
    setFieldError(input, document.getElementById(`err-${field}`), message);
    input?.focus();
  }

  function next() {
    if (step === 2 && draft.address.trim().length < 5) {
      invalid("address", "Tuliskan nama jalan atau patokan lokasi minimal 5 karakter.");
      return;
    }
    if (step === 3 && draft.description.trim().length < 10) {
      invalid("desc", "Uraikan kondisi lapangan minimal 10 karakter agar petugas mudah menindaklanjuti.");
      return;
    }
    saveDraft(current.current);
    jump(Math.min(4, step + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 4) return;
    const consent = document.querySelector<HTMLInputElement>("#rep-consent");
    if (!consent?.checked) {
      invalid("consent", "Centang pernyataan kebenaran laporan sebelum mengirim.");
      return;
    }
    setFieldError(consent, document.getElementById("err-consent"), "");
    submitDraft(current.current);
  }

  return (
    <div className="container wiz-container">
      <header className="wiz-header">
        <div className="wiz-header-top">
          <span className="wiz-step-kicker tabular">Langkah {step} dari 4</span>
          <span className="tag-subtle" id="wiz-draft-status">{savedAt ? `Draf tersimpan ${savedAt}` : "Draf otomatis aktif"}</span>
        </div>
        <h1>Buat Laporan Warga</h1>
        <p>{STEPS[step - 1].title}</p>
      </header>
      <nav className="wiz-stepper" aria-label="Tahapan formulir laporan">
        {STEPS.map(st => {
          const stateCls = st.n < step ? "is-done" : st.n === step ? "is-current" : "";
          return (
            <button key={st.n} type="button" className={`wiz-step-item ${stateCls}`} data-step-nav={st.n}
              disabled={st.n > step} aria-current={st.n === step ? "step" : "false"} onClick={() => { if (st.n < step) jump(st.n); }}>
              <span className="wiz-step-num tabular">{st.n < step ? "✓" : st.n}</span>{" "}
              <span className="wiz-step-lbl">{st.label}</span>
            </button>
          );
        })}
      </nav>
      {step === 1 && (
        <div className="wiz-emergency-note" role="alert">
          <strong>Darurat jiwa (kebakaran, medis, kecelakaan berat)?</strong> Hubungi langsung <strong>{DATA.EMERGENCY_NUMBER}</strong> tanpa menunggu antrean peta.
        </div>
      )}
      <form key={step} id="create-report-form" className="wiz-card" noValidate onSubmit={submit}>
        {step === 1 && <ProblemStep draft={draft} update={update} />}
        {step === 2 && <LocationStep draft={draft} update={update} />}
        {step === 3 && <EvidenceStep draft={draft} update={update} />}
        {step === 4 && <ReviewStep draft={draft} jump={jump} />}
        <div className="wiz-footer">
          <div className="wiz-footer-left">
            {step > 1
              ? <button type="button" className="btn btn-outline" id="wiz-prev" onClick={() => jump(step - 1)}>&larr; Sebelumnya</button>
              : <button type="button" className="btn btn-ghost" id="btn-save-draft" onClick={() => {
                  update({});
                  showToast("Draf laporan tersimpan di perangkat Anda.");
                }}>Simpan Draf</button>}
          </div>
          <div className="wiz-footer-right">
            {step < 4
              ? <button type="button" className="btn btn-primary" id="wiz-next" onClick={next}>Lanjut ke {STEPS[step].label} &rarr;</button>
              : <button type="submit" className="btn btn-action">Kirim Laporan Demo</button>}
          </div>
        </div>
      </form>
    </div>
  );
}

export function CreateReport() {
  const activeUser = getUser();
  const canReport = activeUser.role === "guest"
    ? getRbacValue("guest", "create_report") !== "Tidak"
    : canRoleByRbac(activeUser.role, "create_report");
  if (canReport) return <ReportWizard />;
  return (
    <div className="container">
      <div className="empty-state">
        <h1>Pembuatan Laporan Tidak Diaktifkan untuk Peran Ini</h1>
        <p>Anda sedang aktif sebagai <strong>{activeUser.shortRole}</strong>. Sesuai Matriks RBAC saat ini, peran ini tidak membuat laporan warga baru, namun tetap dapat memantau seluruh daftar laporan dan peta kota.</p>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "var(--s-2)", marginTop: "var(--s-3)" }}>
          <a href="#laporan" className="btn btn-primary">Lihat Daftar Laporan</a>
          <a href="#peta" className="btn btn-outline">Buka Peta Laporan</a>
        </div>
      </div>
    </div>
  );
}

export function renderCreateReportView(_main: HTMLElement) {
  renderMarkup(<CreateReport />);
}
