import { renderMarkup } from "../renderMarkup";
import { activeServiceQueue, advanceDemoTicket, isTicketOperator, myServiceTickets, nextServiceStep, ownsTicket, ticketUrl, type ServiceTicket } from "../service-workflow";

function TicketCard({ t, detail = false }: { t: ServiceTicket; detail?: boolean }) {
  const step = isTicketOperator(getUser(), t) && nextServiceStep(t);
  function advance() {
    if (!step) return;
    openConfirmModal({
      title: step === "Diproses" ? "Mulai proses simulasi layanan?" : "Tandai simulasi layanan selesai?",
      subtitle: t.serviceTitle, detailLabel: "Referensi demo", detailText: t.id,
      message: "Pemohon akan menerima notifikasi di CIVORA. Tidak ada data yang dikirim ke instansi.",
      confirmLabel: step === "Diproses" ? "Ya, Mulai Proses" : "Ya, Tandai Selesai",
      onConfirm: () => {
        const updated = advanceDemoTicket(t.id, step);
        showToast(updated ? `Simulasi layanan kini ${step}.` : "Perubahan tidak dapat diterapkan. Periksa status dan unit Anda.");
        updateChrome();
        renderRoute();
      }
    });
  }
  return <div className="ledger-row" data-service-ticket={t.id}>
    <div className="ledger-main">
      <div className="ledger-top">
        <span className="dossier-code" style={{overflowWrap:"anywhere"}}>{t.id}</span>
        <span className={`badge ${t.status === "Selesai" ? "badge-tuntas" : "badge-diverifikasi"}`}>{t.status}</span>
        <span className="tag-subtle tabular">{t.createdAt}</span>
      </div>
      <h2 className="ledger-title">{t.serviceTitle}</h2>
      <div className="ledger-sub">{t.note} · Unit simulasi: <strong>{t.agency}</strong></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
        {!detail && <a href={ticketUrl(t.id)} className="btn btn-outline btn-sm">Detail tiket</a>}
        {step && t.applicantId && <button type="button" className={`btn ${step === "Selesai" ? "btn-teal" : "btn-primary"} btn-sm`} data-svc-step={t.id} data-next={step} onClick={advance}>{step === "Diproses" ? "Mulai Proses" : "Tandai Selesai"}</button>}
      </div>
    </div>
  </div>;
}

export function ServiceTickets({ operator = false }: { operator?: boolean }) {
  const tickets = operator ? activeServiceQueue(getUser()) : myServiceTickets(getUser());
  if (!tickets.length) return <div className="empty-state">
    <h2>{operator ? "Antrean layanan aktif kosong" : "Belum ada pengajuan simulasi"}</h2>
    <p>{operator ? `Tidak ada pengajuan aktif untuk ${getUser().agency}. Di Mode Demo, pilih unit layanan untuk memeriksa antrean instansi itu.` : "Anda hanya dapat melihat pengajuan simulasi milik akun ini."}</p>
    {!operator && <a href="#layanan" className="btn btn-primary btn-sm">Buka Layanan Harian</a>}
  </div>;
  return <><p className="tag-subtle">{operator ? "Tugas aktif unit Anda. Tiket Selesai keluar dari antrean." : "Riwayat simulasi akun ini, bukan bukti pengajuan resmi."}</p>
    <div className="ledger">{tickets.map(t => <TicketCard key={t.id} t={t}/>)}</div></>;
}

export function renderServiceTicket(_main: HTMLElement, id: string) {
  const t = state.serviceTickets.find(x => x.id === id), u = getUser();
  const visible = t && (ownsTicket(u, t) || isTicketOperator(u, t));
  renderMarkup(<div className="container"><div className="page-head"><div><h1>Tiket simulasi layanan</h1>
    <p>Hanya tercatat di demo CIVORA pada browser ini, bukan bukti pengajuan resmi.</p></div></div>
    {visible ? <section className="ledger"><TicketCard t={t} detail/></section> : <div className="empty-state"><h2>Tiket tidak tersedia untuk akun ini</h2></div>}
    <a className="btn btn-outline btn-sm" href="#tugas" onClick={() => {ui.akunTab = "layanan";}}>Kembali ke Ruang Tugas</a>
  </div>);
}
