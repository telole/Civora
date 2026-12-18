import { sample } from './examples';
import { useState, type FormEvent } from 'react';
import { api, errorMessage, type LiveUser } from './api';
import { DISTRICTS } from './regions';
import { Profile } from './Profile';

export function Logo({ light = false }: { light?: boolean }) {
  return <svg className="brand-logo" viewBox="0 0 100 100" width={light ? 40 : 32} height={light ? 40 : 32} aria-hidden="true">
    <path className="brand-ring" d="M76.05 28.14 A34 34 0 1 0 76.05 71.86" fill="none" stroke={light ? '#fff' : '#12355B'} strokeWidth="12" strokeLinecap="round" />
    <path fillRule="evenodd" fill="#F2994A" d="M50 70 C50 70 37 56 37 46 A13 13 0 0 1 63 46 C63 56 50 70 50 70Z M50 41 a5 5 0 1 0 0.01 0Z" />
    <circle cx="84" cy="50" r="6" fill="#1A8F87" />
  </svg>;
}

type LoginResponse = {user: LiveUser};
type UpdateUser = (user: LiveUser) => void;
const passwordHelp = 'Gunakan minimal 12 karakter, maksimal 128 byte.';
function passwordValid(value: string) {
  return Array.from(value).length >= 12 && new TextEncoder().encode(value).length <= 128;
}
function DistrictField({ value = '' }: { value?: string }) {
  const selected = DISTRICTS.find(d => d === value || d === 'Kec. ' + value) || value;
  return <label className="auth-field"><span className="field-label">Kecamatan (opsional)</span>
    <select name="district" className="select" defaultValue={selected || sample('Kec. Semarang Tengah')}>
      <option value="">Pilih kecamatan</option>
      {selected && !DISTRICTS.includes(selected) && <option>{selected}</option>}
      {DISTRICTS.map(d => <option key={d}>{d}</option>)}
    </select>
  </label>;
}
function DisplayNameField({ value = '' }: { value?: string }) {
  return <label className="auth-field"><span className="field-label">Nama tampilan</span>
    <input className="input" name="displayName" placeholder="Contoh: Warga Taman Kota" defaultValue={value || sample('Warga Taman Kota')} autoComplete="nickname" minLength={2} maxLength={100} required />
    <small className="auth-help">Gunakan nama yang boleh terlihat di forum.</small>
  </label>;
}

export function Auth({ register, registrationOpen, onLogin }: { register: boolean; registrationOpen: boolean; onLogin: UpdateUser }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const data = Object.fromEntries(form.entries());
    if (register && !passwordValid(String(data.password))) { setError(passwordHelp); return; }
    setError('');
    setBusy(true);
    try {
      const session = await api<LoginResponse>(register ? 'auth/register' : 'auth/login', {
        method: 'POST', body: JSON.stringify(data),
      });
      if (!session.user?.id) throw new Error('No session');
      onLogin(session.user);
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  return <div className="auth-shell">
    <section className="auth-panel" aria-label="Tentang CIVORA">
      <a href="#beranda" className="auth-brand"><Logo light /><span className="auth-brand-text"><span>civora</span><small>Kota Semarang</small></span></a>
      <div className="auth-panel-body">
        <h2 className="auth-panel-title">Pantau laporan dari awal sampai tuntas.</h2>
        <ul className="auth-trust">
          <li><span aria-hidden="true">✓</span><span><strong>Riwayat penanganan</strong>Pantau status dan bukti penyelesaian laporan Anda.</span></li>
          <li><span aria-hidden="true">✓</span><span><strong>Satu akun untuk layanan dan komunitas</strong>Ikuti diskusi warga dan kegiatan di wilayah Anda.</span></li>
          <li><span aria-hidden="true">✓</span><span><strong>Akses sesuai tugas</strong>Petugas dan pengelola masuk dengan akun yang dibuat pengelola sistem.</span></li>
        </ul>
      </div>
    </section>
    <div className="auth-main">
      <div className="auth-topline"><a href="#beranda" className="auth-back">Kembali ke Beranda</a>
        <a href="#peta" className="auth-back">Lihat peta tanpa masuk</a></div>
      <section className="auth-card">
        <div><h1 className="auth-title">{register ? 'Daftar sebagai warga' : 'Masuk ke CIVORA'}</h1>
          <p className="auth-sub">{register ? 'Buat akun untuk melapor dan ikut berdiskusi.' : 'Gunakan akun warga, komunitas, petugas, atau admin Anda.'}</p>
        </div>
        {register && !registrationOpen ? <p role="status" className="banner banner-info">Pendaftaran akun baru sedang ditutup. Hubungi pengelola CIVORA untuk meminta akses.</p> : <form id="auth-form" className="auth-form" method="post" onSubmit={submit}>
          {register && <DisplayNameField />}
          <label className="auth-field"><span className="field-label">Nama pengguna</span>
            <input className="input" name="username" defaultValue={sample(register ? 'warga.baru' : 'warga.demo')} placeholder="warga.taman01" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
              minLength={3} maxLength={60} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,59}" required />
            {register && <small className="auth-help">3–60 karakter, dimulai dengan huruf atau angka. Titik, garis bawah, dan tanda hubung juga boleh.</small>}
          </label>
          {register && <DistrictField />}
          <label className="auth-field"><span className="field-label">Kata sandi</span>
            <input className="input" name="password" defaultValue={sample('CivoraDemo2026!')} placeholder="••••••••••••" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 12 : undefined} maxLength={128} required />
            {register && <small className="auth-help">{passwordHelp}</small>}
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Memproses…' : register ? 'Buat Akun' : 'Masuk'}</button>
        </form>}
        {(registrationOpen || register) && <p className="auth-sub">{register ? 'Sudah punya akun? ' : 'Belum punya akun? '}
          <a className="prose-link" href={register ? '#masuk' : '#daftar'}>{register ? 'Masuk' : 'Daftar sebagai warga'}</a>
        </p>}
      </section>
      <p className="auth-help">CIVORA adalah portal warga independen. Akun ini bukan akun pemerintah. Jangan masukkan NIK atau kata sandi milik layanan lain.</p>
    </div>
  </div>;
}

export function Account({ user, onUpdate, onLogout }: { user: LiveUser; onUpdate: UpdateUser; onLogout: () => void }) {
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState({ form: '', error: false, text: '' });
  const feedback = (form: string) => result.form === form && <p className={result.error ? 'auth-error' : 'banner banner-success'} role={result.error ? 'alert' : 'status'}>{result.text}</p>;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const el = e.currentTarget, form = el.id;
    const data = Object.fromEntries(new FormData(el).entries());
    const isPassword = form === 'password-form';
    if (isPassword && !passwordValid(String(data.newPassword))) {
      setResult({ form, error: true, text: passwordHelp });
      return;
    }
    if (isPassword && data.newPassword !== data.confirmPassword) {
      setResult({ form, error: true, text: 'Kata sandi baru dan konfirmasi tidak cocok.' });
      return;
    }
    delete data.confirmPassword;
    setBusy(form);
    try {
      const updated = await api<LoginResponse>('account', { method: 'PATCH', body: JSON.stringify(data) });
      onUpdate(updated.user);
      if (isPassword) el.reset();
      setResult({ form, error: false, text: isPassword ? 'Kata sandi diperbarui. Sesi lain sudah diakhiri.' : 'Profil tersimpan.' });
    } catch (err) { setResult({ form, error: true, text: errorMessage(err) }); }
    finally { setBusy(''); }
  }
  async function logout() {
    if (busy) return;
    setBusy('logout');
    try {
      await api('auth/logout', { method: 'POST' });
      onLogout();
    } catch (err) { setResult({ form: 'logout', error: true, text: errorMessage(err) }); }
    finally { setBusy(''); }
  }
  return <Profile user={user} busy={!!busy} logout={logout} logoutFeedback={feedback('logout')}
    clearFeedback={() => setResult({ form: '', error: false, text: '' })}
    profileForm={
      <form id="profile-form" className="auth-form" method="post" onSubmit={save}>
        <DisplayNameField value={user.displayName} />
        {user.role === 'warga' && <DistrictField value={user.district} />}
        {feedback('profile-form')}
        <button type="submit" className="btn btn-primary" disabled={!!busy}>Simpan Profil</button>
      </form>
    }
    passwordForm={
      <form id="password-form" className="auth-form" method="post" onSubmit={save}>
        <label className="auth-field"><span className="field-label">Kata sandi saat ini</span>
          <input className="input" type="password" name="currentPassword" defaultValue={sample('CivoraDemo2026!')} placeholder="••••••••••••" maxLength={128} autoComplete="current-password" required />
        </label>
        <label className="auth-field"><span className="field-label">Kata sandi baru</span>
          <input className="input" type="password" name="newPassword" defaultValue={sample('CivoraBaru2027!')} placeholder="Minimal 12 karakter" minLength={12} maxLength={128} autoComplete="new-password" required />
          <small className="auth-help">{passwordHelp}</small>
        </label>
        <label className="auth-field"><span className="field-label">Ulangi kata sandi baru</span>
          <input className="input" type="password" name="confirmPassword" defaultValue={sample('CivoraBaru2027!')} placeholder="Ulangi kata sandi baru" minLength={12} maxLength={128} autoComplete="new-password" required />
        </label>
        {feedback('password-form')}
        <button type="submit" className="btn btn-primary" disabled={!!busy}>Ubah Kata Sandi</button>
      </form>
    }
  />;
}
