/**
 * Transport for the future API adapter. Mock screens do not use it yet.
 * No API routes, response shapes, or authentication scheme are assumed.
 */
export class ApiHttpError extends Error {
  constructor(readonly status: number, readonly body: unknown) {
    super(`CIVORA API returned HTTP ${status}`);
    this.name = 'ApiHttpError';
  }
}

export interface ApiOptions {
  baseUrl: string;
  fetcher?: typeof fetch;
  credentials?: RequestCredentials;
}

export interface ApiRequest extends Omit<RequestInit, 'body' | 'credentials'> {
  body?: BodyInit | null;
  json?: unknown;
}

export function createApiClient({ baseUrl, fetcher = fetch, credentials = 'same-origin' }: ApiOptions) {
  const base = baseUrl.trim().replace(/\/+$/, '');
  return {
    async request<T>(path: `/${string}`, decode: (body: unknown) => T, options: ApiRequest = {}): Promise<T> {
      if (path.startsWith('//') || path.includes('\\')) throw new TypeError('Use an API-relative path');
      const { json, body, ...init } = options;
      if (json !== undefined && body !== undefined) throw new TypeError('Provide either json or body');
      const headers = new Headers(init.headers);
      headers.set('Accept', 'application/json');
      if (json !== undefined) headers.set('Content-Type', 'application/json');
      const response = await fetcher(base + path, {
        ...init,
        headers,
        credentials,
        body: json === undefined ? body : JSON.stringify(json),
      });
      const contentType = response.headers.get('content-type') || '';
      let payload: unknown = null;
      if (response.status !== 204) {
        if (contentType.includes('json')) payload = await response.json();
        else payload = await response.text();
      }
      if (!response.ok) throw new ApiHttpError(response.status, payload);
      return decode(payload);
    },
  };
}
