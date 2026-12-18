import type { LiveUser } from './api';
import { taskReports, taskServices } from './navigation';
import type { Report } from './ReportDirectory';
import type { Tickets } from './Services';
import type { ModerationCase } from './Community';
import { useQueue } from './useQueue';

type Program = { kind: string; closed: boolean };
type Ticket = Tickets['items'][number];

export function useRoleQueues(user: LiveUser, view: 'dashboard' | 'tasks' | 'account') {
  const { role } = user;
  const admin = role === 'admin';
  const citizen = role === 'warga';
  const dashboard = view === 'dashboard';
  const all = useQueue<Report>(user, dashboard || (admin && view === 'tasks') ? 'reports?scope=all' : null);
  const mine = useQueue<Report>(user, citizen && !dashboard ? 'reports?scope=mine' : null);
  const followed = useQueue<Report>(user, citizen && view === 'tasks' ? 'reports?scope=followed' : null);
  const assigned = useQueue<Report>(user, taskReports(user) ? 'reports?scope=tasks' : null);
  const tickets = useQueue<Ticket>(user, taskServices(user) && (!dashboard || role === 'petugas') ? 'service-tickets' : null);
  const catalog = useQueue<{ agencyId: string; agency: string }>(user,
    role === 'petugas' && taskServices(user) ? 'services' : null);
  const programs = useQueue<Program>(user, dashboard && role === 'komunitas' ? 'community/programs' : null);
  const moderation = useQueue<ModerationCase>(user, admin ? 'community/moderation' : null);

  // The API supplies district/agency-scoped assignments and current actions.
  // A merged case is historical, not an outstanding assignment, so derive that
  // separate admin tab only from cases explicitly allowing an unmerge.
  const verify = assigned.items?.filter(r => r.actions.includes('verify'));
  const tasks = assigned.items?.filter(r => !r.actions.includes('verify'));
  const appeals = assigned.items?.filter(r => r.actions.includes('accept_appeal'));
  const escalations = assigned.items?.filter(r => r.actions.includes('resolve'));
  const merged = admin ? all.items?.filter(r => r.actions.includes('unmerge')) : undefined;
  const incoming = assigned.items?.filter(r => r.actions.includes('accept'));
  const failed = [all, mine, followed, assigned, tickets, catalog, programs, moderation].filter(q => q.error);
  const agency = role === 'petugas' && user.agencyId
    ? assigned.units?.find(u => u.id === user.agencyId)?.label
      || catalog.items?.find(s => s.agencyId === user.agencyId)?.agency
      || user.agencyId.toUpperCase()
    : undefined;
  return {
    all, mine, followed, assigned, tickets, catalog, programs, moderation,
    verify, tasks, appeals, escalations, merged, incoming, agency,
    error: failed[0]?.error, retry: () => failed.forEach(q => q.refresh()),
  };
}
export type RoleQueues = ReturnType<typeof useRoleQueues>;

export const taskUrl = (tab: string) => '#tugas?tab=' + encodeURIComponent(tab);
export const reportUrl = (r: Report) => '#laporan/' + encodeURIComponent(r.id);
export const districtLabel = (district: string) =>
  district && !district.startsWith('Kec. ') ? 'Kec. ' + district : district;

export function relativeTime(date: string) {
  const elapsed = Math.floor((Date.now() - Date.parse(date)) / 60000);
  if (!Number.isFinite(elapsed)) return '';
  if (elapsed < 1) return 'Baru saja';
  if (elapsed < 60) return elapsed + ' menit lalu';
  if (elapsed < 1440) return Math.floor(elapsed / 60) + ' jam lalu';
  return Math.floor(elapsed / 1440) + ' hari lalu';
}
