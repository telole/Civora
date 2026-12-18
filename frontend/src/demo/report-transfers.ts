// Source and destination are separate: ownership changes only after explicit acceptance.
export interface ReportTransfer {
  id: string;
  from: string;
  to: string;
  sourceStatus: "diverifikasi" | "ditindaklanjuti";
  requestedBy: string | null;
  at: string;
  reason: string;
}
export interface ReportTransferLog {
  from: string; to: string; at: string; reason: string;
  outcome?: "pending" | "accepted" | "returned";
  resolvedBy?: string; resolvedAt?: string; resolutionNote?: string;
}
type UnitActor = {id?: string; role: string; agency?: string};
type RoutedReport = {id: string; assignedTo: string; status: string; pendingTransfer?: ReportTransfer | null};
type LegacyPending = RoutedReport & {
  assignedType?: string; assignedDinas?: string;
  timeline?: {event?: string; actorId?: string; fromStatus?: string}[];
  transferHistory?: ReportTransferLog[];
};

export function reportUnitRecipient(unit: string): string | null {
  if (!DATA.AGENCIES.includes(unit)) return null;
  if (unit === DATA.ROLES.komunitas.agency) return DATA.ROLES.komunitas.id;
  return DATA.PETUGAS_DEMO.find(profile => profile.agency === unit)?.id ?? null;
}
export function isReportUnitActor(actor: UnitActor, unit: string) {
  const expectedRole = unit === DATA.ROLES.komunitas.agency ? "komunitas" : "petugas";
  return actor.role === expectedRole && actor.agency === unit && !!actor.id && actor.id === reportUnitRecipient(unit);
}
export function canReceiveTransfer(report: RoutedReport, actor: UnitActor) {
  return report.status === "dialihkan" && !!report.pendingTransfer && isReportUnitActor(actor, report.pendingTransfer.to);
}
export function isReportInWorkQueue(report: RoutedReport, actor: UnitActor) {
  if (report.status === "dialihkan") return canReceiveTransfer(report, actor);
  return ["diverifikasi", "ditindaklanjuti"].includes(report.status) && isReportUnitActor(actor, report.assignedTo);
}
export function assignReportUnit(report: LegacyPending, unit: string) {
  report.assignedTo = report.assignedDinas = unit;
  report.assignedType = unit === DATA.ROLES.komunitas.agency ? "komunitas" : "dinas";
}
// v9 previously wrote the destination as owner immediately. Preserve the case, prior stage,
// original requester and unit history when resuming an in-flight pre-upgrade demo.
export function recoverReportTransfer(report: LegacyPending) {
  if (report.status !== "dialihkan" || report.pendingTransfer) return false;
  const h = report.transferHistory?.at(-1);
  if (!h || !reportUnitRecipient(h.from) || !reportUnitRecipient(h.to)) return false;
  const event = report.timeline?.slice().reverse().find(e => e.event === "transferred");
  const sourceStatus = event?.fromStatus?.toLowerCase() === "ditindaklanjuti" ? "ditindaklanjuti" : "diverifikasi";
  report.pendingTransfer = { id: report.id + "-legacy-" + h.at, from: h.from, to: h.to, at: h.at,
    sourceStatus, reason: h.reason, requestedBy: event?.actorId ?? null };
  assignReportUnit(report, h.from);
  return true;
}
