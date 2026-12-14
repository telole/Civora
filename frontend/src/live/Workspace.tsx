import { useEffect, useState } from 'react';
import { api, errorMessage, shortDate, type LiveNotification, type LiveUser } from './api';
import { portalLink } from './navigation';
import { relativeTime, useRoleQueues } from './WorkspaceData';
import { Dashboard } from './Dashboard';
import { TaskWorkspace } from './TaskWorkspace';
import './Workspace.css';

export type Feed = {
  items?: LiveNotification[];
  error?: string;
  read: (item: LiveNotification) => Promise<void>;
  refresh: () => void;
};

export function useFeed(user: LiveUser | null, route: string): Feed {
  const [items, setItems] = useState<LiveNotification[]>();
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const refresh = () => setTick(n => n + 1);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running) return;
      running = true;
      try {
        const data = await api<{items: LiveNotification[]}>('notifications', { signal: controller.signal });
        if (!controller.signal.aborted) { setItems(data.items || []); setError(''); }
      } catch (e) {
        if (!controller.signal.aborted) setError(errorMessage(e));
      } finally { running = false; }
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30000);
    window.addEventListener('civora:refresh', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('civora:refresh', load);
      controller.abort();
    };
  }, [user?.id, route, tick]);
  async function read(item: LiveNotification) {
    if (item.read) return;
    await api('notifications/' + encodeURIComponent(item.id) + '/read', { method: 'POST' });
    setItems(old => old?.map(it => it.id === item.id ? { ...it, read: true } : it));
  }
  return { items, error, read, refresh };
}

function NoticeText({ item }: { item: LiveNotification }) {
  const full = item.title + (item.message && item.message !== item.title ? ' · ' + item.message : '');
  return <span className="ledger-title" title={full}>
    {full.replace(/\b(?:CVR|LYN)-[a-f0-9]{32}\b/gi, id => id.slice(0, 4) + '…' + id.slice(-5))}
  </span>;
}

export function NotificationList({ feed }: { feed: Feed }) {
  const [markError, setMarkError] = useState('');
  const [marking, setMarking] = useState(false);
  const unread = feed.items?.filter(item => !item.read) || [];
  async function markAll() {
    if (marking) return;
    setMarking(true);
    try {
      // Bounded sequential writes: no duplicate events or parallel write storm.
      for (const item of unread) await feed.read(item);
      setMarkError('');
    } catch (error) { setMarkError(errorMessage(error)); }
    finally { setMarking(false); feed.refresh(); }
  }
  const summary = unread.length ? unread.length + ' pemberitahuan belum dibaca.' : 'Semua pemberitahuan sudah dibaca.';
  return <div className="container ws-inbox">
    <div className="page-head">
      <div>
        <h1>Pusat Notifikasi</h1>
        <p>{feed.items && summary} Riwayat pembaruan laporan, layanan harian, komunitas, dan Forum Warga.</p>
      </div>
      <div className="ws-actions ws-center">
        {(unread.length > 0 || marking) && <button type="button" className="btn btn-primary btn-sm" id="btn-mark-all-read" onClick={markAll} disabled={marking}>
          {marking ? 'Menandai…' : 'Tandai Semua Dibaca'}
        </button>}
        <a href="#dashboard" className="btn btn-outline btn-sm">Kembali ke Beranda</a>
      </div>
    </div>
    {feed.error && <div className="auth-error" role="alert">{feed.error} <button className="prose-link" onClick={feed.refresh}>Muat ulang</button></div>}
    {markError && <div className="auth-error" role="alert">{markError}</div>}
    {feed.items?.length ? <div className="ledger">
      {feed.items.map(item =>
        <a key={item.id} href={portalLink(item.link)} data-notif-id={item.id}
          className={'ledger-row live-notification notif-row ' + (item.read ? 'is-read' : 'is-unread')}
          onClick={async e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            try { await feed.read(item); }
            catch (err) { setMarkError(errorMessage(err)); return; }
            window.location.hash = portalLink(item.link);
          }}>
          <div className="ledger-main">
            <div className="ws-notification-title">
              {!item.read && <span className="notif-unread-dot" aria-label="Belum dibaca" />}
              <NoticeText item={item}/>
            </div>
            <div className="ledger-sub">{relativeTime(item.createdAt)} · <time className="tabular" dateTime={item.createdAt}>{shortDate(item.createdAt)}</time></div>
          </div>
          <span className="ops-text-action">Buka</span>
        </a>)}
    </div> : !feed.error && (feed.items ? <div className="empty-state">
      <h2>Belum ada notifikasi</h2>
      <p>Pembaruan laporan, tiket layanan, dan kegiatan akan tercatat di sini.</p>
      <a href="#peta" className="btn btn-primary btn-sm">Pantau Laporan di Peta</a>
    </div> : <p role="status">Memuat pemberitahuan…</p>)}
  </div>;
}

type WorkspaceProps = { user: LiveUser; tasks: boolean; route: string };
export function Workspace({ user, tasks, route }: WorkspaceProps) {
  const q = useRoleQueues(user, tasks ? 'tasks' : 'dashboard');
  return tasks ? <TaskWorkspace user={user} q={q} route={route}/> : <Dashboard user={user} q={q}/>;
}
