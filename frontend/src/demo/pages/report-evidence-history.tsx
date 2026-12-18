import { isReportUnitActor } from "../report-transfers";

export function photoLabel(src: string, label: string) {
  return src?.startsWith("assets/img/") ? label + " · foto contoh simulasi" : label;
}

function localDate(at: string) {
  if (!at.includes("T")) return at;
  const value = new Date(at);
  return Number.isNaN(value.getTime()) ? at : value.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) + " WIB";
}

export function EvidenceHistory({ report }: { report: ReportRecord }) {
  const history = [...(report.evidenceHistory || [])].reverse();
  if (!history.length) return null;
  const user = getUser();
  const reviewer = user.role === "admin" ||
    isReportUnitActor(user, report.assignedTo);
  return <section aria-label="Riwayat Bukti Tuntas" style={{ marginTop: "var(--s-4)" }}>
    <h3>Riwayat Bukti Tuntas</h3>
    <p className="field-hint">Penutupan berikut pernah disanggah. Foto arsip bukan bukti kondisi saat ini.</p>
    {history.map(c => <details key={c.cycle} data-evidence-cycle={c.cycle} style={{ marginTop: "var(--s-2)" }}>
      <summary>Penutupan sebelumnya #{c.cycle}{c.closedAt ? " · " + localDate(c.closedAt) : ""}</summary>
      {c.afterPhoto ? <figure style={{margin:"var(--s-2) 0"}}>
        <img src={c.afterPhoto} alt={`Arsip foto Tuntas #${c.cycle}`} loading="lazy" style={{maxWidth:"100%"}} />
        <figcaption className="field-hint">{photoLabel(c.afterPhoto, "Arsip penutupan")}</figcaption>
      </figure> : <p className="field-hint">Foto penutupan ini tidak tersedia.</p>}
      {(reviewer || (user.role !== "guest" && user.id === c.disputeBy)) && <div data-dispute-evidence={c.cycle}>
        <h4>Lampiran sanggahan #{c.cycle}</h4>
        {c.disputeAt && <p className="field-hint">Diajukan: {localDate(c.disputeAt)}</p>}
        {c.disputeReason && <p>{c.disputeReason}</p>}
        {c.disputePhoto ? <figure style={{margin:0}}>
          <img src={c.disputePhoto} alt={`Foto sanggahan #${c.cycle}`} loading="lazy" style={{maxWidth:"100%"}} />
          <figcaption className="field-hint">{photoLabel(c.disputePhoto, "Lampiran sanggahan, tidak ditampilkan ke publik")}</figcaption>
        </figure> : <p className="field-hint">Lampiran sanggahan tidak tersedia dari versi demo sebelumnya.</p>}
      </div>}
    </details>)}
  </section>;
}
