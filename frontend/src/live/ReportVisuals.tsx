/** Shared visuals for the live report projections. No mock data or simulated roles. */
export type Unit = { id: string; label: string };
export type Report = {
  id: string; title: string; status: string; category: string; district: string; kelurahan: string;
  agencyId: string; urgency: string; createdAt: string; updatedAt: string; actions: string[];
  version: number; mine: boolean; followed: boolean; transferTo?: string; mergedInto?: string;
  escalation?: string; appeal?: string; description?: string; address?: string; beforePhoto?: string; afterPhoto?: string;
  timeline?: {at: string; action?: string; status: string; reason?: string; agencyId?: string; targetId?: string}[];
  history?: {closedAt: string; afterPhoto: string; disputedAt: string; disputeReason?: string; disputePhoto?: string}[];
};
export type Results = { items: Report[]; total: number; units: Unit[] };

export const statusLabels: Record<string, string> = {
  diterima: 'Diterima', diverifikasi: 'Diverifikasi', ditindaklanjuti: 'Ditindaklanjuti', tuntas: 'Tuntas',
  digabung: 'Digabung', dialihkan: 'Dialihkan', ditolak: 'Ditolak',
};
export const categoryLabels: Record<string, string> = {
  jalan: 'Jalan & Trotoar', drainase: 'Drainase & Saluran', lampu: 'Lampu Jalan',
  lingkungan: 'Lingkungan & Sampah', fasilitas: 'Fasilitas Umum',
};
export const categoryColors: Record<string, string> = {
  jalan: '#C85A17', drainase: '#18558E', lampu: '#A8730B', lingkungan: '#136F69', fasilitas: '#3E4E5E',
};
export const agency = (units: Unit[], id: string) =>
  units.find(u => u.id === id)?.label || 'Tim Verifikasi CIVORA';
export const isActive = (r: Report) => !['tuntas', 'ditolak', 'digabung'].includes(r.status);

export const categoryPaths: Record<string, string> = {
  jalan: 'M5 20 8 4M19 20l-3-16M12 6v3M12 13v4',
  drainase: 'M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z',
  lampu: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11.2V16h6v-1.8A6 6 0 0 0 12 3Z',
  lingkungan: 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12',
  fasilitas: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6',
};

export function CategoryIcon({ category, size = 16 }: { category: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={categoryPaths[category]} />
  </svg>;
}

export function CategoryTag({ category }: { category: string }) {
  return <span className="cat-tag">
    <span className="cat-dot" style={{ background: categoryColors[category] }} aria-hidden="true" />
    <span>{categoryLabels[category]}</span>
  </span>;
}

const statusSymbols = {
  diterima: <><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></>,
  diverifikasi: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4"/>,
  ditindaklanjuti: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>,
  tuntas: <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01 9 11.01"/>,
  digabung: <><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/></>,
  dialihkan: <path d="M15 14 20 9 15 4M4 20v-7a4 4 0 0 1 4-4h12"/>,
  ditolak: <><circle cx="12" cy="12" r="10"/><path d="M15 9 9 15M9 9l6 6"/></>,
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={'badge badge-' + status} data-report-status={status}>
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{statusSymbols[status]}</svg>
    <span>{statusLabels[status] || status}</span>
  </span>;
}

export function UrgencyMeter({ urgency }: { urgency: string }) {
  const level = urgency === 'kritis' ? 3 : urgency === 'tinggi' ? 2 : 1;
  const label = level === 3 ? 'Kritis' : level === 2 ? 'Tinggi' : 'Normal';
  return <span className={'urg-meter' + (level > 1 ? ' is-' + urgency : '')} aria-label={'Urgensi ' + label}>
    <span>{label}</span>
    <span className="urg-bars" aria-hidden="true">
      {[1, 2, 3].map(n => <i key={n} className={level >= n ? 'is-on' : ''} />)}
    </span>
  </span>;
}

// Live CVR identifiers have a 32-character suffix. Use the short form only for
// display, never as an API identifier, route, React key, or uniqueness check.
export function shortCode(id: string) {
  return id.length > 12 ? 'CVR-…' + id.slice(-5) : id;
}
export function ReportCode({ id }: { id: string }) {
  return <span className="dossier-code" title={id}>
    <span className="sr-only">{id}</span><span aria-hidden="true">{shortCode(id)}</span>
  </span>;
}
