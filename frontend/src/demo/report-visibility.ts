// This is a display projection, not a security boundary. A real API must return only
// this public shape; note, actor, evidence and raw audit events never belong in that response.
const publicStatuses = new Set(["diterima", "diverifikasi", "ditindaklanjuti", "ditolak", "dialihkan", "digabung", "tuntas", "dibuka_kembali"]);
const publicEvents = new Set(["verified", "unverified", "in_progress", "closed", "reopened", "rejected",
  "merged", "unmerged", "appeal_accepted", "transferred", "transfer_accepted", "transfer_returned"]);
type TimelineEntry = { status: string; at?: string; event?: string };
export function publicReportTimeline(events: TimelineEntry[]) {
  const result: { status: string; at: string }[] = [];
  for (const ev of events || []) {
    if (!publicStatuses.has(ev.status) || (ev.event && !publicEvents.has(ev.event))) continue;
    if (result[result.length - 1]?.status === ev.status) continue; // legacy audit notes may repeat the current status
    const at = /^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?$/.test(ev.at || "") ? ev.at : "";
    result.push({ status: ev.status, at });
  }
  return result;
}
