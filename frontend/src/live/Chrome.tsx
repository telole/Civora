import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Logo } from './Auth';
import type { LiveUser } from './api';
import { roleLabel, taskReports } from './navigation';
import { matchesService, normalized, reportHref, serviceHref, usePortalDirectory } from './PortalDirectory';
import { useQueue } from './useQueue';
import { useRoleQueues, type RoleQueues } from './WorkspaceData';
import './PortalShell.css';

const icons = {
  dashboard: 'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1z M15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1z M4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1z M15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1z',
  peta: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
  lapor: 'M12 5v14M5 12h14',
  laporan: 'M8 6h13M8 12h13M8 18h13M3 6h.01 M3 12h.01 M3 18h.01',
  layanan: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8',
  musyawarah: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  komunitas: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  analitik: 'M18 20V10M12 20V4M6 20v-6',
  akun: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  notifikasi: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  tutup: 'M18 6 6 18 M6 6l12 12',
  tugas: 'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2',
  cari: 'M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M21 21l-4.35-4.35',
  cek: 'M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4 12 14.01 9 11.01',
  banding: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  eskalasi: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01',
  duplikat: 'M15 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M6 21V9a9 9 0 0 0 9 9',
};

type SymbolName = keyof typeof icons;
function Icon({ name, size = 18, weight = name === 'lapor' ? 2.2 : 2 }: { name: SymbolName; size?: number; weight?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[name]} />
  </svg>;
}

type Link = [path: string, label: string, icon: SymbolName, count?: number];
type Menu = {
  label: string;
  cta: Link;
  tone: string;
  groups: [string, Link[]][];
  mobile: Link[];
};
type Props = { user: LiveUser | null; path: string; route?: string; unread?: number; children: ReactNode };

function menu(user: LiveUser | null, queues?: RoleQueues): Menu {
  const list: Link = ['laporan', 'Daftar Laporan', 'laporan'];
  const map: Link = ['peta', 'Peta Laporan', 'peta'];
  const forum: Link = ['musyawarah', 'Forum Warga', 'musyawarah'];
  const community: Link = ['komunitas', 'Komunitas Lapangan', 'komunitas'];
  const services: Link = ['layanan', 'Layanan Harian', 'layanan'];
  const analytics: Link = ['analitik', 'Data Wilayah', 'analitik'];
  const account: Link = [user ? 'akun' : 'masuk', 'Akun', 'akun'];
  const mobileMap: Link = ['peta', 'Peta', 'peta'];
  const mobile: Link[] = [mobileMap, ['layanan', 'Layanan', 'layanan'], ['lapor', 'Lapor', 'lapor'], forum, account];
  const tab = (name: string) => 'tugas?tab=' + name;
  if (!user) return {
    label: 'Mode Baca Publik', cta: ['masuk', 'Masuk Akun', 'akun'], tone: 'btn-primary', mobile,
    groups: [
      ['Jelajah Publik', [['beranda', 'Beranda Publik', 'dashboard'], map, services, forum, community]],
      ['Lainnya', [list, analytics, ['masuk', 'Masuk Akun', 'akun']]],
    ],
  };
  if (user.role === 'warga') return {
    label: 'Warga Semarang', cta: ['lapor', 'Buat Laporan', 'lapor'], tone: 'btn-action', mobile,
    groups: [
      ['Aktivitas Saya', [['dashboard', 'Beranda Warga', 'dashboard'], ['lapor', 'Buat Laporan Baru', 'lapor'], list,
        [tab('laporan'), 'Laporan Saya', 'layanan'], services]],
      ['Lingkungan', [map, forum, community]],
      ['Lainnya', [[tab('pantau'), 'Saya Pantau', 'cek'], analytics, ['akun', 'Akun Warga', 'akun']]],
    ],
  };
  if (user.role === 'komunitas') return {
    label: 'Komunitas Lapangan', cta: [tab('verifikasi'), 'Verifikasi', 'cek', queues?.verify?.length], tone: 'btn-teal',
    groups: [
      ['Meja Lapangan', [['dashboard', 'Meja Komunitas', 'dashboard'],
        [tab('verifikasi'), 'Antrean Verifikasi', 'cek', queues?.verify?.length],
        [tab('tugas'), 'Tugas Komunitas', 'tugas', queues?.tasks?.length]]],
      ['Wilayah & Warga', [list, ['peta', 'Peta Wilayah', 'peta'], community, forum]],
      ['Lainnya', [services, ['akun', 'Akun Komunitas', 'akun']]],
    ],
    mobile: [['dashboard', 'Meja', 'dashboard'], [tab('verifikasi'), 'Verifikasi', 'cek'], mobileMap,
      ['komunitas', 'Komunitas', 'komunitas'], account],
  };
  if (user.role === 'petugas') {
    const reports = taskReports(user);
    const queue: Link = reports
      ? [tab('laporan'), 'Antrean Tiket', 'tugas', queues?.assigned.items?.length]
      : [tab('layanan'), 'Layanan Masuk', 'layanan', queues?.tickets.activeCount];
    return {
      label: 'Petugas Dinas', cta: [queue[0], 'Antrean Dinas', 'tugas', queue[3]], tone: 'btn-primary',
      groups: [
        ['Operasional Dinas', [['dashboard', 'Meja Dinas', 'dashboard'], queue,
          reports ? [tab('alih'), 'Pengalihan Masuk', 'layanan', queues?.incoming?.length] : ['tugas', 'Ruang Tugas', 'tugas'], ['peta', 'Peta Titik Dinas', 'peta']]],
        ['Pemantauan', [list, community]],
        ['Lainnya', [analytics, services, ['akun', 'Akun Dinas', 'akun']]],
      ],
      mobile: [['dashboard', 'Dinas', 'dashboard'], [queue[0], 'Antrean', 'tugas'], mobileMap, ['laporan', 'Laporan', 'laporan'], account],
    };
  }
  return {
    label: 'Admin / Moderator', cta: [tab('eskalasi'), 'Eskalasi', 'eskalasi', queues?.escalations?.length], tone: 'btn-danger-solid',
    groups: [
      ['Pusat Kendali', [['dashboard', 'Ringkasan Kendali', 'dashboard'],
        [tab('eskalasi'), 'Eskalasi', 'eskalasi', queues?.escalations?.length],
        [tab('banding'), 'Banding Ditolak', 'banding', queues?.appeals?.length],
        [tab('duplikat'), 'Duplikat / Gabung', 'duplikat', queues?.merged?.length]]],
      ['Tata Kelola', [list, ['peta', 'Peta Kota', 'peta'], [tab('musyawarah'), 'Moderasi Forum', 'musyawarah', queues?.moderation.items?.length],
        [tab('verifikasi'), 'Antrean Verifikasi', 'laporan', queues?.verify?.length], ['komunitas/kelola', 'Kelola Program', 'layanan']]],
      ['Lainnya', [analytics, community, ['akun', 'Akun Admin', 'akun']]],
    ],
    mobile: [['dashboard', 'Kendali', 'dashboard'], [tab('eskalasi'), 'Eskalasi', 'eskalasi'],
      ['laporan', 'Laporan', 'laporan'], [tab('musyawarah'), 'Moderasi', 'banding'], account],
  };
}

type Topic = { id: string; title: string; district: string; commentCount: number };
type Program = { id: string; title: string; district: string; kind: string };
function QuickSearch({ close, user }: { close: () => void; user: LiveUser | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState('');
  const { reports, services } = usePortalDirectory(user);
  const topics = useQueue<Topic>(user, 'community/topics');
  const programs = useQueue<Program>(user, 'community/programs');
  const sources = [reports, services, topics, programs];
  const query = normalized(term);
  const results = [
    ...(reports.items ?? []).filter(r => normalized([r.id, r.title, r.district, r.kelurahan].join(' ')).includes(query))
      .map(r => ({ title: r.title, sub: r.district + ' · ' + r.id, kind: 'Laporan', href: reportHref(r.id) })),
    ...(services.items ?? []).filter(s => matchesService(s, query))
      .map(s => ({ title: s.title, sub: s.agency, kind: 'Layanan', href: serviceHref(s.slug) })),
    ...(topics.items ?? []).filter(t => normalized([t.title, t.id, t.district].join(' ')).includes(query))
      .map(t => ({ title: t.title, sub: t.district + ' · ' + t.commentCount + ' tanggapan', kind: 'Forum Warga', href: '#musyawarah/' + encodeURIComponent(t.id) })),
    ...(programs.items ?? []).filter(p => normalized([p.title, p.district].join(' ')).includes(query))
      .map(p => ({ title: p.title, sub: p.district, kind: p.kind === 'campaign' ? 'Kampanye' : 'Komunitas',
        href: p.kind === 'campaign' ? '#komunitas/kampanye' : '#komunitas' })),
  ].slice(0, 8);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    input.current?.focus();
    return () => element.close();
  }, []);
  return <dialog className="modal-dialog portal-search" id="civora-modal" aria-labelledby="modal-title" ref={dialog}
    onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="modal-head">
      <div><h2 id="modal-title" className="modal-title">Pencarian Cepat CIVORA</h2>
        <p className="modal-subtitle">Cari kode laporan, wilayah, layanan harian, forum, komunitas, atau kampanye relawan.</p></div>
      <button id="modal-close-btn" className="icon-btn" type="button" aria-label="Tutup dialog" onClick={close}><Icon name="tutup" weight={2.2} /></button>
    </div>
    <form className="modal-body" role="search" onSubmit={e => {
      e.preventDefault();
      if (query && results.length) { location.hash = results[0].href; close(); }
    }}>
      <div className="field">
        <label htmlFor="gs-input" className="field-label">Kata Kunci Pencarian</label>
        <input ref={input} className="input" type="search" id="gs-input" placeholder="Ketik kode CVR, kecamatan, drainase, loket..." autoComplete="off" value={term} maxLength={140} onChange={e => setTerm(e.target.value)} />
        <div id="gs-results" className="search-result-list" role="region" aria-label="Hasil pencarian">
          {results.map((r, i) => <a key={r.href + ':' + i} className="search-result-item" href={r.href} onClick={close} data-gs-link="">
            <span><strong>{r.title}</strong><small>{r.sub}</small></span><span className="dossier-code">{r.kind}</span>
          </a>)}
          {!results.length && <p role="status">{sources.some(s => !s.error && !s.items) ? 'Mencari…' : 'Tidak ditemukan hasil. Coba kode CVR atau nama kecamatan.'}</p>}
          {sources.some(s => s.error) && <p role="alert">Sebagian data tidak tersedia. <button type="button" className="prose-link" onClick={() => sources.filter(s => s.error).forEach(s => s.refresh())}>Coba lagi</button></p>}
        </div>
      </div>
    </form>
  </dialog>;
}

function Shell({ user, path, route = path, unread, children, queues }: Props & { queues?: RoleQueues }) {
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [large, setLarge] = useState(() => {
    try { return localStorage.getItem('civora_large_text') === '1'; } catch { return false; }
  });
  const [scrolled, setScrolled] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const landing = path === 'beranda';
  const canFile = !user || user.role === 'warga';
  const cfg = menu(user, queues);
  const [action, label, icon, count] = cfg.cta;
  const tab = new URLSearchParams(route.split('?')[1]).get('tab');
  const active = (id: string) => {
    if (id.includes('?')) return path === 'tugas' && id === 'tugas?tab=' + tab;
    if (id === 'komunitas/kelola' || path === 'komunitas/kelola') return path === id;
    if (id === 'tugas') return path === id && !tab;
    return path === id || path.startsWith(id + '/');
  };
  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 40);
    const shortcut = (e: KeyboardEvent) => {
      if (!drawer && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch(true);
      }
    };
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('keydown', shortcut);
    };
  }, [drawer]);
  useEffect(() => {
    document.documentElement.classList.toggle('text-lg-mode', large);
    return () => document.documentElement.classList.remove('text-lg-mode');
  }, [large]);
  useEffect(() => { setDrawer(false); setSearch(false); }, [route]);
  function closeDrawer() {
    setDrawer(false);
    requestAnimationFrame(() => menuBtn.current?.focus());
  }
  useEffect(() => {
    if (!drawer) return;
    closeBtn.current?.focus();
    const onEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer(); };
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onResize = () => { if (desktop.matches) setDrawer(false); };
    document.addEventListener('keydown', onEscape);
    desktop.addEventListener('change', onResize);
    return () => {
      document.removeEventListener('keydown', onEscape);
      desktop.removeEventListener('change', onResize);
    };
  }, [drawer]);
  function scrollTo(id: string) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
  }
  return <>
    <a href="#main-content" className="skip-link" inert={drawer} onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>Langsung ke konten utama</a>
    <header className={'topbar' + (scrolled ? ' is-scrolled' : '')} inert={drawer}>
      <div className="topbar-inner">
        <div className="topbar-start">
          {!landing && <button type="button" id="sidebar-open-btn" className="icon-btn mobile-only-btn portal-only" onClick={() => setDrawer(true)}
            aria-expanded={drawer} aria-controls="portal-sidebar" ref={menuBtn} aria-label="Buka menu modul"><Icon name="menu" size={20} weight={2.2} /></button>}
          <a
            href="#beranda"
            className="brand"
            aria-label="Beranda CIVORA Kota Semarang"
            onClick={landing ? e => {
              e.preventDefault();
              if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
              window.scrollTo(0, 0);
              location.reload();
            } : undefined}
          >
            <Logo /><span className="brand-text"><span className="brand-name">civora</span><span className="brand-sub">Kota Semarang</span></span>
          </a>
        </div>
        {landing ? <nav className="landing-top-nav landing-only" aria-label="Navigasi bagian beranda">
          <button type="button" className="landing-nav-link" data-scroll-sec="sec-layanan" onClick={() => scrollTo('sec-layanan')}>Layanan</button>
          <button type="button" className="landing-nav-link" data-scroll-sec="sec-bukti" onClick={() => scrollTo('sec-bukti')}>Bukti Tuntas</button>
          <button type="button" className="landing-nav-link" data-scroll-sec="sec-mulai" onClick={() => scrollTo('sec-mulai')}>Bantuan &amp; Privasi</button>
        </nav> : <button type="button" className="topbar-search portal-only" id="global-search-btn" aria-label="Cari laporan, layanan, atau wilayah" onClick={() => setSearch(true)}>
          <Icon name="cari" size={16} weight={2.2} /><span className="topbar-search-text">Cari laporan, jalan, atau layanan...</span>
        </button>}
        <div className="topbar-actions">
          {landing ? <>
            <a className="landing-nav-link landing-only landing-login-link" href={user ? '#dashboard' : '#masuk'}>{user ? 'Ringkasan' : 'Masuk'}</a>
            <a href={canFile ? '#lapor' : '#tugas'} className="btn btn-action landing-only landing-cta-btn">{canFile ? 'Buat Laporan' : 'Ruang Tugas'}</a>
          </> : <>
            <button className="icon-btn text-size-btn portal-only" id="text-size-toggle" aria-pressed={large} aria-label={large ? 'Kembalikan ukuran teks normal' : 'Perbesar ukuran teks agar lebih mudah dibaca'}
              onClick={() => {
                setLarge(!large);
                try { localStorage.setItem('civora_large_text', large ? '0' : '1'); } catch { /* This preference is optional. */ }
              }}>{large ? 'A-' : 'A+'}</button>
            <button type="button" className="icon-btn mobile-search-btn portal-only" id="mobile-search-btn" aria-label="Cari cepat" onClick={() => setSearch(true)}><Icon name="cari" weight={2.2} /></button>
            <a href={'#' + action} className={'btn ' + cfg.tone + ' topbar-lapor-btn portal-only'}><Icon name={icon} />
              <span>{label}{count != null && ' (' + count + ')'}</span></a>
            <a href="#notifikasi" className="icon-btn notif-btn portal-only" aria-label={user ? 'Notifikasi' + (unread ? ': ' + unread + ' belum dibaca' : '') : 'Masuk untuk melihat notifikasi'}>
              <Icon name="notifikasi" weight={2.1} />{!!unread && <span className="notif-dot tabular" id="topbar-notif-count">{unread}</span>}
            </a>
            <a href={user ? '#akun' : '#masuk'} className="role-chip portal-only" id="role-trigger-btn" aria-label={user ? 'Akun Saya' : 'Masuk ke CIVORA'}>
              <span className="role-avatar" id="topbar-avatar">{user?.displayName.charAt(0).toUpperCase() || 'T'}</span>
              <span className="role-chip-meta"><span className="role-chip-name" id="topbar-user-name">{user?.displayName || 'Tamu Publik'}</span>
                <span className="role-chip-role" id="topbar-role-label">{user ? [roleLabel[user.role], user.agencyId?.toUpperCase()].filter(Boolean).join(' ') : cfg.label}</span></span>
            </a>
          </>}
        </div>
      </div>
    </header>
    {drawer && <div className="sidebar-backdrop" id="sidebar-backdrop" aria-hidden="true" onClick={closeDrawer} />}
    <div className="portal-shell">
      {!landing && <aside id="portal-sidebar" className={'portal-sidebar portal-only' + (drawer ? ' is-open' : '')} aria-label="Navigasi modul CIVORA">
        <div className="sidebar-mobile-head">
          <strong className="sidebar-mobile-title">Modul CIVORA</strong>
          <button className="icon-btn" id="sidebar-close-btn" ref={closeBtn} aria-label="Tutup menu modul" onClick={closeDrawer}><Icon name="tutup" weight={2.2} /></button>
        </div>
        <nav className="sidebar-nav" aria-label="Daftar modul">
          <div className={'sidebar-role-pill is-' + (user?.role ?? 'guest')}><span>Ruang Kerja</span><strong>{cfg.label}</strong></div>
          {cfg.groups.map(([group, links]) => <div className="sidebar-group" key={group}>
            <span className="sidebar-group-label">{group}</span>
            {links.map(([id, text, symbol, badge]) => <a key={id} href={'#' + id} data-nav={id.split('?')[0]}
              onClick={() => setDrawer(false)} aria-current={active(id) ? 'page' : undefined} className={'side-link' + (active(id) ? ' is-active' : '')}>
              <Icon name={symbol} /><span>{text}</span>
              {!!badge && <span className={'side-badge tabular' + (symbol === 'eskalasi' ? ' is-danger' : '')}>{badge}</span>}
            </a>)}
          </div>)}
        </nav>
      </aside>}
      <div className="workspace-col" inert={drawer}>
        <main id="main-content" className="app-main" tabIndex={-1}>{children}</main>
        {!landing && <footer className="portal-footer">
          <span><strong>CIVORA Kota Semarang</strong> &middot; Layanan Publik, Peta Laporan &amp; Forum Warga</span>
          <div className="footer-meta-actions"><span>Portal warga independen, bukan kanal pengaduan resmi.</span></div>
        </footer>}
      </div>
    </div>
    {!landing && <nav className="mobile-bottom-nav portal-only" aria-label="Navigasi utama mobile" inert={drawer}>
      {cfg.mobile.map(([id, text, symbol], index) => <a key={id} href={'#' + id} data-nav={id.split('?')[0]}
        aria-current={active(id) ? 'page' : undefined} className={(index === 2 ? 'mob-fab' : 'mob-nav-item') + (active(id) ? ' is-active' : '')}>
        {index === 2 ? <><span className="mob-fab-circle"><Icon name={symbol} /></span><span className="mob-fab-label">{text}</span></> :
          <><Icon name={symbol} /><span>{text}</span></>}
      </a>)}
    </nav>}
    {search && <QuickSearch user={user} close={() => setSearch(false)} />}
  </>;
}

function WorkerChrome(props: Props) {
  const queues = useRoleQueues(props.user, 'tasks');
  return <Shell {...props} queues={queues} />;
}

export default function Chrome(props: Props) {
  return props.user && props.user.role !== 'warga' && props.path !== 'beranda'
    ? <WorkerChrome {...props} /> : <Shell {...props} />;
}
