import type { LiveUser } from './api';

export const roleLabel: Record<string,string> = {
  warga: 'Warga', komunitas: 'Komunitas', petugas: 'Petugas', admin: 'Admin',
};

export const taskReports = (user: LiveUser) => user.role === 'komunitas' || user.role === 'admin'
  || (user.role === 'petugas' && ['dpu','disperkim','dlh','dishub'].includes(user.agencyId));
export const taskServices = (user: LiveUser) => user.role === 'warga' || user.role === 'komunitas'
  || (user.role === 'petugas' && ['disdukcapil','dinkes','bapenda','dpmptsp'].includes(user.agencyId));

export const signedInOnly = (path: string) =>
  /^(?:dashboard|akun|notifikasi|lapor|tugas)(?:\/|$)/.test(path)
    || ['laporan/saya','laporan/pantau','komunitas/kelola','musyawarah/buat'].includes(path);

export function hasAccess(path: string, user: LiveUser | null) {
  if (!signedInOnly(path)) return true;
  if (!user) return false;
  if (['laporan/saya','laporan/pantau','lapor'].includes(path)) return user.role === 'warga';
  if (path === 'komunitas/kelola' || path === 'tugas/moderasi') return user.role === 'admin';
  if (path === 'tugas/laporan') return taskReports(user);
  if (/^tugas\/layanan(?:\/|$)/.test(path)) return taskServices(user);
  return true;
}

export function portalLink(link: string): string {
  // Notification URLs are workflow paths. Never turn opaque server text into an external link.
  return /^#[a-z][a-z0-9-]*(?:\/[\w.-]+)*(?:\?[^\s#]*)?$/.test(link) ? link : '#dashboard';
}
