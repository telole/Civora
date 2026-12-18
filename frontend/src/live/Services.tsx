import { sample } from './examples';
import { useEffect, useRef, useState, type FormEvent, type CSSProperties } from "react";
import { api, errorMessage, shortDate, type LiveUser } from "./api";
import { taskServices } from "./navigation";
import L from "leaflet";
import "./Services.css";

type Service = {
  slug: string; title: string; agencyId: string; agency: string; category: string; summary: string;
  officialUrl: string; guideUrl?: string; illustration: string; requestable: boolean; address?: string;
};
type Stage = "Diterima" | "Diproses" | "Selesai";
type Summary = {
  id: string; serviceSlug: string; serviceTitle: string; agency: string; agencyId: string;
  status: Stage; createdAt: string; updatedAt: string;
};
type Ticket = Summary & { note: string; history: { status: Stage; note?: string; at: string }[] };
export type Tickets = { items: Summary[]; activeCount: number; total: number; pageSize: number; offset: number };
type Viewer = LiveUser | null;
const stack: CSSProperties = { display: "flex", flexDirection: "column", gap: 14, minWidth: 0, overflowWrap: "anywhere" };
const ticketLink = (id: string) => "#tugas/layanan/" + encodeURIComponent(id);
const serviceLink = (slug: string) => "#layanan/" + encodeURIComponent(slug);
const canApply = (user: Viewer) => user?.role === "warga" || user?.role === "komunitas";
const hasQueue = (user: Viewer) => user && taskServices(user);
const refresh = () => window.dispatchEvent(new Event("civora:refresh"));
const noSubmission = "Tiket CIVORA hanya untuk bantuan. Tiket bukan nomor resmi dan tidak mengirim pengajuan ke instansi.";
const privacy = "Jangan cantumkan NIK, nomor telepon, data kesehatan, data pajak, atau informasi pribadi lainnya.";

// Never mix two routes or two accounts: Services remounts each view by route + user.
function useGet<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const retry = () => setVersion(v => v + 1);
  useEffect(() => {
    const controller = new AbortController();
    setError(""); setData(null);
    api<T>(path, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)); });
    return () => controller.abort();
  }, [path, version]);
  return { data, setData, error, retry };
}

function Waiting({ error, retry }: { error: string; retry: () => void }) {
  return error ? <div className="panel panel-pad" role="alert" style={stack}>
    <p>{error}</p><div className="svc-btn-pair"><button type="button" className="btn btn-outline" onClick={retry}>Coba lagi</button>
    <a className="prose-link" href="#layanan">Direktori layanan</a></div>
  </div> : <p role="status">Memuat layanan…</p>;
}

function QueueLink({ user }: { user: LiveUser }) {
  const { data } = useGet<Tickets>("service-tickets");
  return <a href="#tugas/layanan" id="svc-track-link" className="btn btn-outline btn-sm">
    {user.role === "petugas" ? "Antrean layanan" : "Tiket bantuan saya"}
    {data && <span className="tabular">({data.activeCount} aktif)</span>}
  </a>;
}

function ServiceType({ service }: { service: Service }) {
  return <div className="ledger-top">
    <span className={"badge " + (service.requestable ? "badge-tuntas" : "badge-diverifikasi")}>
      {service.requestable ? "Layanan Daring Resmi" : "Katalog & Loket Resmi"}
    </span>
    <span className="tag-subtle">{service.agency}</span>
  </div>;
}

function ServiceActions({ service }: { service: Service }) {
  return <div className="svc-btn-pair">
    <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">Web Resmi (tab baru)</a>
    <a href={serviceLink(service.slug)} className="btn btn-primary btn-sm">
      {service.requestable ? "Panduan & bantuan" : "Informasi & peta"}
    </a>
  </div>;
}

function OnlineCard({ service }: { service: Service }) {
  return <article className="svc-digital-card">
    <div className="svc-digital-media"><img src={service.illustration} alt="" loading="lazy" width="380" height="240" /></div>
    <div className="svc-digital-body">
      <div>
        <ServiceType service={service} />
        <h3>{service.title}</h3>
        <p className="svc-digital-summary">{service.summary}</p>
        <div className="svc-official-domain">Web resmi: <strong>{new URL(service.officialUrl).hostname}</strong></div>
      </div>
      <div className="svc-foot svc-foot-wrap"><ServiceActions service={service} /></div>
    </div>
  </article>;
}

function CounterRow({ service }: { service: Service }) {
  return <article className="ledger-row svc-counter">
    <div className="thumb-md"><img src={service.illustration} alt="" width="72" height="72" loading="lazy" /></div>
    <div className="ledger-main">
      <ServiceType service={service} />
      <h3 className="ledger-title">{service.title}</h3>
      <div className="ledger-sub">{service.summary} {service.address && <>Lokasi: <strong>{service.address}</strong></>}</div>
    </div>
    <ServiceActions service={service} />
  </article>;
}

const normalizeSearch = (q: string) => q.trim().toLocaleLowerCase("id").replace(/[’'–-]/g, "");

function Directory({ user, query }: { user: Viewer; query: string }) {
  const result = useGet<{ items: Service[] }>("services");
  const [q, setQ] = useState(query);
  const [filter, setFilter] = useState("all");
  if (!result.data) return <Waiting {...result} />;
  const { items } = result.data;
  const onlineCount = items.filter(s => s.requestable).length;
  const term = normalizeSearch(q);
  const matches = items.filter(s => (filter === "all" || s.requestable === (filter === "online")) &&
    normalizeSearch([s.title, s.slug, s.category, s.agency, s.summary, s.address].join(" ")).includes(term));
  const online = matches.filter(s => s.requestable);
  const counters = matches.filter(s => !s.requestable);
  return <>
    <section className="svc-intro is-centered" aria-label="Pengantar layanan harian">
      <div className="svc-intro-copy">
        <span className="svc-intro-eyebrow">Satu Pintu Layanan Publik Kota Semarang</span>
        <h1>Layanan Harian Warga</h1>
        <p>Akses langsung layanan daring resmi Pemerintah Kota Semarang (Si D’Nok, e-Puskesmas, Bapenda, DPMPTSP), panduan syarat dokumen, serta lokasi loket tatap muka.</p>
        <div className="svc-intro-actions">
          <input type="search" id="svc-search" className="input svc-search-input" aria-label="Cari layanan"
            placeholder="Cari Si D'Nok, Puskesmas, PBB, MPP..." value={q} onChange={e => setQ(e.target.value)} />
          {hasQueue(user) && <QueueLink user={user} />}
          <a href="https://www.semarangkota.go.id/" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Portal Pemkot Semarang (tab baru)</a>
        </div>
      </div>
      <div className="svc-intro-art"><img src="assets/img/svc-hero-wide.webp" alt="Ilustrasi pelayanan warga terpadu Kota Semarang" width="1280" height="720" fetchPriority="high" /></div>
    </section>
    <div className="filter-select-row">
      <label className="filter-select-lbl" htmlFor="svc-type-select">Jenis Layanan</label>
      <select id="svc-type-select" className="select filter-select-ctrl" aria-label="Pilih jenis layanan" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">Semua Layanan ({items.length})</option>
        <option value="online">Layanan Daring Resmi ({onlineCount})</option>
        <option value="info">Katalog &amp; Loket Resmi ({items.length - onlineCount})</option>
      </select>
    </div>
    {!matches.length && <div className="empty-state">
      <h2>Layanan tidak ditemukan</h2><p>Tidak ada layanan yang cocok dengan kata kunci tersebut.</p>
      <button className="btn btn-outline btn-sm" id="svc-reset" onClick={() => {setFilter("all"); setQ("");}}>Tampilkan Semua Layanan</button>
    </div>}
    {!!online.length && <section className="svc-online">
      <div className="section-head">
        <h2>Layanan Daring Resmi Kota Semarang</h2>
        <span className="tag-subtle">Ajukan di situs instansi. Tiket CIVORA hanya untuk bantuan.</span>
      </div>
      <div className="grid-cards">{online.map(s => <OnlineCard key={s.slug} service={s} />)}</div>
    </section>}
    {!!counters.length && <section>
      <div className="section-head">
        <h2>Direktori Loket &amp; Layanan Tatap Muka Resmi</h2>
        <span className="tag-subtle">Informasi layanan, peta lokasi &amp; situs resmi instansi</span>
      </div>
      <div className="ledger">{counters.map(s => <CounterRow key={s.slug} service={s} />)}</div>
    </section>}
  </>;
}

function Question({ service }: { service: Service }) {
  const [note, setNote] = useState(sample("Bagaimana cara mengecek jadwal pelayanan hari Jumat?"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submission = useRef({ text: "", requestId: "" });
  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const text = note.trim();
    if (text.length < 10) { setError("Tulis pertanyaan minimal 10 karakter."); return; }
    setError(""); setBusy(true);
    try {
      if (submission.current.text !== text) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        submission.current = { text, requestId: Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("") };
      }
      const { ticket } = await api<{ ticket: Ticket }>("service-tickets", {
        method:"POST", body:JSON.stringify({ serviceSlug:service.slug, note:text, requestId:submission.current.requestId })
      });
      refresh(); window.location.hash = ticketLink(ticket.id);
    } catch (e) { setError(errorMessage(e)); }
    finally {setBusy(false);}
  }
  return <section className="panel">
    <div className="panel-head"><h2 className="panel-title">Minta bantuan CIVORA</h2></div>
    <form id="svc-apply-form" className="panel-pad" style={stack} onSubmit={send}>
      <p>{noSubmission}</p>
      <div className="field">
        <label className="field-label" htmlFor="svc-note">Pertanyaan untuk petugas CIVORA</label>
        <textarea id="svc-note" className="textarea" rows={5} required minLength={10} maxLength={500} value={note}
          aria-describedby="svc-note-help" placeholder="Contoh: Di mana saya dapat melihat panduan pendaftaran?"
          disabled={busy} onChange={e => setNote(e.target.value)} />
        <span id="svc-note-help" className="field-hint">10–500 karakter. {privacy}</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Menyimpan…" : "Kirim tiket bantuan"}</button>
    </form>
  </section>;
}

// Public office pins, not simulated service locations or applicants' addresses.
// Source each point next to the pin; never infer a service counter from a district.
type Office = { center: L.LatLngTuple; address?: string; source: string };
const directory = "https://direktori.semarangkota.go.id/item/";
const offices: Record<string, Office> = {
  disdukcapil: {
    center: [-6.9989189, 110.4499339], address: "Jl. Kanguru Raya No. 3, Gayamsari, Kota Semarang",
    source: directory + "dinas-kependudukan-dan-pencatatan-sipil/",
  },
  dinkes: {
    center: [-6.987658, 110.41459], address: "Jl. Pandanaran No. 79, Mugassari, Semarang Selatan, Kota Semarang",
    source: directory + "dinas-kesehatan/",
  },
  bapenda: {
    center: [-6.9822, 110.4128], address: "Gedung C, Kompleks Balai Kota Semarang, Jl. Pemuda No. 148, Sekayu, Semarang Tengah",
    source: directory + "bapenda-badan-pendapatan-daerah/",
  },
  dpmptsp: {
    center: [-6.96859245, 110.28967374],
    source: directory + "dinas-penanaman-modal-dan-pelayanan-terpadu-satu-pintu/",
  },
  dlh: {
    center: [-6.9843209, 110.3437175],
    source: "https://dlh.semarangkota.go.id/contact",
  },
};

function LocationPanel({ service }: { service: Service }) {
  const ref = useRef<HTMLDivElement>(null);
  const office = offices[service.agencyId];
  const address = service.address || office?.address;
  const [copied, setCopied] = useState("");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!ref.current || !office) return;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView(office.center, 15);
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    tiles.on("tileerror", () => setMissing(true));
    tiles.addTo(map);
    const icon = L.divIcon({
      className: "", iconSize: [32, 32], iconAnchor: [16, 32],
      html: '<div class="civ-pin-wrap"><div class="civ-pin civ-pin-fasilitas"><span class="civ-pin-inner"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><rect x="3" y="2" width="10" height="12" rx="2"/><path d="M6 5h.5M9.5 5h.5M6 8h.5M9.5 8h.5M8 14v-3"/></svg></span></div></div>',
    });
    L.marker(office.center, { title: service.agency, alt: service.agency, icon, interactive: false, keyboard: false }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current);
    return () => { observer.disconnect(); map.remove(); };
  }, [office, service.agency]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied("Alamat disalin ke papan klip.");
    } catch { setCopied("Tidak dapat menyalin otomatis. Pilih teks alamat untuk menyalin."); }
  }
  return <aside className="col-5 sticky-col">
    <section className="panel">
      <div className="panel-head"><h2 className="panel-title">
        {service.slug === "mpp-semarang-mangkang" ? "Lokasi Mal Pelayanan Publik" : "Lokasi Kantor Instansi"}
      </h2></div>
      {office && <div className="svc-map-frame"><div id="service-map" ref={ref} aria-label={"Peta " + service.agency} /></div>}
      <div className="svc-office">
        {address && <p>{address}</p>}
        {service.agencyId === "dinkes" && <span className="field-hint">Ini kantor Dinas Kesehatan, bukan tempat berobat. Pilih lokasi puskesmas di portal e-Puskesmas.</span>}
        <div className="svc-office-actions">
          <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-block">
            Buka Web Resmi {new URL(service.officialUrl).hostname}
          </a>
          {address && <button type="button" className="btn btn-outline btn-block" id="btn-copy-loket" onClick={copy}>
            {service.slug === "mpp-semarang-mangkang" ? "Salin Alamat Loket" : "Salin Alamat Kantor"}
          </button>}
          {copied && <span role="status" className="field-hint">{copied}</span>}
          {office && <div className="field-hint">{missing && "Peta belum termuat. "}
            <a className="prose-link" href={office.source} target="_blank" rel="noopener noreferrer">Sumber lokasi: {service.agencyId === "dlh" ? "DLH" : "Direktori Kota Semarang"}</a>
          </div>}
        </div>
      </div>
    </section>
  </aside>;
}

function Guide({ slug, user }: { slug: string; user: Viewer }) {
  const result = useGet<{ service: Service }>("services/"+encodeURIComponent(slug));
  if (!result.data) return <Waiting {...result} />;
  const s = result.data.service;
  return <>
    <nav className="svc-breadcrumb" aria-label="Breadcrumb">
      <a href="#layanan" className="prose-link">Layanan Harian</a>
      <span aria-hidden="true">/</span><span>{s.category}</span>
    </nav>
    <div className="grid-12">
      <div className="col-7 svc-guide">
        <article className="panel">
          <div className="svc-guide-image"><img src={s.illustration} alt="" width="720" height="315" fetchPriority="high" /></div>
          <div className="panel-pad">
            <ServiceType service={s} />
            <h1>{s.title}</h1><p>{s.summary}</p>
            <h2>{s.requestable ? "Panduan pengajuan" : "Sebelum berkunjung"}</h2>
            <ul>
              <li>{s.requestable ? "Buka situs resmi instansi dan pilih layanan yang sesuai." : "Periksa jenis layanan dan lokasi loket di situs resmi instansi."}</li>
              <li>Periksa persyaratan, biaya, jam pelayanan, dan waktu penyelesaian terbaru.</li>
              <li>{s.requestable ? "Gunakan portal instansi untuk mengirim dokumen, bukan tiket bantuan CIVORA." : "Pastikan apakah perlu membuat janji atau mengambil nomor antrean terlebih dahulu."}</li>
            </ul>
            <div className="svc-guide-links">
              {s.guideUrl && <a className="prose-link" href={s.guideUrl} target="_blank" rel="noopener noreferrer">Panduan instansi</a>}
              {hasQueue(user) && <QueueLink user={user} />}
            </div>
            <div className="svc-official-box">
              <div><strong>Portal Resmi {s.agency}</strong>{" "}<span className="tag-subtle">{s.officialUrl}</span></div>
              <a href={s.officialUrl} className="btn btn-primary btn-sm" target="_blank" rel="noopener noreferrer">Buka Web Resmi (tab baru)</a>
            </div>
          </div>
        </article>
        {!s.requestable ? <div className="banner banner-info">Entri ini hanya untuk informasi. Hubungi instansi melalui situs resminya.</div> :
          !user ? <div className="panel panel-pad" style={stack}><p>{noSubmission}</p>
            <a href="#masuk" className="btn btn-outline">Masuk untuk meminta bantuan</a></div> :
          canApply(user) ? <Question service={s} /> :
          <p className="banner banner-info">Tiket bantuan hanya dapat dibuat oleh warga atau komunitas.</p>}
      </div>
      <LocationPanel service={s} />
    </div>
  </>;
}

function Stamp({ ticket }: { ticket: Summary }) {
  return <div className="ledger-top">
    <span className="dossier-code" style={{maxWidth:"100%",overflowWrap:"anywhere"}}>{ticket.id}</span>
    <span className={"badge " + (ticket.status === "Selesai" ? "badge-tuntas" : ticket.status === "Diproses" ? "badge-diverifikasi" : "badge-diterima")}>{ticket.status}</span>
  </div>;
}

export function TicketList({ items }: Pick<Tickets, "items">) {
  return <div className="ledger">{items.map(t => <article className="ledger-row" data-service-ticket={t.id} key={t.id}>
    <div className="ledger-main">
      <Stamp ticket={t} /><h3 className="ledger-title">{t.serviceTitle}</h3>
      <p className="ledger-sub">{t.agency} · Diperbarui {shortDate(t.updatedAt)}</p>
      <div><a href={ticketLink(t.id)} className="btn btn-outline btn-sm">Detail tiket</a></div>
    </div>
  </article>)}</div>;
}

function Inbox({ user }: { user: LiveUser }) {
  const [offset,setOffset] = useState(0);
  const view = useGet<Tickets>("service-tickets?offset="+offset);
  const queue = view.data;
  const staff = user.role === "petugas";
  return <>
    <div className="page-head">
      <div><h1>{staff ? "Antrean layanan" : "Tiket bantuan saya"}</h1>
        <p>{staff ? "Hanya tiket aktif untuk unit Anda." : "Riwayat tiket bantuan CIVORA, bukan bukti pengajuan resmi."}</p>
      </div>
      <div className="svc-btn-pair"><a href="#layanan" className="btn btn-outline btn-sm">Direktori layanan</a>
        <button className="btn btn-outline btn-sm" onClick={view.retry}>Muat ulang</button></div>
    </div>
    {!queue ? <Waiting {...view}/> : <>
      <div className="section-head"><h2>Tiket layanan</h2>
        <span className="badge badge-diverifikasi" id="svc-count">{queue.activeCount} aktif</span></div>
      {!queue.items.length ? <div className="empty-state"><h2>{staff ? "Antrean sudah kosong" : "Belum ada tiket bantuan"}</h2></div> :
        <TicketList items={queue.items} />}
      {(queue.total > queue.pageSize || offset > 0) && <nav className="svc-foot" aria-label="Halaman tiket">
        <button className="btn btn-outline btn-sm" disabled={offset===0} onClick={() => setOffset(Math.max(0,offset-queue.pageSize))}>Sebelumnya</button>
        <span>{queue.total} tiket</span>
        <button className="btn btn-outline btn-sm" disabled={offset+queue.pageSize>=queue.total} onClick={() => setOffset(offset+queue.pageSize)}>Berikutnya</button>
      </nav>}
    </>}
  </>;
}

function Case({ id, user }: { id: string; user: LiveUser }) {
  const path = "service-tickets/"+encodeURIComponent(id);
  const view = useGet<{ticket:Ticket}>(path);
  const [busy,setBusy] = useState(false);
  const [note,setNote] = useState(sample("Jadwal terbaru tersedia di loket informasi."));
  const [error,setError] = useState("");
  const ticket = view.data?.ticket;
  const next = ticket?.status === "Diterima" ? "Diproses" : ticket?.status === "Diproses" ? "Selesai" : null;
  async function advance(e: FormEvent) {
    e.preventDefault();
    if (busy || !next) return;
    setBusy(true); setError("");
    try {
      const data = await api<{ticket:Ticket}>(path+"/status", {method:"POST",body:JSON.stringify({status:next,note:note.trim()})});
      view.setData(data); setNote(""); refresh();
    } catch(e) {setError(errorMessage(e));}
    finally { setBusy(false); }
  }
  return <div style={stack}>
    <div className="section-head"><a href="#tugas/layanan" className="prose-link">Kembali ke daftar tiket</a>
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={()=>{setError("");view.retry();}}>Muat ulang</button></div>
    {!ticket ? <Waiting {...view}/> :
      <article className="panel" data-service-ticket={ticket.id}>
        <div className="panel-pad" style={stack}>
          <Stamp ticket={ticket}/><h1>{ticket.serviceTitle}</h1>
          <p>{ticket.agency} · Dibuat {shortDate(ticket.createdAt)}</p>
          <p>{noSubmission}</p>
          <a className="prose-link" href={serviceLink(ticket.serviceSlug)}>Lihat layanan dan situs instansi</a>
          <div className="banner banner-info"><div style={{minWidth:0}}><strong>Pertanyaan pemohon</strong><p>{ticket.note}</p></div></div>
          <h2>Riwayat tiket</h2>
          <ol className="ledger" style={{listStyle:"none",padding:0}} aria-live="polite">
            {ticket.history.map(step => <li className="ledger-row" key={step.status}>
              <div className="ledger-main"><strong>{step.status}</strong><span className="ledger-sub">{shortDate(step.at)}</span>
                {step.note && <p>{step.note}</p>}</div>
            </li>)}
          </ol>
          {user.role === "petugas" && user.agencyId === ticket.agencyId && next &&
            <form style={stack} onSubmit={advance}>
              <div className="field">
                <label htmlFor="svc-response" className="field-label">Catatan untuk pemohon (opsional)</label>
                <textarea id="svc-response" className="textarea" maxLength={500} rows={3} value={note} disabled={busy}
                  placeholder="Contoh: Jadwal terbaru tersedia di loket informasi." aria-describedby="svc-response-hint" onChange={e => setNote(e.target.value)} />
                <span id="svc-response-hint" className="field-hint">Catatan ini terlihat oleh pemohon. {privacy}</span>
              </div>
              {error && <p role="alert">{error}</p>}
              <div><button className="btn btn-primary" type="submit" data-next={next} disabled={busy}>
                {busy ? "Menyimpan…" : next === "Diproses" ? "Mulai Proses" : "Tandai Selesai"}
              </button></div>
            </form>}
        </div>
      </article>}
  </div>;
}

export default function Services({ route, user }: { route: string; user: Viewer }) {
  const parts = route.split("?")[0].split("/");
  const inbox = parts[0] === "tugas";
  return <div className="container live-services" key={route + ":" + (user?.id || "guest")}>
    {!inbox ? (parts[1] ? <Guide slug={parts[1]} user={user} /> : <Directory user={user} query={new URLSearchParams(route.split("?")[1]).get("q") || ""} />)
      : !user ? <a href="#masuk" className="btn btn-primary">Masuk untuk melihat tiket</a>
      : !hasQueue(user) ? <p role="alert">Akun ini tidak memiliki ruang layanan.</p>
      : parts[2] ? <Case id={parts[2]} user={user} /> : <Inbox user={user} />}
  </div>;
}
