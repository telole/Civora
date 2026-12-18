export type LiveUser = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  agencyId: string;
  district: string;
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export const errorMessage = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Permintaan gagal. Coba lagi.';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = new URL(path.startsWith('/api/v1/') ? path : '/api/v1/' + path.replace(/^\/+/, ''), location.origin);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/v1/')) {
    throw new ApiError(400, 'Alamat permintaan tidak valid.');
  }
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ?? (['GET', 'HEAD'].includes(method) ? undefined : '{}');
  if (typeof body === 'string') headers.set('Content-Type', 'application/json');
  const timeout = new AbortController();
  const timer = window.setTimeout(() => timeout.abort(), body instanceof FormData ? 120000 : 30000);
  const abort = () => timeout.abort();
  if (options.signal?.aborted) abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  try {
    const response = await fetch(url, {
      ...options, headers, method, body, signal: timeout.signal,
      cache: 'no-store', credentials: 'same-origin', redirect: 'error', mode: 'same-origin',
    });
    const json = response.status === 204 ? undefined : await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && !url.pathname.startsWith('/api/v1/auth/')) {
        window.dispatchEvent(new Event('civora:unauthorized'));
      }
      const message = typeof json?.error === 'string' ? json.error : 'Tidak dapat memproses permintaan.';
      throw new ApiError(response.status, message);
    }
    if (json === null) throw new ApiError(502, 'Server mengirim jawaban yang tidak dikenali.');
    return json as T;
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    throw new ApiError(0, 'Koneksi ke CIVORA terputus. Periksa koneksi dan muat ulang data sebelum mencoba lagi.');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}

export type LiveNotification = {
  id: string;
  title: string;
  message: string;
  link: string;
  read: boolean;
  createdAt: string;
};

export function shortDate(date: string) {
  if (!date || Number.isNaN(Date.parse(date))) return '';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
  }).format(new Date(date)) + ' WIB';
}
