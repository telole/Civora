import { useLayoutEffect, useReducer, useRef, useState, type FormEvent } from "react";
import { renderMarkup } from "../renderMarkup";

const maskPhone = (p: string) => {
  const d = p.replace(/\D/g, "").replace(/^0/, "");
  if (d.length < 6) return `+62 ${d}`;
  return `+62 ${d.slice(0, 3)}-****-${d.slice(-4)}`;
};

const staffRoles = [
  { id: "komunitas", title: "Komunitas Lapangan", desc: "RT/RW, relawan, pengurus kampung" },
  { id: "petugas", title: "Petugas Dinas Teknis", desc: "Menindaklanjuti dan unggah bukti tuntas" },
  { id: "admin", title: "Admin / Moderator", desc: "Kualitas data, duplikat, banding" },
] as const;

interface AuthState {
  tab: "warga" | "staff";
  step: 1 | 2;
  phone: string;
  consent: boolean;
  staffRole: (typeof staffRoles)[number]["id"];
  resendAt: number;
  error: string;
}
interface FormProps {
  auth: AuthState;
  refresh: () => void;
}

function getAuth(): AuthState {
  if (!ui.auth) {
    const initial: AuthState = {
      tab: "warga",
      step: 1,
      phone: "812 3456 4410",
      consent: false,
      staffRole: "petugas",
      resendAt: 0,
      error: "",
    };
    ui.auth = initial;
  }
  return ui.auth as AuthState;
}

function logoSvg(ring: string) {
  return (
    <svg viewBox="0 0 100 100" width="40" height="40" aria-hidden="true">
      <path
        d="M76.05 28.14 A34 34 0 1 0 76.05 71.86"
        fill="none"
        stroke={ring}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        fillRule="evenodd"
        fill="#F2994A"
        d="M50 70 C50 70 37 56 37 46 A13 13 0 0 1 63 46 C63 56 50 70 50 70Z M50 41 a5 5 0 1 0 0.01 0Z"
      />
      <circle cx="84" cy="50" r="6" fill="#3CC7BC" />
    </svg>
  );
}

function ActiveSession({ refresh }: Pick<FormProps, "refresh">) {
  const u = getUser();
  function switchAccount() {
    setActiveRole("guest");
    saveState();
    updateChrome();
    ui.auth = null;
    showToast("Anda telah keluar. Silakan masuk dengan akun lain.", "info");
    refresh();
  }
  return (
    <div className="auth-signed">
      <div className="auth-signed-avatar" aria-hidden="true">
        {u.avatar}
      </div>
      <div>
        <h2 className="auth-title">Anda sudah masuk</h2>
        <p className="auth-sub">
          Sesi aktif sebagai <strong>{u.name}</strong> ({u.shortRole}).
        </p>
      </div>
      <div className="auth-actions-col">
        <a href="#akun" className="btn btn-primary btn-block">
          Buka Akun Saya
        </a>
        <button type="button" className="btn btn-outline btn-block" id="auth-switch" onClick={switchAccount}>
          Keluar &amp; Ganti Akun
        </button>
      </div>
    </div>
  );
}

function PhoneForm({ auth: a, refresh }: FormProps) {
  const phone = useRef<HTMLInputElement>(null);
  const consent = useRef<HTMLInputElement>(null);
  const errorBox = a.error ? (
    <div className="auth-error" role="alert">
      {a.error}
    </div>
  ) : null;
  useLayoutEffect(() => {
    if (a.error.startsWith("Nomor ponsel belum valid.")) phone.current?.focus();
  }, [a.error]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phoneEl = phone.current!;
    const digits = phoneEl.value.replace(/\D/g, "").replace(/^0/, "");
    a.phone = phoneEl.value;
    a.consent = consent.current!.checked;
    if (digits.length < 9 || digits.length > 13 || digits[0] !== "8") {
      a.error = "Nomor ponsel belum valid. Gunakan format 8xx, contoh 812 3456 7890.";
      refresh();

      return;
    }
    if (!a.consent) {
      a.error = "Centang persetujuan pemrosesan data untuk melanjutkan.";
      refresh();
      return;
    }
    a.error = "";
    a.step = 2;
    a.resendAt = Date.now() + 30000;
    refresh();
    showToast("Kode OTP dikirim (mode demo: 123456).", "info");
  }
  return (
    <form className="auth-form" id="auth-phone-form" onSubmit={submit} noValidate>
      <div className="auth-stepper" aria-label="Langkah 1 dari 2">
        <span className="auth-step is-active">1. Nomor ponsel</span>
        <span className="auth-step">2. Kode OTP</span>
      </div>
      {errorBox}
      <div className="auth-field">
        <label className="label" htmlFor="auth-phone">
          Nomor ponsel aktif
        </label>
        <div className="auth-phone-wrap">
          <span className="auth-phone-prefix" aria-hidden="true">
            +62
          </span>
          <input
            type="tel"
            id="auth-phone"
            ref={phone}
            onInput={(event) => {
              const el = event.currentTarget;
              el.value = el.value.replace(/[^\d\s]/g, "");
            }}
            className="input"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="812 3456 7890"
            defaultValue={a.phone}
            aria-describedby="auth-phone-help"
          />
        </div>
        <small id="auth-phone-help" className="auth-help">
          Kode verifikasi dikirim lewat SMS atau WhatsApp. Nomor tidak ditampilkan ke publik.
        </small>
      </div>
      <label className="auth-check">
        <input type="checkbox" id="auth-consent" ref={consent} defaultChecked={a.consent} />
        <span>
          Saya setuju data saya diproses untuk layanan CIVORA sesuai [KEBIJAKAN PRIVASI: diverifikasi Pemkot].
        </span>
      </label>
      <button type="submit" className="btn btn-action btn-block">
        Kirim Kode OTP
      </button>
    </form>
  );
}

function StaffForm({ auth: a, refresh }: FormProps) {
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const errorBox = a.error ? (
    <div className="auth-error" role="alert">
      {a.error}
    </div>
  ) : null;
  function changeRole(role: AuthState["staffRole"]) {
    a.staffRole = role;
    a.error = "";
    refresh();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.current!.value.trim();
    const pass = password.current!.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      a.error = "Format email kedinasan belum benar.";
      refresh();
      return;
    }
    if (pass.length < 8) {
      a.error = "Kata sandi minimal 8 karakter.";
      refresh();
      return;
    }
    setActiveRole(a.staffRole);
    saveState();
    updateChrome();
    ui.auth = null;
    showToast(`Berhasil masuk sebagai ${DATA.ROLES[a.staffRole].shortRole}.`, "success");
    const back = ui.returnHash || "#akun";
    ui.returnHash = null;
    navigate(back);
  }
  return (
    <form className="auth-form" id="auth-staff-form" onSubmit={submit} noValidate>
      {errorBox}
      <fieldset className="auth-role-list">
        <legend className="label">Peran tugas</legend>
        {staffRoles.map((r) => (
          <label key={r.id} className={`auth-role ${a.staffRole === r.id ? "is-checked" : ""}`}>
            <input
              type="radio"
              name="auth-role"
              value={r.id}
              checked={a.staffRole === r.id}
              onChange={() => changeRole(r.id)}
            />
            <span>
              <strong>{r.title}</strong>
              <small>{r.desc}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="auth-field">
        <label className="label" htmlFor="auth-email">
          Email kedinasan
        </label>
        <input
          type="email"
          id="auth-email"
          ref={email}
          className="input"
          autoComplete="username"
          placeholder="demo.petugas@example.org"
          defaultValue={`demo.${a.staffRole}@civora.id`}
        />
      </div>
      <div className="auth-field">
        <label className="label" htmlFor="auth-pass">
          Kata sandi
        </label>
        <div className="auth-pass-wrap">
          <input
            type={visible ? "text" : "password"}
            id="auth-pass"
            ref={password}
            className="input"
            autoComplete="current-password"
            defaultValue="civora2026"
          />
          <button
            type="button"
            className="auth-pass-toggle"
            id="auth-pass-toggle"
            onClick={() => setVisible(!visible)}
            aria-pressed={visible}
            aria-controls="auth-pass"
          >
            {visible ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        <small className="auth-help">Lupa kata sandi? Hubungi [ADMIN SISTEM: diverifikasi Pemkot].</small>
      </div>
      <div className="auth-demo-note">Mode demo: kredensial sudah terisi untuk peran yang dipilih.</div>
      <button type="submit" className="btn btn-primary btn-block">
        Masuk Ruang Tugas
      </button>
    </form>
  );
}

function OtpForm({ auth: a, refresh }: FormProps) {
  const form = useRef<HTMLFormElement>(null);
  const boxes = () => Array.from(form.current!.querySelectorAll<HTMLInputElement>("[data-otp]"));
  const errorBox = a.error ? (
    <div className="auth-error" role="alert">
      {a.error}
    </div>
  ) : null;
  const remaining = () => Math.max(0, Math.ceil((a.resendAt - Date.now()) / 1000));
  const [left, setLeft] = useState(remaining);

  useLayoutEffect(() => {
    boxes()[0]?.focus();
    const timer = window.setInterval(() => {
      const seconds = remaining();
      setLeft(seconds);
      if (!seconds) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [a.resendAt]);

  function fill(code: string) {
    const fields = boxes();
    fields.forEach((field, index) => { field.value = code[index] ?? ""; });
    fields[Math.min(code.length, 5)].focus();
  }

  function back() {
    a.step = 1;
    a.error = "";
    refresh();
  }

  function resend() {
    a.resendAt = Date.now() + 30000;
    a.error = "";
    refresh();
    showToast("Kode OTP baru dikirim (mode demo: 123456).", "info");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = boxes()
      .map((b) => b.value)
      .join("");
    if (code.length !== 6) {
      a.error = "Masukkan 6 digit kode OTP.";
      refresh();
      return;
    }
    if (code !== "123456") {
      a.error = "Kode OTP salah. Periksa kembali pesan yang Anda terima.";
      refresh();
      return;
    }
    setActiveRole("warga");
    saveState();
    updateChrome();
    ui.auth = null;
    showToast("Berhasil masuk sebagai Warga terverifikasi.", "success");
    const back = ui.returnHash || "#akun";
    ui.returnHash = null;
    navigate(back);
  }

  return (
    <form className="auth-form" id="auth-otp-form" onSubmit={submit} ref={form} noValidate>
      <div className="auth-stepper" aria-label="Langkah 2 dari 2">
        <span className="auth-step is-done">1. Nomor ponsel</span>
        <span className="auth-step is-active">2. Kode OTP</span>
      </div>
      <p className="auth-sub">
        Kode 6 digit dikirim ke <strong className="tabular">{maskPhone(a.phone)}</strong>.{" "}
        <button type="button" className="auth-link-btn" id="auth-change-phone" onClick={back}>
          Ubah nomor
        </button>
      </p>
      {errorBox}
      <fieldset className="auth-otp" aria-label="Kode OTP 6 digit">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <input
            className="auth-otp-box tabular"
            type="text"
            inputMode="numeric"
            maxLength={1}
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${i + 1}`}
            key={i}
            data-otp={i} placeholder={String(i + 1)}
            defaultValue={String(i + 1)}
            onInput={(e) => {
              const el = e.currentTarget;
              el.value = el.value.replace(/\D/g, "").slice(-1);
              if (el.value) boxes()[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !e.currentTarget.value) boxes()[i - 1]?.focus();
            }}
            onPaste={(e) => {
              const code = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
              if (code) {
                e.preventDefault();
                fill(code);
              }
            }}
          />
        ))}
      </fieldset>
      <div className="auth-demo-note">
        Mode demo: gunakan kode <strong className="tabular">123456</strong>.
      </div>
      <button type="submit" className="btn btn-action btn-block">
        Verifikasi &amp; Masuk
      </button>
      <div className="auth-resend">
        <span id="auth-resend-label">
          {left > 0 ? (
            <>
              Kirim ulang dalam <strong className="tabular">{left}</strong> detik
            </>
          ) : (
            "Tidak menerima kode?"
          )}
        </span>
        <button type="button" className="auth-link-btn" id="auth-resend" onClick={resend} disabled={left > 0}>
          Kirim ulang
        </button>
      </div>
    </form>
  );
}

function LoginPage() {
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  const a = getAuth();
  const u = getUser();
  const totalReports = state.reports.length;
  const tuntasCount = state.reports.filter((r) => r.status === "tuntas").length;
  const svcCount = DATA.SERVICES.length;

  function switchTab(tab: AuthState["tab"]) {
    a.tab = tab;
    a.error = "";
    refresh();
  }

  return (
    <div className="auth-shell">
      <aside className="auth-panel" aria-label="Tentang CIVORA">
        <a href="#beranda" className="auth-brand" aria-label="Kembali ke beranda CIVORA">
          {logoSvg("#F4F7FA")}
          <span className="auth-brand-text">
            <span>civora</span>
            <small>Kota Semarang</small>
          </span>
        </a>

        <div className="auth-panel-body">
          <h1 className="auth-panel-title">Satu akun untuk laporan, layanan, dan musyawarah warga.</h1>
          <ul className="auth-trust">
            <li>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#3CC7BC"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>
                <strong>Identitas terlindungi</strong>Nama dan nomor ponsel tidak tampil di peta publik.
              </span>
            </li>
            <li>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#3CC7BC"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>
                <strong>Foto aman</strong>Metadata lokasi EXIF dihapus sebelum foto disimpan.
              </span>
            </li>
            <li>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#3CC7BC"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>
                <strong>Status jujur</strong>Setiap laporan bisa dilacak sampai bukti tuntas.
              </span>
            </li>
          </ul>
        </div>

        <dl className="auth-stats" aria-label="Data portal saat ini">
          <div>
            <dt>Laporan tercatat</dt>
            <dd className="tabular">{totalReports}</dd>
          </div>
          <div>
            <dt>Tuntas berbukti</dt>
            <dd className="tabular">{tuntasCount}</dd>
          </div>
          <div>
            <dt>Layanan harian</dt>
            <dd className="tabular">{svcCount}</dd>
          </div>
        </dl>
      </aside>

      <section className="auth-main" aria-labelledby="auth-heading">
        <div className="auth-topline">
          <a href="#beranda" className="auth-back">
            &larr; Beranda
          </a>
          <a href="#peta" className="auth-back">
            Lihat peta tanpa masuk
          </a>
        </div>

        <div className="auth-card" key={revision}>
          <div className="auth-card-head">
            <h2 id="auth-heading" className="auth-title">
              Masuk ke CIVORA
            </h2>
            <p className="auth-sub">Pilih jenis akun Anda.</p>
          </div>

          {u.role === "guest" ? (
            <div className="auth-seg" role="tablist" aria-label="Jenis akun">
              <button
                type="button"
                role="tab"
                className="auth-seg-btn"
                aria-selected={a.tab === "warga"}
                data-auth-tab="warga"
                onClick={() => switchTab("warga")}
              >
                Warga
              </button>
              <button
                type="button"
                role="tab"
                className="auth-seg-btn"
                aria-selected={a.tab === "staff"}
                data-auth-tab="staff"
                onClick={() => switchTab("staff")}
              >
                Petugas &amp; Komunitas
              </button>
            </div>
          ) : (
            ""
          )}

          {u.role !== "guest" ? (
            <ActiveSession refresh={refresh} />
          ) : a.tab === "staff" ? (
            <StaffForm auth={a} refresh={refresh} />
          ) : a.step === 2 ? (
            <OtpForm auth={a} refresh={refresh} />
          ) : (
            <PhoneForm auth={a} refresh={refresh} />
          )}
        </div>

        <p className="auth-foot">
          Keadaan darurat jiwa atau kebakaran? Hubungi [NOMOR DARURAT: diverifikasi Pemkot], jangan lewat laporan.
        </p>
      </section>
    </div>
  );
}

export function renderLoginView(_main: HTMLElement) {
  renderMarkup(<LoginPage />);
}
