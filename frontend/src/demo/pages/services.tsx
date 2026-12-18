import { activeServiceQueue, myServiceTickets } from "../service-workflow";
import { renderMarkup } from "../renderMarkup";

export type Service = Dataset["SERVICES"][number];

type ServiceKind = PortalUI["serviceFilters"]["type"];

interface ServicesProps {
  services: Service[];
  query: string;
  filter: ServiceKind;
  ticketCount: number;
}

function ServiceActions({ service, digital = false }: { service: Service; digital?: boolean }) {
  return (
    <div className="svc-btn-pair">
      {service.officialUrl && (
        <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">Web Resmi (tab baru)</a>
      )}
      <a href={`#layanan/${service.slug}`} className="btn btn-primary btn-sm">
        {digital ? "Panduan & Simulasi" : "Syarat & Peta"}
      </a>
    </div>
  );
}

function DigitalServiceCard({ service }: { service: Service }) {
  const tickets = state.serviceTickets.filter(ticket => ticket.serviceSlug === service.slug);
  return (
    <article className="svc-digital-card">
      <div className="svc-digital-media">
        <img src={service.illustration || "assets/img/svc-admin.webp"} alt={service.title} width="380" height="240" loading="lazy" />
      </div>
      <div className="svc-digital-body">
        <div>
          <div className="ledger-top" style={{ marginBottom: 6 }}>
            <span className="badge badge-tuntas">{service.typeLabel}</span>
            <span className="tag-subtle">{service.agency}</span>
          </div>
          <h3 style={{ marginBottom: 6 }}>{service.title}</h3>
          <p className="svc-digital-summary">{service.summary}</p>
          <p className="tag-subtle">Simulasi · {tickets.length} pengajuan · {tickets.filter(ticket => ticket.status === "Selesai").length} selesai</p>
          {service.officialDomain && <div className="svc-official-domain">Web resmi: <strong>{service.officialDomain}</strong></div>}
        </div>
        <div className="svc-foot svc-foot-wrap">

          <ServiceActions service={service} digital />
        </div>
      </div>
    </article>
  );
}

function CounterServiceRow({ service }: { service: Service }) {
  return (
    <div className="ledger-row" style={{ alignItems: "center" }}>
      <div className="thumb-md">
        <img src={service.illustration || "assets/img/svc-health.webp"} alt="" width="72" height="72" loading="lazy" />
      </div>
      <div className="ledger-main">
        <div className="ledger-top">
          <span className="badge badge-diverifikasi">{service.typeLabel}</span>
          <span className="tag-subtle">{service.agency}</span>
        </div>
        <h3 className="ledger-title">{service.title}</h3>
        <div className="ledger-sub">{service.summary} Lokasi: <strong>{service.loketAddress}</strong></div>
      </div>
      <ServiceActions service={service} />
    </div>
  );
}

function ServicesView({ services, query, filter, ticketCount }: ServicesProps) {
  const q = query.trim().toLowerCase();
  const matches = services.filter((s) =>
    (filter === "all" || s.type === filter) &&
    (!q || `${s.title} ${s.category} ${s.summary} ${s.agency}`.toLowerCase().includes(q))
  );
  const digital = matches.filter((s) => s.type === "formulir_digital");
  const counters = matches.filter((s) => s.type === "katalog_loket");
  const filters: [ServiceKind, string][] = [
    ["all", `Semua Layanan (${services.length})`],
    ["formulir_digital", `Layanan Daring Resmi (${services.filter((s) => s.type === "formulir_digital").length})`],
    ["katalog_loket", `Katalog & Loket Resmi (${services.filter((s) => s.type === "katalog_loket").length})`],
  ];

  function updateFilters(q: string, type: ServiceKind) {
    ui.serviceFilters = { q, type };
    renderRoute();
  }

  return (
    <div className="container">
      <section className="svc-intro is-centered" aria-label="Pengantar layanan harian">
        <div className="svc-intro-copy">
          <span className="svc-intro-eyebrow">Satu Pintu Layanan Publik Kota Semarang</span>
          <h1>Layanan Harian Warga</h1>
          <p>Akses langsung layanan daring resmi Pemerintah Kota Semarang (Si D&rsquo;Nok, e-Puskesmas, Bapenda, DPMPTSP), panduan syarat dokumen, serta lokasi loket tatap muka.</p>
          <div className="svc-intro-actions">
            <label htmlFor="svc-search" className="sr-only">Cari layanan</label>
            <input type="search" className="input svc-search-input" id="svc-search" placeholder="Cari Si D'Nok, Puskesmas, PBB, MPP..."
              defaultValue={query} onInput={(event) => updateFilters(event.currentTarget.value, filter)} />
            {["warga","komunitas","petugas"].includes(getUser().role) && <a href="#tugas" id="svc-track-link" className="btn btn-outline btn-sm" onClick={() => { ui.akunTab = "layanan"; }}>
              {getUser().role === "petugas" ? "Antrean unit saya" : "Pengajuan simulasi saya"} ({ticketCount})
            </a>}
            <a href="https://www.semarangkota.go.id/" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Portal Pemkot Semarang (tab baru)</a>
          </div>
        </div>
        <div className="svc-intro-art">
          <img src="assets/img/svc-hero-wide.webp" alt="Ilustrasi pelayanan warga terpadu Kota Semarang" width="1280" height="720" fetchPriority="high" />
        </div>
      </section>

      <div className="filter-select-row">
        <label className="filter-select-lbl" htmlFor="svc-type-select">Jenis Layanan</label>
        <select className="select filter-select-ctrl" id="svc-type-select" aria-label="Pilih jenis layanan"
          defaultValue={filter} onChange={(event) => {
            const option = filters.find(([type]) => type === event.currentTarget.value);
            if (option) updateFilters(query, option[0]);
          }}>
          {filters.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
        </select>
      </div>
      {matches.length === 0 && (
        <div className="empty-state">
          <h2>Layanan tidak ditemukan</h2>
          <p>Tidak ada layanan yang cocok dengan kata kunci tersebut.</p>
          <button type="button" className="btn btn-outline btn-sm" id="svc-reset" onClick={() => updateFilters("", "all")}>Tampilkan Semua Layanan</button>
        </div>
      )}
      {digital.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <div className="section-head">
            <h2>Layanan Daring Resmi Kota Semarang</h2>
            <span className="tag-subtle">Pengajuan resmi hanya di situs instansi. Formulir CIVORA adalah simulasi lokal.</span>
          </div>
          <div className="grid-cards">
            {digital.map((service) => <DigitalServiceCard key={service.slug} service={service} />)}
          </div>
        </section>
      )}
      {counters.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Direktori Loket &amp; Layanan Tatap Muka Resmi</h2>
            <span className="tag-subtle">Panduan syarat dokumen, peta lokasi &amp; situs resmi instansi</span>
          </div>
          <div className="ledger">
            {counters.map((service) => <CounterServiceRow key={service.slug} service={service} />)}
          </div>
        </section>
      )}
    </div>
  );
}

export function renderServicesView(_main: HTMLElement) {
  renderMarkup(
    <ServicesView services={DATA.SERVICES} query={ui.serviceFilters.q} filter={ui.serviceFilters.type}
      ticketCount={getUser().role === "petugas" ? activeServiceQueue(getUser()).length : myServiceTickets(getUser()).length} />
  );
}
