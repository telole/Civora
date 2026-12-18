import { useCallback, useSyncExternalStore } from 'react';
import { api, errorMessage, type LiveUser } from './api';

export type Queue<T> = {
  items?: T[];
  total?: number;
  activeCount?: number;
  pageSize?: number;
  units?: { id: string; label: string }[];
  error?: string;
};
type Subscription = {
  state: Queue<unknown>;
  listeners: Set<() => void>;
  refresh: () => void;
  dispose: () => void;
};

// Share one authenticated snapshot between matching sidebar badges, dashboard and
// task tabs. Keep nothing on disk or after the last viewer leaves this account.
const queues = new Map<string, Subscription>();
const empty: Queue<unknown> = {};

function subscribe(key: string, path: string, notify: () => void) {
  let queue = queues.get(key);
  if (!queue) {
    let lastRequest: AbortController | undefined;
    const listeners = new Set<() => void>();
    async function refresh() {
      lastRequest?.abort();
      const controller = new AbortController();
      lastRequest = controller;
      try {
        const data = await api<Queue<unknown>>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        queue.state = { ...data, items: data.items ?? [] };
      } catch (err) {
        if (controller.signal.aborted) return;
        queue.state = { error: errorMessage(err) };
      }
      listeners.forEach(listener => listener());
    }
    const resume = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(resume, 30000);
    window.addEventListener('civora:refresh', refresh);
    document.addEventListener('visibilitychange', resume);
    function dispose() {
      lastRequest?.abort();
      window.clearInterval(timer);
      window.removeEventListener('civora:refresh', refresh);
      document.removeEventListener('visibilitychange', resume);
    }
    queue = { state: empty, listeners, refresh, dispose };
    queues.set(key, queue);
    void refresh();
  }
  queue.listeners.add(notify);
  return () => {
    queue.listeners.delete(notify);
    if (!queue.listeners.size) {
      queue.dispose();
      queues.delete(key);
    }
  };
}

const publicPaths = new Set(['reports?scope=all', 'services', 'community/programs', 'community/topics']);
export function useQueue<T = unknown>(user: LiveUser | null, path: string | null) {
  const key = path && (user || publicPaths.has(path)) ? (user?.id ?? '@guest') + ':' + path : '';
  const listen = useCallback((notify: () => void) => key ? subscribe(key, path, notify) : () => {}, [key, path]);
  const snapshot = useSyncExternalStore(listen, () => queues.get(key)?.state ?? empty);
  const refresh = useCallback(() => queues.get(key)?.refresh(), [key]);
  return { ...(snapshot as Queue<T>), refresh };
}
