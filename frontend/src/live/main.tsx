import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans/index.css';
import { api, errorMessage, type LiveUser } from './api';
import { hasAccess, signedInOnly } from './navigation';
import { Account, Auth } from './Auth';
import { NotificationList, useFeed, Workspace } from './Workspace';
import Chrome from './Chrome';
import Landing from './Landing';
import { Intro } from './Intro';
import Reports from './Reports';
import { ReportDraftProvider } from './ReportWizard';
import Services from './Services';
import Community from './Community';
import './live.css';

const routeNames: Record<string, string> = {
  beranda: 'Beranda', akun: 'Akun Saya', tugas: 'Ruang Tugas', lapor: 'Buat Laporan',
  laporan: 'Laporan', peta: 'Peta Laporan', analitik: 'Data Wilayah', dashboard: 'Ringkasan',
  layanan: 'Layanan', masuk: 'Masuk', daftar: 'Daftar', komunitas: 'Komunitas',
  musyawarah: 'Forum Warga', notifikasi: 'Notifikasi',
};
// Keep links from the published mockup working without enabling its local
// simulation. New paths still go through the live session and role guards.
function routeName() {
  const route = location.hash.slice(1) || 'beranda';
  const queryAt = route.indexOf('?');
  const requested = (queryAt < 0 ? route : route.slice(0, queryAt)).replace(/\/+$/, '');
  const tail = queryAt < 0 ? '' : route.slice(queryAt);
  const legacy: Record<string, string> = {
    landing: 'beranda',
    login: 'masuk',
    aksi: 'komunitas/kampanye',
    transparansi: 'analitik',
    forum: 'musyawarah',
  };
  return (Object.hasOwn(legacy, requested) ? legacy[requested] : requested || 'beranda') + tail;
}

type Session = LiveUser | null;
type Props = {
  user: Session; route: string; registrationOpen: boolean;
  onChange: (user: Session) => void;
};

function Portal({ user, route, registrationOpen, onChange }: Props) {
  const path = route.split('?')[0], head = path.split('/')[0];
  const feed = useFeed(user, route);
  const props = { user, route };
  function content() {
    if (!hasAccess(path, user)) return <div className="container"><div className="empty-state">
      <h1>Halaman ini tidak tersedia untuk akun Anda</h1>
      <p>Halaman ini memerlukan peran atau penugasan yang berbeda.</p>
      <a href="#dashboard" className="btn btn-primary">Buka Ringkasan</a>
    </div></div>;
    if (path === 'beranda') return <Landing user={user} registrationOpen={registrationOpen} />;
    if (user) {
      if (path === 'dashboard' || path === 'tugas') return <Workspace user={user} route={route} tasks={path === 'tugas'} />;
      if (path === 'akun') return <Account user={user} onUpdate={onChange} onLogout={() => { onChange(null); location.hash = '#beranda'; }} />;
      if (path === 'notifikasi') return <NotificationList feed={feed} />;
    }
    if (['peta', 'lapor', 'laporan', 'analitik'].includes(head) || path === 'tugas/laporan') return <Reports {...props} />;
    if (head === 'layanan' || /^tugas\/layanan(?:\/|$)/.test(path)) return <Services {...props} />;
    if (['komunitas','musyawarah'].includes(head) || path === 'tugas/moderasi') return <Community {...props} />;
    return <div className="container"><div className="empty-state">
      <h1>Halaman tidak ditemukan</h1><a href="#beranda" className="btn btn-primary">Ke Beranda</a>
    </div></div>;
  }
  return <>
    <Intro active={path === 'beranda'} />
    <ReportDraftProvider>
      <Chrome user={user} path={path} route={route} unread={feed.items?.filter(n => !n.read).length}>
        <div key={route} className="live-view">{content()}</div>
      </Chrome>
    </ReportDraftProvider>
  </>;
}

function LiveApp() {
  const [route, setRoute] = useState(routeName);
  const [current, setCurrent] = useState<Session | undefined>(undefined);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const returnTo = useRef('');
  const generation = useRef(0);
  const path = route.split('?')[0];
  const isAuth = path === 'masuk' || path === 'daftar';
  const needsLogin = current === null && signedInOnly(path);
  function setUser(user: Session) {
    generation.current++;
    setCurrent(user);
    setFailure('');
  }
  useEffect(() => {
    const sync = () => setRoute(routeName());
    const expired = () => setUser(null);
    const refresh = async () => {
      const id = ++generation.current;
      try {
        const { user, registrationOpen } = await api<{user: Session; registrationOpen: boolean}>('session');
        if (id !== generation.current) return;
        setRegistrationOpen(registrationOpen);
        setCurrent(user);
        setFailure('');
      } catch (error) {
        if (id !== generation.current) return;
        // Never fall back to seeded roles or browser storage on an API outage.
        setFailure(errorMessage(error));
      }
    };
    const resume = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('hashchange', sync);
    window.addEventListener('civora:unauthorized', expired);
    document.addEventListener('visibilitychange', resume);
    const restored = (e: PageTransitionEvent) => { if (e.persisted) void refresh(); };
    window.addEventListener('pageshow', restored);
    void refresh();
    return () => {
      generation.current++;
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('civora:unauthorized', expired);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', restored);
    };
  }, [retry]);
  useLayoutEffect(() => {
    document.body.classList.toggle('is-landing', path === 'beranda');
    document.body.classList.toggle('is-auth', isAuth || needsLogin);
    document.body.dataset.role = current?.role ?? 'guest';
    document.title = (routeNames[path.split('/')[0]] || 'Portal Warga') + ' | CIVORA Kota Semarang';
    if (!failure && needsLogin) {
      returnTo.current = route;
      location.replace('#masuk');
      return;
    }
    if (isAuth && current) {
      const next = returnTo.current;
      returnTo.current = '';
      location.replace('#' + (next && hasAccess(next.split('?')[0], current) ? next : 'dashboard'));
      return;
    }
    if (!isAuth && !needsLogin) returnTo.current = '';
    window.scrollTo(0, 0);
  }, [route, current?.id, isAuth, needsLogin, failure]);
  if (failure) return <main className="container" id="main-content">
    <div className="panel panel-pad" role="alert"><h1>Koneksi ke CIVORA belum tersedia</h1>
      <p>{failure}</p><button className="btn btn-primary" onClick={() => {setFailure(''); setCurrent(undefined); setRetry(v => v + 1);}}>Coba Lagi</button>
    </div>
  </main>;
  if (current === undefined || needsLogin || (isAuth && current)) return <p className="container" role="status">Memuat CIVORA…</p>;
  if (isAuth) return <main className="app-main" id="main-content"><Auth key={path} register={path === 'daftar'} registrationOpen={registrationOpen} onLogin={setUser} /></main>;
  return <Portal key={current?.id || 'public'} user={current} route={route} registrationOpen={registrationOpen} onChange={setUser} />;
}

const root = document.getElementById('portal-root');
if (!root) throw new Error('Missing CIVORA root');
createRoot(root).render(<LiveApp />);
