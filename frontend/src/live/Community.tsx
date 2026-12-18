import { sample } from './examples';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { api, errorMessage, shortDate, type LiveUser } from "./api";
import { DISTRICTS } from "./regions";
import "./Community.css";

type Props = { route: string; user: LiveUser | null };
type Program = {
  id: string; kind: "group" | "campaign"; title: string; description: string;
  district: string; count: number; quota: number; closed: boolean; joined: boolean; deletedAt?: string; restoredAt?: string;
};
type Post = { id: string; author: string; createdAt: string; supports: number; supported: boolean };
type Topic = Post & {
  title: string; body: string; district: string; reportId?: string; commentCount: number;
};
type Comment = Post & { text: string; parentId?: string };
export type ModerationCase = {
  id: string; kind: "topic" | "comment"; topicId: string; title: string;
  text: string; createdAt: string; reasons: string[];
};

const stack: CSSProperties = { display: "grid", gap: 16, minWidth: 0, overflowWrap: "anywhere" };
const row: CSSProperties = { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" };
const body: CSSProperties = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
const field = (data: FormData, key: string) => String(data.get(key) || "").trim();
const base = "/api/v1/community";
const post = <T,>(path: string, data: object = {}) =>
  api<T>(base + path, { method: "POST", body: JSON.stringify(data) });

function useResource<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [rev, setRev] = useState(0);
  const reload = () => setRev(n => n + 1);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api<T>(base + path, { signal: controller.signal }).then(next => {
      if (!controller.signal.aborted) setData(next);
    }).catch(err => {
      if (!controller.signal.aborted) { setData(undefined); setError(errorMessage(err)); }
    });
    return () => controller.abort();
  }, [path, rev]);
  return {
    data, reload,
    status: error ? <div className="panel panel-pad" role="alert">
      <p>{error}</p><button type="button" className="btn btn-outline btn-sm" onClick={reload}>Coba lagi</button>
    </div> : !data ? <p role="status">Memuat data…</p> : null,
  };
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const running = useRef(false);
  async function run(task: () => Promise<void>, success = "") {
    if (running.current) return;
    running.current = true;
    setBusy(true); setError(""); setMessage("");
    try {
      await task();
      setMessage(success);
      window.dispatchEvent(new Event("civora:refresh"));
    } catch (err) {
      setError(errorMessage(err));
    } finally { running.current = false; setBusy(false); }
  }
  return {
    busy, run,
    feedback: error ? <p className="field-error" role="alert">{error}</p>
      : message ? <p role="status" style={{ color: "var(--teal-700)" }}>{message}</p> : null,
  };
}

function Page({ title, subtitle, tools, children }: {
  title: string; subtitle: string; tools?: ReactNode; children: ReactNode;
}) {
  return <div className="container" style={{ overflowWrap: "anywhere" }}>
    <header className="page-head">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      {tools && <div style={row}>{tools}</div>}
    </header>
    <div style={stack}>{children}</div>
  </div>;
}

function District({ initial = "" }: { initial?: string }) {
  return <label className="field"><span className="field-label">Kecamatan</span>
    <select required name="district" className="select" defaultValue={(initial || sample("Semarang Tengah")).replace(/^Kec\. /, "")}>
      <option value="">Pilih kecamatan</option>
      {DISTRICTS.map(d => <option value={d.replace(/^Kec\. /, "")} key={d}>{d}</option>)}
    </select>
  </label>;
}

function ProgramForm({ initial, done }: { initial?: Program; done?: () => void }) {
  const action = useAction();
  const [kind, setKind] = useState<string>(initial?.kind || "group");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await post(initial ? "/programs/" + initial.id + "/edit" : "/programs", {
        kind, title: field(data, "title"), district: field(data, "district"),
        description: field(data, "description"), quota: Number(field(data, "quota")),
      });
      if (done) done();
      else location.hash = kind === "campaign" ? "komunitas/kampanye" : "komunitas";
    });
  }
  return <form id={initial ? "edit-" + initial.id : "program-form"} className="panel panel-pad" style={stack} onSubmit={save}>
    <label className="field"><span className="field-label">Jenis program</span>
      <select className="select" name="kind" disabled={!!initial} value={kind} onChange={e => setKind(e.currentTarget.value)}>
        <option value="group">Komunitas</option><option value="campaign">Kampanye relawan</option>
      </select>
    </label>
    <label className="field"><span className="field-label">Nama program</span>
      <input className="input" name="title" placeholder="Contoh: Kerja bakti Taman Kota" minLength={4} maxLength={110} required defaultValue={initial?.title ?? sample("Kerja bakti Taman Kota")} />
    </label>
    <District initial={initial?.district} />
    <label className="field"><span className="field-label">Deskripsi dan jadwal kegiatan</span>
      <textarea className="textarea" name="description" placeholder="Contoh: Relawan membersihkan jalur pejalan kaki pada Minggu pagi." minLength={10} maxLength={1200} required defaultValue={initial?.description ?? sample("Relawan membersihkan jalur pejalan kaki pada Minggu pagi.")} />
    </label>
    <label className="field"><span className="field-label">Kuota peserta{kind === "group" ? " (0 untuk tanpa batas)" : ""}</span>
      <input className="input" type="number" name="quota" placeholder="25" key={kind} min={kind === "campaign" ? 1 : 0} max={10000}
        required defaultValue={initial?.quota ?? (sample("25") || (kind === "campaign" ? "" : 0))} />
    </label>
    <div style={row}>
      <button className="btn btn-primary" type="submit" disabled={action.busy}>
        {initial ? "Simpan Perubahan" : "Terbitkan Program"}
      </button>
      {done && <button className="btn btn-outline" type="button" disabled={action.busy} onClick={done}>Batal</button>}
    </div>
    {action.feedback}
  </form>;
}

// The program schema has no uploaded photos. Pick a thematic cover from the
// portal artwork and label it as an illustration, never proof of this event.
function cover(entry: Program) {
  const words = entry.title.toLocaleLowerCase("id");
  if (/sampah|daur ulang|limbah/.test(words)) return "svc-waste";
  if (/pju|lampu|penerangan/.test(words)) return "report-pju";
  if (/jalan|trotoar|pedestrian|sepeda|lalu lintas/.test(words)) return "prop-mobility";
  if (/pohon|hijau|taman|lingkungan|drainase|saluran|sungai/.test(words)) return "prop-green";
  return entry.kind === "campaign" ? "prop-green" : "prop-community";
}

function ProgramCard({ entry, user, reload }: { entry: Program; user: LiveUser | null; reload: () => void }) {
  const action = useAction();
  const [editing, setEditing] = useState(false);
  const volunteer = entry.kind === "campaign";
  const full = entry.quota > 0 && entry.count >= entry.quota;
  const act = user?.role === "admin" ? (entry.closed ? "open" : "close") : (entry.joined ? "leave" : "join");
  const blocked = act === "join" && (entry.closed || full);
  const labels = {
    open: "Buka Pendaftaran", close: "Tutup Pendaftaran",
    join: volunteer ? "Daftar Relawan" : "+ Gabung",
    leave: volunteer ? "Batalkan Pendaftaran" : "Keluar Komunitas",
  };
  const registrationButton = <button type="button" className={"btn btn-sm " + (act === "join" ? "btn-primary" : act === "leave" ? "btn-teal" : "btn-outline")}
    data-program-action={act} disabled={action.busy} onClick={() => void action.run(async () => {
      await post("/programs/" + entry.id + "/" + act); reload();
    }, { join: "Pendaftaran tercatat.", leave: "Pendaftaran dibatalkan.", open: "Pendaftaran dibuka.", close: "Pendaftaran ditutup." }[act])}>
    {labels[act]}
  </button>;
  const registration = entry.closed ? "Pendaftaran ditutup" : full ? "Kuota penuh" : volunteer ? "Terbuka Relawan" : "Terbuka";
  const district = "Kec. " + entry.district;
  return <article className={volunteer ? "svc-digital-card" : "panel live-group-card"} data-program={entry.id}>
    <div className="svc-digital-media live-program-cover">
      <img src={"assets/img/" + cover(entry) + ".webp"} alt="" width="400" height="225" loading="lazy" />
      <span>Ilustrasi</span>
    </div>
    <div className={volunteer ? "svc-digital-body" : "live-group-body"}>
      <div className="live-program-copy">
        <div className="ledger-top">
          <span className={"badge " + (volunteer && (entry.closed || full) ? "badge-diterima" : "badge-tuntas")}>
            {volunteer ? registration : district}
          </span>
          <span className="tag-subtle">{volunteer ? district : registration}</span>
          {entry.joined && <span className="tag-subtle">✓ Anda terdaftar</span>}
        </div>
        <h3>{entry.title}</h3>
        <p style={body}>{entry.description}</p>
        {volunteer && entry.quota > 0 && <div className="live-quota">
          <div className="ledger-top"><span>Kuota relawan terisi</span><strong className="tabular">{entry.count}/{entry.quota}</strong></div>
          <progress max={entry.quota} value={entry.count} aria-label="Kuota relawan terisi" />
        </div>}
      </div>
      <div className="svc-foot">
        <span className="tag-subtle tabular">
          <strong>{entry.count}</strong>{!volunteer && !!entry.quota && " / " + entry.quota} {volunteer ? "relawan warga" : "anggota"}
        </span>
        {!user && !blocked ? <a className="btn btn-outline btn-sm" href="#masuk">Masuk untuk Bergabung</a>
          : user?.role === "petugas" ? <span className="tag-subtle">Mode Pantau</span>
          : user && user.role !== "admin" && !blocked ? registrationButton : null}
      </div>
      {user?.role === "admin" && <div style={{display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center"}}>
        {!editing && <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>Ubah Program</button>}
        {registrationButton}
        {!editing && <button type="button" className="btn btn-outline btn-sm" disabled={action.busy}
          onClick={() => {
            if (!window.confirm("Pindahkan program ini ke Riwayat Penghapusan? Program tidak akan tampil di daftar aktif dan bisa dipulihkan nanti.")) return;
            void action.run(async () => { await post("/programs/" + entry.id + "/delete"); reload(); }, "Program dipindahkan ke Riwayat Penghapusan.");
          }}>Hapus ke Riwayat</button>}
      </div>}
      {editing && <ProgramForm initial={entry} done={() => { setEditing(false); reload(); }} />}
      {action.feedback}
    </div>
  </article>;
}

function ArchivedProgram({ item, reload }: { item: Program; reload: () => void }) {
  const action = useAction();
  const restored = !!item.restoredAt;
  return <article className="panel panel-pad" style={stack}>
    <div style={row}>
      <span className="badge badge-diterima">{item.kind === "group" ? "Komunitas" : "Kampanye relawan"}</span>
      <span className="tag-subtle">{restored ? "Dipulihkan " + shortDate(item.restoredAt!) : "Dihapus " + (item.deletedAt ? shortDate(item.deletedAt) : "—")}</span>
    </div>
    <h2>{item.title}</h2>
    <p className="tag-subtle">Kec. {item.district} · {item.count} anggota/relawan tercatat</p>
    <p style={body}>{item.description}</p>
    {!restored && <div style={row}>
      <button type="button" className="btn btn-primary btn-sm" disabled={action.busy}
        onClick={() => {
          if (!window.confirm("Pulihkan program ini ke daftar aktif?")) return;
          void action.run(async () => { await post("/programs/" + item.id + "/restore"); reload(); }, "Program dipulihkan ke daftar aktif.");
        }}>Pulihkan Program</button>
    </div>}
    {action.feedback}
  </article>;
}

function ProgramArchive() {
  const { data, status, reload } = useResource<{ items: Program[] }>("/programs/archive");
  return <Page title="Riwayat Penghapusan Program" subtitle="Program yang dihapus disimpan di sini dan dapat dipulihkan oleh Admin."
    tools={<a href="#komunitas" className="btn btn-outline btn-sm">Kembali ke Program</a>}>
    {status}
    {data && (data.items.length ? data.items.map(item => <ArchivedProgram key={item.id} item={item} reload={reload} />)
      : <div className="empty-state"><p>Belum ada program di riwayat penghapusan.</p></div>)}
  </Page>;
}

function Programs({ route, user }: Props) {
  const { data, status, reload } = useResource<{ items: Program[] }>("/programs");
  if (route === "komunitas") {
    const groups = data?.items.filter(item => item.kind === "group") || [];
    const campaigns = data?.items.filter(item => item.kind === "campaign") || [];
    const group = groups[0];
    const campaignItem = campaigns[0];
    return <div className="container program-home">
      <header className="page-head"><div><h1>Komunitas & Kegiatan Warga</h1>
        <p>Temukan kelompok warga dan kegiatan relawan di wilayah Semarang.</p></div>
        <div style={row}>{user?.role === "admin" && <><a href="#komunitas/kelola" className="btn btn-primary btn-sm">Buat Program</a><a href="#komunitas/riwayat-hapus" className="btn btn-outline btn-sm">Riwayat Penghapusan</a></>}
          <a href="#peta" className="btn btn-outline btn-sm">Lihat Peta</a></div>
      </header>
      {status}
      <div className="program-home-grid">
        <a href="#komunitas/daftar" className="panel program-home-card program-home-group">
          <span className="program-home-kicker"><span className="program-home-kicker-dot" aria-hidden="true" /> KELOMPOK WARGA</span>
          <h2>Komunitas Wilayah</h2>
          <p className="program-home-description">{group ? "Program terbaru: " + group.title + " · Kec. " + group.district : "Temukan kelompok warga yang aktif di lingkunganmu."}</p>
          <div className="program-home-footer"><span>{data ? groups.length + " komunitas terdaftar" : "Memuat komunitas…"}</span>
            <span className="program-home-link">Lihat Komunitas</span></div>
        </a>
        <a href="#komunitas/kampanye" className="panel program-home-card program-home-campaign">
          <span className="program-home-kicker"><span aria-hidden="true">▦</span> KEGIATAN WARGA</span>
          <h2>Kampanye Relawan</h2>
          <p className="program-home-description">{campaignItem ? "Kegiatan terbaru: " + campaignItem.title + " · Kec. " + campaignItem.district : "Pilih kegiatan dan ikut berkontribusi di lingkunganmu."}</p>
          <div className="program-home-footer"><span>{data ? campaigns.length + " kegiatan tersedia" : "Memuat kegiatan…"}</span>
            <span className="program-home-link">Lihat Kampanye</span></div>
        </a>
      </div>
    </div>;
  }
  const campaign = route === "komunitas/kampanye";
  const directory = route === "komunitas/daftar";
  const entries = data?.items.filter(p => p.kind === (campaign ? "campaign" : "group")) || [];
  return <div className="container live-programs">
    <nav className="program-nav" aria-label="Kembali ke halaman utama"><a className="btn btn-outline btn-sm" href="#komunitas">Kembali ke Komunitas & Kegiatan</a></nav>
    <header className="page-head">
      <div>
        <h1>{campaign ? "Kampanye Warga & Relawan" : "Komunitas Lapangan Kota Semarang"}</h1>
        <p>{campaign
          ? "Pilih kegiatan bersama warga di wilayahmu. Kuota menunjukkan jumlah relawan yang terdaftar, bukan progres pekerjaan."
          : "Kenali komunitas wilayah dan pilih kampanye untuk menjadi relawan. Bergabung tidak memberi hak verifikasi laporan atau akses data petugas."}</p>
      </div>
      <div style={row}>
        {user?.role === "admin" && <a href="#komunitas/kelola" className="btn btn-primary btn-sm">Buat Program</a>}
        {user?.role === "admin" && <a href="#komunitas/riwayat-hapus" className="btn btn-outline btn-sm">Riwayat Penghapusan</a>}
        <a href="#peta" className="btn btn-outline btn-sm">{campaign ? "Buka Peta" : "Pantau Peta Laporan"}</a>
      </div>
    </header>
    <section id={campaign ? "kampanye-relawan" : "komunitas-wilayah"}>
      <div className="section-head">
        <h2>{campaign ? "Kampanye Kolaboratif" : "Komunitas Wilayah Terdaftar"}{data && " (" + entries.length + ")"}</h2>
      </div>
      {status}
      {data && (entries.length ? <div className={"grid-cards" + (campaign ? "" : " grid-cards-3")}>
        {entries.map(p => <ProgramCard key={p.id} entry={p} user={user} reload={reload} />)}
      </div> : <div className="empty-state"><p>{campaign ? "Belum ada kampanye yang diterbitkan." : "Belum ada komunitas yang diterbitkan."}</p></div>)}
    </section>
  </div>;
}

function TopicCreate({ user, reportId }: { user: LiveUser; reportId: string }) {
  const action = useAction();
  const ref = useRef<HTMLDialogElement>(null);
  const back = reportId ? "#laporan/" + encodeURIComponent(reportId) : "#musyawarah";
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      const { topic } = await post<{ topic: Topic }>("/topics", {
        title: field(data, "title"), district: field(data, "district"), body: field(data, "body"), reportId,
      });
      location.hash = "musyawarah/" + topic.id;
    });
  }
  return <dialog ref={ref} className="modal-dialog" aria-labelledby="new-topic-title"
    onCancel={e => { e.preventDefault(); if (!action.busy) location.hash = back; }}>
    <header className="modal-head">
      <div>
        <h2 className="modal-title" id="new-topic-title">Buat Topik Forum Baru</h2>
        <p className="modal-subtitle">Topik dapat dibaca publik. Jangan cantumkan NIK, alamat rumah atau kontak pribadi.</p>
      </div>
      <button className="btn btn-ghost btn-sm" type="button" disabled={action.busy} aria-label="Tutup" onClick={() => { location.hash = back; }}>×</button>
    </header>
    <form id="topic-form" className="modal-body" onSubmit={submit}>
      {reportId && <p className="tag-subtle">Terkait laporan <a className="prose-link" href={back}>{reportId}</a></p>}
      <label className="field"><span className="field-label">Judul Pembahasan (10–110 karakter)</span>
        <input className="input" id="top-title" defaultValue={sample("Usulan kerja bakti saluran RW 02")} name="title" minLength={10} maxLength={110} required
          placeholder="Contoh: Usulan jadwal pembersihan saluran RW 02" />
      </label>
      <District initial={user.district} />
      <label className="field"><span className="field-label">Pokok Bahasan (15–500 karakter)</span>
        <textarea className="textarea" id="top-body" defaultValue={sample("Saluran dekat taman tersumbat. Mari kita bersihkan bersama pada Minggu pagi.")} name="body" minLength={15} maxLength={500} required
          placeholder="Contoh: Saluran di RW 02 tersumbat. Mari bersihkan bersama hari Minggu." />
      </label>
      <div className="live-topic-submit">
        <button className="btn btn-outline" type="button" disabled={action.busy} onClick={() => { location.hash = back; }}>Batal</button>
        <button className="btn btn-primary" type="submit" disabled={action.busy}>Terbitkan Topik</button>
      </div>
      {action.feedback}
    </form>
  </dialog>;
}

// A topic may link to a report, but it must not expose an intake image, a
// dispute image or a private address. Read the anonymous view only on demand.
function ReportPreview({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    const target = ref.current;
    if (!target || !/^CVR-[A-Za-z0-9_-]+$/.test(id)) return;
    const controller = new AbortController();
    const path = "/api/v1/reports/" + id;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      fetch(path, { credentials: "omit", cache: "no-store", redirect: "error", signal: controller.signal })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          const src = data?.report?.afterPhoto;
          if (!controller.signal.aborted && typeof src === "string" && src.startsWith(path + "/photos/")) setPhoto(src);
        }).catch(() => { /* The report link still works without a thumbnail. */ });
    });
    observer.observe(target);
    return () => { controller.abort(); observer.disconnect(); };
  }, [id]);
  return <span ref={ref} className={photo ? "forum-topic-thumb" : "sr-only"}>
    {photo && <img src={photo} alt={"Bukti tuntas " + id} width="72" height="72" loading="lazy" onError={() => setPhoto("")} />}
  </span>;
}

function TopicCard({ topic, user, reload }: { topic: Topic; user: LiveUser | null; reload: () => void }) {
  const href = "#musyawarah/" + topic.id;
  return <article className="ledger-row forum-topic-card">
    <div className="forum-topic-top">
      <div className="ledger-top">
        <span className="dossier-code">{topic.id}</span>
        <span className="badge badge-diverifikasi">Kec. {topic.district}</span>
        {topic.reportId && <a href={"#laporan/" + topic.reportId} className="prose-link">Terkait {topic.reportId}</a>}
      </div>
      <time dateTime={topic.createdAt} className="tag-subtle tabular">{shortDate(topic.createdAt)}</time>
    </div>
    <div className="forum-topic-body-row">
      <div className="forum-topic-copy">
        <h2 className="ledger-title"><a href={href}>{topic.title}</a></h2>
        <p className="forum-topic-desc" style={body}>{topic.body}</p>
      </div>
      {topic.reportId && <ReportPreview id={topic.reportId} />}
    </div>
    <div className="forum-topic-foot">
      <span className="tag-subtle">{topic.author} · <strong className="tabular">{topic.commentCount}</strong> tanggapan</span>
      <PostControls entry={topic} user={user} topicId={topic.id} reload={reload} variant="card" />
    </div>
  </article>;
}

function Forum({ user, route }: Props) {
  const params = new URLSearchParams(route.split("?")[1]);
  const reportId = params.get("report") || "";
  const creating = route.split("?")[0] === "musyawarah/buat";
  const reportFilter = reportId ? "?report=" + encodeURIComponent(reportId) : "";
  const { data, status, reload } = useResource<{ items: Topic[] }>("/topics" + reportFilter);
  const [query, setQuery] = useState(params.get("q") || "");
  const [district, setDistrict] = useState("all");
  const [sort, setSort] = useState("latest");
  const term = query.trim().toLocaleLowerCase("id");
  const list = (data?.items || []).filter(t => (district === "all" || district === t.district) &&
    [t.title, t.body, t.district, t.id, t.reportId].join(" ").toLocaleLowerCase("id").includes(term));
  // Latest first comes from Go. Preserve it as the tiebreaker on support.
  if (sort === "support") list.sort((a, b) => b.supports - a.supports);
  return <div className="container live-forum">
    <header className="page-head">
      <div><h1>Forum Warga</h1>
        <p>Ruang musyawarah terbuka tingkat kecamatan untuk membahas usulan perbaikan lingkungan dan tanggapan warga maupun petugas.</p>
      </div>
      <a href={user ? "#musyawarah/buat" + reportFilter : "#masuk"} id="btn-new-topic" className="btn btn-primary">
        {user ? "Buat Topik Forum" : "Masuk untuk Berdiskusi"}
      </a>
    </header>
    {reportId && <p className="field-hint">Topik terkait {reportId} · <a className="prose-link" href="#musyawarah">Lihat semua topik</a></p>}
    <div className="forum-filter-bar">
      <div className="filter-select-row live-forum-district">
        <label className="filter-select-lbl" htmlFor="msw-dist-select">Kecamatan</label>
        <select className="select filter-select-ctrl" id="msw-dist-select" aria-label="Pilih kecamatan"
          value={district} onChange={e => setDistrict(e.target.value)}>
          <option value="all">Semua {DISTRICTS.length} Kecamatan{data && " (" + data.items.length + ")"}</option>
          {DISTRICTS.map(d => <option key={d} value={d.replace(/^Kec\. /, "")}>{d}</option>)}
        </select>
      </div>
      <div className="filter-select-row live-forum-find">
        <input className="input" type="search" aria-label="Cari topik forum" placeholder="Contoh: Kerja bakti di Tembalang" value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      <div className="filter-select-row live-forum-sort">
        <label className="filter-select-lbl" htmlFor="msw-sort-select">Urutkan</label>
        <select id="msw-sort-select" aria-label="Urutkan topik" className="select filter-select-ctrl" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="latest">Terbaru</option>
          <option value="support">Paling Didukung</option>
        </select>
      </div>
    </div>
    {status}
    {data && (!list.length ? <div className="empty-state">
      <h2>{term || district !== "all" ? "Tidak ada topik yang cocok." : "Belum ada topik di Forum Warga."}</h2>
      {(term || district !== "all") && <button className="btn btn-outline btn-sm" id="msw-reset-dist" onClick={() => { setDistrict("all"); setQuery(""); }}>
        Tampilkan Semua Wilayah
      </button>}
    </div> : <div className="ledger">{list.map(t => <TopicCard topic={t} key={t.id} user={user} reload={reload} />)}</div>)}
    {creating && user && <TopicCreate user={user} reportId={reportId} />}
  </div>;
}

type Actions = { user: LiveUser | null; topicId: string; reload: () => void };
function PostControls({ entry, user, topicId, reload, variant, reply, children }: Actions & {
  entry: Post; variant: "card" | "topic" | "comment"; reply?: () => void; children?: ReactNode;
}) {
  const [flagging, setFlagging] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const action = useAction();
  const comment = variant === "comment";
  const card = variant === "card";
  const kind = comment ? "comment" : "topic";
  const commentId = comment ? entry.id : undefined;
  const label = comment ? "Komentar" : "Topik";
  const supportLabel = comment ? "Dukung Poin" : card ? "Dukung" : "Dukung Topik";
  const supportStyle = comment ? "msw-act-btn" + (entry.supported ? " is-active" : "")
    : "btn btn-sm " + (entry.supported ? (card ? "btn-teal" : "btn-primary") : (card ? "btn-outline" : "btn-secondary"));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await post("/topics/" + topicId + "/flag", { reason: field(data, "reason"), commentId });
      setFlagging(false); setFlagged(true);
    }, "Laporan masuk ke antrean moderasi Admin.");
  }
  return <div className={comment ? "msw-comment-actions" : card ? "forum-topic-actions" : "live-topic-actions"}>
    {user ? <button type="button" className={supportStyle} disabled={action.busy} aria-pressed={entry.supported}
      data-support-topic={!comment ? entry.id : undefined} data-upvote-id={commentId} id={variant === "topic" ? "btn-support-topic" : undefined}
      title={entry.supported ? "Batalkan Dukungan" : supportLabel}
      onClick={() => void action.run(async () => {
        await post("/topics/" + topicId + "/support", { commentId, supported: !entry.supported }); reload();
      })}>{entry.supported ? "✓ Didukung" : supportLabel} ({entry.supports})</button>
      : <span className="tag-subtle tabular">{entry.supports} dukungan</span>}
    {user && reply && <button type="button" className="msw-act-btn" data-reply-id={commentId} onClick={reply}>Balas</button>}
    {children}
    {user && <button type="button" className={comment ? "msw-act-btn is-flag" : card ? "btn btn-outline btn-sm" : "btn btn-ghost btn-sm"}
      data-flag-type={kind} data-flag-comment={commentId} data-flag-topic={!comment ? entry.id : undefined} aria-expanded={flagging}
      id={variant === "topic" ? "btn-flag-detail" : undefined} disabled={flagged || action.busy}
      onClick={() => setFlagging(!flagging)}>{flagged ? "Dilaporkan" : flagging ? "Batal" : variant === "topic" ? "Laporkan Topik" : "Laporkan"}</button>}
    {card && <a href={"#musyawarah/" + topicId} className="btn btn-primary btn-sm forum-open-btn">Buka Diskusi</a>}
    {flagging && <form data-flag-form={kind} className="live-flag-form" onSubmit={submit}>
      <label className="field"><span className="field-label">Alasan melaporkan {label.toLowerCase()} (hanya untuk Admin)</span>
        <textarea className="textarea" name="reason" defaultValue={sample("Komentar memuat nomor pribadi warga.")} placeholder="Contoh: Komentar memuat nomor pribadi warga." required minLength={5} maxLength={500} />
      </label>
      <div><button className="btn btn-primary btn-sm" type="submit" disabled={action.busy}>Kirim ke Moderasi</button></div>
    </form>}
    {action.feedback}
  </div>;
}

// The API returns only visible comments and removes references to moderated
// parents. Only attach to an earlier, visible node. Bound nesting on phones.
type Branch = { post: Comment; parent?: Comment; children: Branch[]; depth: number; descendants: number };
function threads(comments: Comment[], filter: string) {
  const roots: Branch[] = [];
  const nodes = new Map<string, Branch>();
  const byId = new Map(comments.map(c => [c.id, c]));
  const visible = comments.filter(c => filter === "all" || (filter === "support" ? c.supports > 0 : c.author === filter));
  for (const post of visible) {
    const parent = byId.get(post.parentId);
    const node: Branch = { post, parent, children: [], depth: 0, descendants: 0 };
    let container = nodes.get(post.parentId);
    while (container && container.depth >= 3) container = nodes.get(container.post.parentId);
    if (container) {
      node.depth = container.depth + 1;
      container.children.push(node);
    } else roots.push(node);
    nodes.set(post.id, node);
  }
  for (const node of Array.from(nodes.values()).reverse()) {
    node.descendants = node.children.reduce((sum, child) => sum + child.descendants + 1, 0);
  }
  return { roots, count: visible.length };
}

type ThreadProps = Actions & { node: Branch; replyId: string; onReply: (id: string) => void };
function Thread(props: ThreadProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { node, topicId, user, reload, onReply, replyId } = props;
  const { post: c, parent, depth, descendants, children } = node;
  const staff = c.author === "Petugas" || c.author === "Admin";
  const classes = ["msw-comment-card", staff && "is-official", depth && "is-reply", c.id === replyId && "is-reply-target"].filter(Boolean).join(" ");
  return <div className={"msw-thread-node depth-" + depth}>
    <article className={classes} data-comment-id={c.id}>
      <div className="msw-comment-head">
        <div className="msw-comment-author">
          <strong>{c.author}</strong>
          {staff && <span className="badge badge-tuntas">Tim CIVORA</span>}
        </div>
        <time className="tag-subtle" dateTime={c.createdAt}>{shortDate(c.createdAt)}</time>
      </div>
      {parent && <div className={depth ? "msw-reply-tag" : "msw-quote-box"}>
        Membalas <strong>{parent.author}</strong>: {parent.text.slice(0, 90)}{parent.text.length > 90 ? "…" : ""}
      </div>}
      <p className="msw-comment-body" style={body}>{c.text}</p>
      <PostControls variant="comment" user={user} topicId={topicId} entry={c} reload={reload}
        reply={() => { setCollapsed(false); onReply(c.id); }}>
        {descendants > 0 && <button className="msw-act-btn msw-thread-toggle" type="button" data-toggle-thread={c.id}
          aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? "+ Lihat" : "− Sembunyikan"} {descendants} balasan
        </button>}
      </PostControls>
    </article>
    {!!children.length && !collapsed && <div className="msw-thread-children" role="group" aria-label={"Balasan untuk " + c.author}>
      {children.map(child => <div key={child.post.id} className="msw-thread-branch"><Thread {...props} node={child} /></div>)}
    </div>}
  </div>;
}

function Composer({ topicId, comments, user, reload, replyId, onReply }: Actions & {
  comments: Comment[]; replyId: string; onReply: (id: string) => void;
}) {
  const action = useAction();
  const initialText = sample("Saya usul kita membahas jadwal dan pembagian tugas pada pertemuan warga hari Minggu.");
  const [length, setLength] = useState(initialText.length);
  const reply = comments.find(c => c.id === replyId);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = field(new FormData(form), "text");
    void action.run(async () => {
      await post("/topics/" + topicId + "/comments", { text, parentId: replyId });
      onReply(""); form.reset(); setLength(initialText.length); reload();
    }, "Komentar diterbitkan.");
  }
  return <aside className="panel msw-composer-panel msw-composer-sticky" id="msw-composer-panel" aria-labelledby="msw-composer-heading">
    <div className="panel-head">
      <h2 className="panel-title" id="msw-composer-heading">Kirim Tanggapan</h2>
      <span className="tag-subtle">Forum publik</span>
    </div>
    <div className="panel-pad">
      {!user ? <a href="#masuk" className="prose-link">Masuk untuk berdiskusi atau melaporkan konten</a> :
        <form id="comment-form" className="msw-form" onSubmit={submit}>
          {replyId && <div className="msw-reply-banner" id="msw-reply-banner">
            <div>{reply ? <><strong>Membalas {reply.author}</strong><span>{reply.text.slice(0, 80)}</span></> : "Komentar induk tidak tersedia."}</div>
            <button type="button" className="btn btn-ghost btn-sm" disabled={action.busy} id="msw-cancel-reply" onClick={() => onReply("")}>Batal</button>
          </div>}
          <label className="field">
            <span className="field-label">Tujuan Tanggapan</span>
            <select className="select" value={replyId} disabled={action.busy} onChange={e => onReply(e.target.value)}>
              <option value="">Topik utama</option>
              {comments.map(c => <option key={c.id} value={c.id}>{c.author}: {c.text.slice(0, 50)}</option>)}
            </select>
          </label>
          <div className="field">
            <div className="live-text-label">
              <label htmlFor="comment-text" className="field-label">Isi Tanggapan</label>
              <span className={"msw-char-count tabular" + (length >= 460 ? " is-warn" : "")} id="msw-char-count">{length}/500</span>
            </div>
            <textarea className="textarea msw-textarea" id="comment-text" defaultValue={initialText} name="text" rows={4} minLength={10} maxLength={500}
              required disabled={action.busy} onInput={e => setLength(e.currentTarget.value.length)}
              placeholder="Contoh: Genangan muncul setiap hujan. Saya usul membersihkan saluran di depan taman. Jangan tulis NIK, alamat rumah atau kontak pribadi." />
          </div>
          <button type="submit" id="msw-submit-btn" className="btn btn-primary btn-block" disabled={action.busy || (!!replyId && !reply)}>
            {action.busy ? "Mengirim…" : "Kirim Tanggapan"}
          </button>
          {action.feedback}
        </form>}
    </div>
  </aside>;
}

function Discussion({ user, id }: { user: LiveUser | null; id: string }) {
  const { data, status, reload } = useResource<{ topic: Topic; comments: Comment[] }>("/topics/" + encodeURIComponent(id));
  const [replyId, setReply] = useState("");
  const [filter, setFilter] = useState("all");
  function jumpToComposer(target = "") {
    setReply(target);
    const input = document.getElementById("comment-text");
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: "center" });
  }
  if (!data) return <div className="container">{status}</div>;
  const { topic, comments } = data;
  const { roots, count } = threads(comments, filter);
  const roles = ["Warga", "Komunitas", "Petugas", "Admin"];
  const total = comments.length;
  const supports = comments.reduce((sum, c) => sum + c.supports, 0);
  const actions = { user, topicId: topic.id, reload };
  return <div className="container live-forum">
    <nav aria-label="Breadcrumb" className="detail-breadcrumb">
      <div className="detail-crumb-links">
        <a href="#musyawarah" className="btn btn-secondary btn-sm">Semua Topik</a>
        <span className="dossier-code">{topic.id}</span>
        <span className="badge badge-diverifikasi">Kec. {topic.district}</span>
        {topic.reportId && <a className="dossier-code" href={"#laporan/" + topic.reportId}>Terkait {topic.reportId}</a>}
      </div>
      <PostControls variant="topic" entry={topic} {...actions} />
    </nav>
    <article className="panel msw-topic-card msw-topic-compact">
      <div className="msw-topic-compact-body">
        <h1 className="msw-topic-title">{topic.title}</h1>
        <p className="msw-topic-body" style={body}>{topic.body}</p>
        <div className="msw-topic-meta">
          <span>Dibuka oleh <strong>{topic.author}</strong></span>
          <span aria-hidden="true">·</span>
          <time dateTime={topic.createdAt} className="tabular">{shortDate(topic.createdAt)}</time>
          <span aria-hidden="true">·</span>
          <span className="tabular"><strong>{total}</strong> tanggapan ({supports} dukungan poin)</span>
        </div>
      </div>
      <div className="msw-topic-quick-bar">
        <details className="msw-rules-inline">
          <summary className="msw-rules-inline-sum">Aturan Forum &amp; Privasi (Tanpa NIK/HP)</summary>
          <ul className="msw-rules-list">
            <li><strong>Panjang 10–500 karakter:</strong> tuliskan fakta atau usulan solusi, bukan pesan berulang.</li>
            <li><strong>Ruang publik:</strong> jangan tulis NIK, nomor telepon, alamat pribadi, atau data sensitif lainnya.</li>
            <li>Gunakan tombol Laporkan untuk meminta Admin meninjau topik atau komentar.</li>
          </ul>
        </details>
        {user && <button type="button" id="msw-jump-compose" className="btn btn-primary btn-sm msw-jump-compose"
          onClick={() => jumpToComposer()}>Tulis Tanggapan</button>}
      </div>
    </article>
    <div className="msw-room-grid">
      <section className="panel msw-chat-col" aria-labelledby="msw-list-heading">
        <div className="panel-head">
          <h2 className="panel-title" id="msw-list-heading">Diskusi Warga ({count}/{total})</h2>
          <select className="select msw-inline-filter" id="msw-filter-select" aria-label="Filter tanggapan" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Semua ({total})</option>
            {roles.map(role => <option key={role} value={role}>{role} ({comments.filter(c => c.author === role).length})</option>)}
            <option value="support">Didukung ({comments.filter(c => c.supports > 0).length})</option>
          </select>
        </div>
        <div className="msw-comment-list">
          {!roots.length ? <div className="msw-empty">
            <p>{total ? "Belum ada tanggapan pada filter ini." : "Belum ada tanggapan."}</p>
            {filter !== "all" && <button type="button" className="btn btn-outline btn-sm" data-msw-filter="all" onClick={() => setFilter("all")}>
              Tampilkan Semua Tanggapan
            </button>}
          </div> : roots.map(node => <Thread {...actions} key={node.post.id} node={node} replyId={replyId} onReply={jumpToComposer} />)}
        </div>
      </section>
      <Composer {...actions} comments={comments} replyId={replyId} onReply={setReply} />
    </div>
  </div>;
}

export function Review({ item, reload }: { item: ModerationCase; reload: () => void }) {
  const action = useAction();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const decision = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    if (decision !== "keep" && decision !== "hide") return;
    const reason = field(new FormData(e.currentTarget), "reason");
    void action.run(async () => {
      await post("/moderation/" + item.id, { action: decision, reason });
      reload();
    });
  }
  return <article className="panel panel-pad" data-moderation-kind={item.kind} style={stack}>
    <div style={row}>
      <span className="badge badge-diterima">{item.kind === "topic" ? "Topik" : "Komentar"}</span>
      <span className="tag-subtle">{shortDate(item.createdAt)}</span>
    </div>
    <h2><a className="prose-link" href={"#musyawarah/" + item.topicId}>{item.title}</a></h2>
    <p style={body}>{item.text}</p>
    <div><strong>Alasan pelaporan ({item.reasons.length})</strong>
      {item.reasons.map((reason, i) => <p key={i} style={body}>{reason}</p>)}
    </div>
    <form style={stack} onSubmit={submit}>
      <label className="field"><span className="field-label">Alasan keputusan (internal)</span>
        <textarea name="reason" defaultValue={sample("Isi komentar sesuai dengan topik diskusi.")} placeholder="Contoh: Isi komentar sesuai dengan topik diskusi." className="textarea" minLength={5} maxLength={500} required />
      </label>
      {item.kind === "topic" && <p className="field-hint">Jika topik disembunyikan, diskusi tidak lagi terlihat dan laporan terkait komentar di dalamnya ikut ditutup.</p>}
      <div style={row}>
        <button className="btn btn-primary" type="submit" value="keep" data-decision="keep" disabled={action.busy}>Pertahankan</button>
        <button className="btn btn-outline" type="submit" value="hide" data-decision="hide" disabled={action.busy}>Sembunyikan</button>
      </div>
      {action.feedback}
    </form>
  </article>;
}

function Moderation() {
  const { data, status, reload } = useResource<{ items: ModerationCase[] }>("/moderation");
  return <Page title="Moderasi Forum Warga" subtitle="Tinjau laporan topik dan komentar. Alasan serta keputusan tidak dipublikasikan."
    tools={<a className="btn btn-outline btn-sm" href="#tugas">Ruang Tugas</a>}>
    {status}
    {data && <p role="status">{data.items.length ? data.items.length + " konten menunggu keputusan." : "Tidak ada laporan yang menunggu keputusan."}</p>}
    {data?.items.map(item => <Review key={item.id} item={item} reload={reload} />)}
  </Page>;
}

export default function Community({ route, user }: Props) {
  const path = route.split("?")[0];
  const key = [route, user?.id, user?.role].join(":");
  const adminRequired = path === "tugas/moderasi" || path === "komunitas/kelola" || path === "komunitas/riwayat-hapus";
  if (adminRequired && user?.role !== "admin") {
    return <div className="container"><p role="alert">Halaman ini hanya tersedia untuk Admin.</p></div>;
  }
  if (path === "tugas/moderasi") return <Moderation key={key} />;
  if (path === "komunitas/riwayat-hapus") return <ProgramArchive key={key} />;
  if (path === "komunitas/kelola") return <Page key={key} title="Buat Program" subtitle="Cantumkan hanya informasi kegiatan yang sudah dikonfirmasi."
    tools={<a href="#komunitas" className="btn btn-outline btn-sm">Batal</a>}><ProgramForm /></Page>;
  if (path === "musyawarah" || path === "musyawarah/buat") return <Forum route={route} key={key} user={user} />;
  if (path.startsWith("musyawarah/")) {
    const id = path.split("/")[1];
    if (!/^MSW-[A-Za-z0-9_-]+$/.test(id)) return <p className="container">Topik tidak ditemukan.</p>;
    return <Discussion key={key} user={user} id={id} />;
  }
  return <Programs key={key} user={user} route={path} />;
}
