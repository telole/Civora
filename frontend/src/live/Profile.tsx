import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { LiveUser } from './api';
import { taskReports } from './navigation';
import { districtLabel, taskUrl, useRoleQueues, type RoleQueues } from './WorkspaceData';

const icons = {
  doc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></>,
  pin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
  bell: <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0"/>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></>,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>,
  chev: <polyline points="9 18 15 12 9 6"/>,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9"/>,
};
type IconName = keyof typeof icons;
function Icon({ name }: { name: IconName }) {
  const size = name === 'chev' ? 16 : 18;
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={name === 'chev' ? 2.4 : name === 'check' ? 2.2 : 2}
    strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

type Shortcut = { title: string; sub: string; icon: IconName; href: string; stat: string; count?: number };
function shortcuts(user: LiveUser, q: RoleQueues): Shortcut[] {
  const reports: Shortcut = { title: 'Antrean Tiket', sub: 'Kerjakan & unggah bukti tuntas', icon: 'briefcase',
    href: taskUrl('laporan'), stat: 'Tiket Dinas', count: q.assigned.total };
  const services: Shortcut = { title: 'Layanan Harian', sub: 'Cek tiket bantuan & riwayat', icon: 'check',
    href: taskUrl('layanan'), stat: 'Tiket Layanan', count: q.tickets.total };
  switch (user.role) {
    case 'warga': return [
      { title: 'Laporan Saya', sub: 'Pantau status & bukti tuntas', icon: 'doc', href: taskUrl('laporan'), stat: 'Laporan Saya', count: q.mine.total },
      services,
    ];
    case 'komunitas': return [
      { title: 'Antrean Verifikasi', sub: 'Periksa laporan warga baru', icon: 'check', href: taskUrl('verifikasi'), stat: 'Perlu Verifikasi', count: q.verify?.length },
      { title: 'Tugas Lapangan', sub: 'Tindak lanjut & unggah bukti', icon: 'briefcase', href: taskUrl('tugas'), stat: 'Tugas Aktif', count: q.tasks?.length },
    ];
    case 'admin': return [
      { title: 'Kendali Laporan', sub: 'Tinjau eskalasi & banding', icon: 'shield', href: '#tugas', stat: 'Tugas Laporan', count: q.assigned.total },
      { title: 'Moderasi Forum', sub: 'Periksa topik & komentar', icon: 'chat', href: taskUrl('musyawarah'), stat: 'Moderasi Forum', count: q.moderation.items?.length },
    ];
    default: return taskReports(user) ? [
      reports,
      { title: 'Pengalihan Masuk', sub: 'Terima atau kembalikan laporan', icon: 'doc', href: taskUrl('alih'), stat: 'Pengalihan Masuk', count: q.incoming?.length },
    ] : [
      { ...services, title: 'Layanan Masuk', sub: 'Proses tiket bantuan warga', stat: 'Tiket Aktif', count: q.tickets.activeCount },
      { title: 'Direktori Layanan', sub: 'Panduan dan situs resmi', icon: 'doc', href: '#layanan', stat: 'Layanan Tersedia', count: q.catalog.items?.length },
    ];
  }
}

const labels = {
  warga: ['Warga', 'Pengaturan Warga', 'Keamanan & Bantuan'],
  petugas: ['Dinas', 'Operasional Unit', 'Keamanan Akun'],
  komunitas: ['Komunitas', 'Pengaturan Wilayah', 'Kewenangan & Keamanan'],
  admin: ['Admin', 'Tata Kelola Sistem', 'Keamanan Administrator'],
};
type Editor = 'profile' | 'district' | 'password' | 'privacy';
type ProfileProps = {
  user: LiveUser; busy: boolean; logout: () => void; clearFeedback: () => void;
  logoutFeedback: ReactNode; profileForm: ReactNode; passwordForm: ReactNode;
};

export function Profile({ user, busy, logout, clearFeedback, logoutFeedback, profileForm, passwordForm }: ProfileProps) {
  const q = useRoleQueues(user, 'account');
  const links = shortcuts(user, q);
  const [editor, setEditor] = useState<Editor>();
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, settings, security] = labels[user.role];
  const citizen = user.role === 'warga';
  const tone = 'is-' + user.role;
  const district = districtLabel(user.district);
  const subtitle = [q.agency || title, '@' + user.username, district].filter(Boolean).join(' · ');
  const titles = { profile: 'Ubah Profil', district: 'Wilayah Domisili', password: 'Ubah Kata Sandi', privacy: 'Keamanan Foto & Privasi' };
  const open = (next: Editor) => { clearFeedback(); setEditor(next); };
  const close = () => { if (!busy) setEditor(undefined); };
  useLayoutEffect(() => {
    if (!editor) return;
    const modal = dialog.current;
    modal.showModal();
    modal.querySelector<HTMLElement>(editor === 'district' ? 'select' : 'input')?.focus();
    return () => modal.close();
  }, [editor]);
  const circle = (name: IconName) => <span className={'prof-ico-circle ' + tone}><Icon name={name} /></span>;
  const row = (icon: IconName, label: string, sub: string) => <>
    {circle(icon)}<span className="prof-row-copy"><strong>{label}</strong><small>{sub}</small></span>
    <span className="prof-row-end"><Icon name="chev"/></span>
  </>;
  return <div className="container prof-shell">
    <h1 className="prof-page-title">Profil {title}</h1>
    <section className={'prof-hero ' + tone} aria-label="Ringkasan profil akun">
      <div className="prof-hero-top">
        <span className="prof-hero-avatar" aria-hidden="true">{Array.from(user.displayName.trim())[0]?.toUpperCase()}</span>
        <div className="prof-hero-copy">
          <strong>{citizen ? 'Halo, ' : ''}{user.displayName}</strong><span>{subtitle}</span>
        </div>
      </div>
      <div className="prof-stat-pair">{links.map(link => <a key={link.stat} href={link.href} className="prof-stat-pill">
        {circle(link.icon)}
        <span className="prof-stat-copy"><strong className="tabular">{link.count ?? (q.error ? '–' : '…')}</strong><small>{link.stat}</small></span>
      </a>)}</div>
    </section>
    {q.error && <p role="alert" className="auth-error">{q.error} <button className="prose-link" type="button" onClick={q.retry}>Muat ulang</button></p>}
    <section className="prof-section" aria-label="Akses Cepat">
      <h2 className="prof-sec-title">Akses Cepat</h2>
      <div className="prof-qa-grid">{links.map(link => <a key={link.title} href={link.href} className="prof-qa-card">
        {circle(link.icon)}
        <span className="prof-qa-copy"><strong>{link.title}</strong><small>{link.sub}</small></span>
        <span className={'prof-chev-circle ' + tone}><Icon name="chev"/></span>
      </a>)}</div>
    </section>
    <section className="prof-section" aria-label={settings}>
      <h2 className="prof-sec-title">{settings}</h2>
      <div className="prof-list-card">
        <button type="button" className="prof-list-row" data-open-profile="" onClick={() => open('profile')}>
          {row('user', 'Nama Tampilan', user.displayName)}
        </button>
        {citizen && <button type="button" className="prof-list-row" data-open-district="" onClick={() => open('district')}>
          {row('pin', 'Wilayah Domisili', district ? district + ', Kota Semarang' : 'Pilih kecamatan di Kota Semarang')}
        </button>}
        {user.role === 'komunitas' && <a href="#komunitas" className="prof-list-row">{row('pin', 'Komunitas Lapangan', 'Lihat komunitas wilayah di Semarang')}</a>}
        <a className="prof-list-row" href="#notifikasi">{row('bell', 'Notifikasi Perubahan Status', 'Lihat pemberitahuan terbaru untuk akun Anda')}</a>
      </div>
    </section>
    <section className="prof-section" aria-label={security}>
      <h2 className="prof-sec-title">{security}</h2>
      <div className="prof-list-card">
        <button type="button" className="prof-list-row" data-open-password="" onClick={() => open('password')}>
          {row('lock', 'Ubah Kata Sandi', 'Perbarui kata sandi akun CIVORA')}
        </button>
        <button type="button" className="prof-list-row" onClick={() => open('privacy')}>
          {row('shield', titles.privacy, 'Penghapusan metadata EXIF foto otomatis aktif')}
        </button>
      </div>
    </section>
    {logoutFeedback}
    <button type="button" className="prof-action-bar is-danger" id="live-logout" onClick={logout} disabled={busy}>
      <Icon name="logout"/><span>Keluar Akun{citizen ? '' : ' ' + title}</span>
    </button>
    {editor && <dialog ref={dialog} className="modal-dialog" aria-labelledby="profile-modal-title"
      onCancel={e => { e.preventDefault(); close(); }}>
      <div className="modal-head">
        <h2 id="profile-modal-title" className="modal-title">{titles[editor]}</h2>
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Tutup" data-close-profile="" onClick={close} disabled={busy}>✕</button>
      </div>
      <div className="modal-body">
        {editor === 'privacy' ? <>
          <p>CIVORA menghapus metadata foto saat memproses unggahan. Bukti Tuntas dapat dilihat publik. Hindari wajah, pelat nomor, dan informasi pribadi dalam foto.</p>
          <button type="button" className="btn btn-primary" onClick={close}>Mengerti</button>
        </> : editor === 'password' ? passwordForm : profileForm}
      </div>
    </dialog>}
  </div>;
}
