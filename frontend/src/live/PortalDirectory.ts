import type { LiveUser } from './api';
import type { Report } from './ReportVisuals';
import { useQueue } from './useQueue';

export type DirectoryService = {
  slug: string; title: string; agency: string; category: string; summary: string;
};
export type DirectoryReport = Pick<Report, 'id' | 'title' | 'category' | 'district' | 'kelurahan' | 'status' | 'updatedAt' | 'afterPhoto'>;

// Public cards and search reuse the same account-scoped snapshots as the workspace.
export function usePortalDirectory(user: LiveUser | null) {
  const reports = useQueue<DirectoryReport>(user, 'reports?scope=all');
  const services = useQueue<DirectoryService>(user, 'services');
  return {
    reports, services,
    resolved: reports.items?.filter(r => r.status === 'tuntas').length,
  };
}

export function normalized(query: string) {
  return query.toLowerCase().replace(/[’']/g, '').trim();
}

export function matchesService(service: DirectoryService, query: string) {
  return normalized([service.title, service.agency, service.category, service.slug, service.summary].join(' ')).includes(query);
}

export function reportHref(id: string) { return '#laporan/' + encodeURIComponent(id); }
export function serviceHref(slug: string) { return '#layanan/' + encodeURIComponent(slug); }
