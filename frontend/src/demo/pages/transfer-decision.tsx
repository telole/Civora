import { isReportUnitActor, type ReportTransferLog } from "../report-transfers";

// Reused by both role queues and the notification deep link.
export function TransferDecision({id}: {id: string}) {
  return <>
    <button type="button" className="btn btn-primary btn-sm" data-transfer-accept={id} onClick={() => actionDecideTransfer(id, true)}>Terima Pengalihan</button>{" "}
    <button type="button" className="btn btn-outline btn-sm" data-transfer-return={id} onClick={() => actionDecideTransfer(id, false)}>Kembalikan</button>
  </>;
}

export function TransferLog({entries, user}: {entries?: ReportTransferLog[]; user: PortalUser}) {
  const visible = (entries || []).filter(entry =>
    user.role === "admin" || isReportUnitActor(user, entry.from) || isReportUnitActor(user, entry.to)
  ).slice().reverse();
  if (!visible.length) return null;
  return <section className="panel" aria-label="Catatan pengalihan internal">
    <div className="panel-head"><h2 className="panel-title">Catatan Pengalihan Internal</h2></div>
    <div className="ledger">
      {visible.map((entry, i) => <div className="ledger-row" key={entry.at + "-" + i}>
        <div className="ledger-main">
          <strong>{entry.from} ke {entry.to}</strong>
          <p>Alasan pengalihan: {entry.reason}</p>
          {entry.outcome === "accepted" || entry.outcome === "returned"
            ? <p><strong>{entry.outcome === "accepted" ? "Diterima" : "Dikembalikan"}: </strong>{entry.resolutionNote}</p>
            : entry.outcome === "pending" ? <p className="field-hint">Menunggu keputusan unit tujuan.</p> : null}
        </div>
      </div>)}
    </div>
  </section>;
}
