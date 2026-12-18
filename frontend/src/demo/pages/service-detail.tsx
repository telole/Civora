import { useRef, useState, type FormEvent } from "react";
import { renderMarkup } from "../renderMarkup";
import { submitDemoTicket, ticketUrl } from "../service-workflow";
import type { Service } from "./services";

interface Application {
  name: string;
  district: string;
  kelurahan: string;
  note: string;
}

function applyForService(service: Service, { name, district, kelurahan, note }: Application) {
  const area = `${kelurahan ? `Kel. ${kelurahan}, ` : ""}${district}`;
  requireLoginOrRun("mengajukan permohonan layanan", () => {
    openConfirmModal({
      title: "Simpan pengajuan simulasi?",
      subtitle: `${service.title} · ${service.agency}`,
      message: "Tiket demo hanya disimpan di browser ini. Tidak ada data yang dikirim ke instansi, dan tiket ini bukan nomor resmi.",
      detailLabel: `Pemohon: ${name} (${area})`,
      detailText: note,
      confirmLabel: "Ya, Simpan Simulasi",
      confirmClass: "btn-primary",
      onConfirm: () => {
        const ticket = submitDemoTicket(service, `${note} (${area})`, district, kelurahan);
        if (!ticket) { showToast("Pengajuan simulasi tidak dapat disimpan."); return; }
        updateChrome();
        showToast("Tiket demo disimpan di browser ini.");
        ui.akunTab = "layanan";
        navigate(ticketUrl(ticket.id));
      },
    });
  });
}

function ApplicationForm({ service, districts }: { service: Service; districts: string[] }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const nameError = useRef<HTMLSpanElement>(null);
  const noteError = useRef<HTMLSpanElement>(null);
  const kelurahanRef = useRef<HTMLSelectElement>(null);
  const [district, setDistrict] = useState(districts[0]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nameRef.current!.value.trim();
    const note = noteRef.current!.value.trim();
    const kelurahan = kelurahanRef.current?.value || "";
    const nameMessage = name.length < 2 ? "Nama pemohon wajib diisi (min. 2 karakter)." : "";
    const noteMessage = note.length < 10 ? "Tuliskan rincian keperluan minimal 10 karakter." : "";
    setFieldError(nameRef.current!, nameError.current!, nameMessage);
    setFieldError(noteRef.current!, noteError.current!, noteMessage);
    if (!nameMessage && !noteMessage) applyForService(service, { name, district, kelurahan, note });
  }

  return (
    <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Simulasi pengajuan (opsional)</h2></div>
      <div className="panel-pad">
        <p style={{ marginBottom: 12 }}>Untuk pengajuan sungguhan, buka situs resmi instansi di atas. Gunakan nama dan rincian fiktif di sini; jangan masukkan NIK, data kesehatan, atau dokumen pribadi.</p>
        <form id="svc-apply-form" className="field" style={{ gap: 12 }} noValidate onSubmit={submit}>
          <div className="field">
            <label className="field-label" htmlFor="svc-name">Nama contoh pemohon</label>
            <input ref={nameRef} className="input" id="svc-name" defaultValue="Warga Taman Kota" required placeholder="Misalnya: Warga Demo" />
            <span ref={nameError} className="field-error" id="err-svc-name" hidden />
          </div>
          <div className="wilayah-pair-grid">
            <div className="field">
              <label className="field-label" htmlFor="svc-district">Kecamatan Domisili</label>
              <select className="select" id="svc-district" value={district} onChange={(event) => setDistrict(event.currentTarget.value)}>
                {districts.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="svc-kelurahan">Kelurahan Domisili</label>
              <select key={district} ref={kelurahanRef} className="select" id="svc-kelurahan">
                {getKelurahanList(district).map((name) => <option key={name} value={name}>{`Kel. ${name}`}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="svc-note">Rincian Keperluan Pengajuan</label>
            <textarea ref={noteRef} className="textarea" id="svc-note" defaultValue={`Mohon informasi syarat dan jadwal hari Jumat untuk ${service.title}.`} required placeholder="Contoh: Bagaimana cara mengecek jadwal pelayanan hari Jumat?" />
            <span ref={noteError} className="field-error" id="err-svc-note" hidden />
          </div>
          <button type="submit" className="btn btn-primary">Simpan Pengajuan Demo</button>
        </form>
      </div>
    </section>
  );
}

function ServiceDescription({ service }: { service: Service }) {
  const isDigital = service.type === "formulir_digital";
  return (
    <article className="panel">
      {service.illustration && (
        <div style={{ aspectRatio: "16/7", background: "var(--surface-panel)", borderBottom: "1px solid var(--border)", overflow: "hidden" }}>
          <img src={service.illustration} alt={service.title} width="720" height="315" fetchPriority="high"
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      )}
      <div className="panel-pad">
        <div className="ledger-top" style={{ marginBottom: 8 }}>
          <span className={`badge ${isDigital ? "badge-tuntas" : "badge-diverifikasi"}`}>{service.typeLabel}</span>
          <span className="tag-subtle">{service.agency}</span>
        </div>
        <h1 style={{ marginBottom: 10 }}>{service.title}</h1>
        <p style={{ marginBottom: 16 }}>{service.summary}</p>
        <h2 style={{ fontSize: "var(--text-md)", marginBottom: 8 }}>Contoh dokumen untuk portal resmi</h2>
        <ul style={{ margin: "0 0 16px 18px", padding: 0, color: "var(--ink-700)", fontSize: "var(--text-sm)", display: "flex", flexDirection: "column", gap: 6 }}>
          {service.requirements.map((req) => <li key={req}>{req}</li>)}
        </ul>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, borderTop: "1px solid var(--border-hairline)", paddingTop: 12, fontSize: "var(--text-xs)" }}>
          <p>Periksa persyaratan terbaru, biaya, jam dan waktu penyelesaian pada situs resmi instansi.</p>
        </div>
        {service.officialUrl && (
          <div className="svc-official-box">
            <div>
              <strong>{`Portal Resmi ${service.agency}`}</strong>{" "}
              <div className="tag-subtle" style={{ fontSize: 12 }}>{service.officialUrl}</div>
            </div>
            <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">{isDigital ? "Ajukan melalui situs resmi (tab baru)" : "Buka situs resmi instansi (tab baru)"}</a>
          </div>
        )}
      </div>
    </article>
  );
}

function ServiceDetailView({ service, districts }: { service: Service; districts: string[] }) {
  const user = getUser();
  const isStaffOnly = user.role === "petugas" || user.role === "admin";

  function copyAddress() {
    navigator.clipboard?.writeText(service.loketAddress).catch(() => {});
    showToast("Alamat loket disalin ke papan klip.");
  }

  return (
    <div className="container">
      <nav aria-label="Breadcrumb" style={{ marginBottom: 14, fontSize: "var(--text-xs)", display: "flex", gap: 8, alignItems: "center" }}>
        <a href="#layanan" className="prose-link">Layanan Harian</a>
        <span aria-hidden="true">/</span>
        <span>{service.category}</span>
      </nav>
      <div className="grid-12">
        <div className="col-7" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <ServiceDescription service={service} />
          {service.type === "formulir_digital" ? (
            isStaffOnly ? (
              <div className="banner banner-info">
                <div>
                  <strong>Khusus Akun Warga &amp; Komunitas:</strong> Anda sedang aktif sebagai <strong>{user.shortRole}</strong>. {user.role === "petugas" ? <>Periksa simulasi pengajuan unit Anda di <a href="#tugas" className="prose-link" id="svc-go-queue" onClick={() => { ui.akunTab = "layanan"; }}>Ruang Kerja Layanan</a>.</> : "Hanya petugas unit layanan yang memproses tiket simulasi."}
                </div>
              </div>
            ) : <ApplicationForm service={service} districts={districts} />
          ) : (
            <div className="banner banner-info">
              <div><strong>Pelayanan Tatap Muka di Loket:</strong> Siapkan dokumen persyaratan di atas dan kunjungi loket resmi {service.agency} sesuai titik peta.</div>
            </div>
          )}
        </div>
        <aside className="col-5 sticky-col">
          <section className="panel">
            <div className="panel-head"><h2 className="panel-title">Titik Loket Resmi</h2></div>
            <div style={{ height: 220, borderBottom: "1px solid var(--border)" }}><div id="service-map" /></div>
            <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ fontSize: "var(--text-sm)" }}>{service.loketAddress}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {service.officialUrl && (
                  <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-block">
                    {`Buka Web Resmi ${service.officialDomain || "Instansi"}`}
                  </a>
                )}
                <button type="button" className="btn btn-outline btn-block" id="btn-copy-loket" onClick={copyAddress}>Salin Alamat Loket</button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function renderServiceDetailView(_main: HTMLElement, slug: string) {
  const service = DATA.SERVICES.find((item) => item.slug === slug);
  if (!service) {
    window.location.hash = "#layanan";
    return;
  }

  renderMarkup(<ServiceDetailView key={slug} service={service} districts={DATA.DISTRICTS} />);
  const coordinates: [number, number] = [service.lat, service.lng];
  const map = createLeafletMap("service-map", coordinates, 15, "standard");
  if (map) {
    window.L.marker(coordinates, { icon: createPinIcon("diverifikasi") }).addTo(map);
  }
}
