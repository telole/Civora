// Frontend demo adapter. A future Go API must derive actor and scope from its authenticated session.
export type ServiceStatus = "Diterima" | "Diproses" | "Selesai";
export interface ServiceTicket {
  id: string;
  serviceSlug: string;
  serviceTitle: string;
  agency: string;
  agencyId: string | null; // null only for unrecognized legacy records
  applicantId: string | null;
  district?: string;
  kelurahan?: string;
  status: ServiceStatus;
  createdAt: string;
  note: string;
}
type Actor = { role: string; id: string };
type Service = Dataset["SERVICES"][number];
export type NextStatus = Exclude<ServiceStatus, "Diterima">;

export const ticketUrl = (id: string) => "#tugas/layanan/" + encodeURIComponent(id);
export const isApplicant = (u: Actor) => u.role === "warga" || u.role === "komunitas";
const operatorFor = (agencyId: string) => DATA.PETUGAS_DEMO.find(p => p.agencyId === agencyId);
export const ownsTicket = (u: Actor, t: ServiceTicket) => isApplicant(u) && Boolean(u.id) && t.applicantId === u.id;
export const isTicketOperator = (u: Actor, t: ServiceTicket) => u.role === "petugas" && Boolean(t.agencyId) && operatorFor(t.agencyId)?.id === u.id;
export const myServiceTickets = (u: Actor) => (state.serviceTickets || []).filter(t => ownsTicket(u, t));
export const activeServiceQueue = (u: Actor) => (state.serviceTickets || []).filter(t => isTicketOperator(u, t) && (t.status === "Diterima" || t.status === "Diproses"));
export const nextServiceStep = (t: ServiceTicket): NextStatus | undefined => t.status === "Diterima" ? "Diproses" : t.status === "Diproses" ? "Selesai" : undefined;

export function submitDemoTicket(service: Service, note: string, district: string, kelurahan: string) {
  const u = getUser(), operator = operatorFor(service.agencyId);
  if (!isApplicant(u) || !u.id || !operator || service.type !== "formulir_digital") return null;
  let id: string;
  do { id = "DEMO-LYN-" + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0").toUpperCase(); }
  while (state.serviceTickets.some(t => t.id === id));
  const audit = state.auditLog.slice(), notifications = state.notifications.slice();
  const ticket: ServiceTicket = { id, serviceSlug: service.slug, serviceTitle: service.title, agency: service.agency,
    agencyId: service.agencyId, applicantId: u.id, district, kelurahan, status: "Diterima", createdAt: nowLabel(), note };
  state.serviceTickets.unshift(ticket);
  addAudit(`Simulasi layanan ${id} diterima oleh unit ${service.agency}.`);
  addNotification(`Simulasi pengajuan ${service.title} diterima (${id}).`, ticketUrl(id), "layanan", u.id);
  addNotification(`Pengajuan simulasi ${service.title} masuk ke antrean Anda (${id}).`, ticketUrl(id), "layanan", operator.id);
  if (!saveState()) {
    state.serviceTickets = state.serviceTickets.filter(t => t.id !== id);
    state.auditLog = audit; state.notifications = notifications;
    return null;
  }
  return ticket;
}

export function advanceDemoTicket(id: string, next: NextStatus) {
  const t = state.serviceTickets.find(ticket => ticket.id === id);
  if (!t || !t.applicantId || !isTicketOperator(getUser(), t) || nextServiceStep(t) !== next) return false;
  const previous = t.status, audit = state.auditLog.slice(), notifications = state.notifications.slice();
  t.status = next;
  addAudit(`Petugas memperbarui layanan simulasi ${id} menjadi ${next}.`);
  addNotification(`Pengajuan simulasi ${id} (${t.serviceTitle}) kini berstatus ${next}.`, ticketUrl(id), "layanan", t.applicantId);
  if (!saveState()) {
    t.status = previous; state.auditLog = audit; state.notifications = notifications;
    return false;
  }
  return true;
}
