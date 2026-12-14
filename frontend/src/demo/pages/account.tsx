import { useReducer, type ReactNode } from "react";
import { renderMarkup } from "../renderMarkup";
import { RoleWorkspace } from "./account-workspaces";

const ACCT_ICONS = {
  doc: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  check: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  pin: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  bell: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  ),
  shield: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  user: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  alert: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  lock: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  info: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  briefcase: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  ),
  chat: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  chev: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  logout: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
};
function ensureAccountPrefs() {
  if (!state.accountPrefs) {
    state.accountPrefs = { district: "Tembalang", statusNotif: true };
  }
  return state.accountPrefs;
}

function signOut(u: PortalUser) {
  openConfirmModal({
    title: "Keluar dari Akun?",
    subtitle: `Anda sedang masuk sebagai ${u.name} (${u.shortRole}).`,
    message: "Sesi aktif akan ditutup dan Anda akan kembali ke Mode Baca Publik.",
    confirmLabel: "Ya, Keluar Akun",
    confirmClass: "btn-danger-solid",
    onConfirm: () => {
      state.currentRole = "guest";
      saveState();
      updateChrome();
      showToast("Anda telah keluar dari akun.", "info");
      navigate("#masuk");
    },
  });
}

function openPasswordModal(title: string, subtitle: string) {
  openModal(
    title,
    subtitle,
    `
        <form id="pw-change-form" class="field" style="gap:var(--s-3);" novalidate>
          <div class="field"><label class="field-label" for="pw-old">Kata Sandi Saat Ini</label><input type="password" class="input" id="pw-old" placeholder="Masukkan kata sandi saat ini" /></div>
          <div class="field"><label class="field-label" for="pw-new">Kata Sandi Baru (min. 6 karakter)</label><input type="password" class="input" id="pw-new" placeholder="Buat kata sandi baru" /></div>
          <span class="field-error" id="pw-err" hidden></span>
          <div style="display:flex; gap:var(--s-2); justify-content:flex-end;">
            <button type="button" class="btn btn-outline" id="pw-cancel">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan Kata Sandi</button>
          </div>
        </form>
      `,
    (root) => {
      root.querySelector("#pw-cancel").addEventListener("click", closeModal);
      root.querySelector("#pw-change-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const oldPw = (root.querySelector<HTMLInputElement>("#pw-old")?.value || "").trim();
        const newPwEl = root.querySelector<HTMLInputElement>("#pw-new");
        const newPw = (newPwEl?.value || "").trim();
        const err = root.querySelector<HTMLElement>("#pw-err");
        if (!oldPw || newPw.length < 6) {
          setFieldError(newPwEl, err, "Isi kata sandi lama dan buat kata sandi baru minimal 6 karakter.");
          return;
        }
        addAudit("Memperbarui kata sandi keamanan akun.");
        saveState();
        closeModal();
        showToast("Kata sandi akun diperbarui.", "success");
      });
    },
  );
}

interface ProfileCard {
  title: string;
  sub: string;
  icon: ReactNode;
  id?: string;
  href?: string;
  tab?: string;
  badge?: string;
  badgeOn?: boolean;
}
interface RoleProfileProps {
  user: PortalUser;
  refresh: () => void;
}
interface ProfileConfig {
  pageTitle: string;
  toneClass: string;
  avatarText: string;
  greeting: string;
  subtitle: string;
  prefTitle: string;
  prefs: ProfileCard[];
  supportTitle: string;
  supports: ProfileCard[];
  footer: ReactNode;
  actions: Record<string, () => void>;
}

function ProfileShell({
  pageTitle,
  toneClass,
  avatarText,
  greeting,
  subtitle,
  prefTitle,
  prefs,
  supportTitle,
  supports,
  footer,
  actions,
}: ProfileConfig) {
  const taskLink = (tab?: string) =>
    tab
      ? {
          "data-go-task": tab,
          onClick: () => {
            ui.akunTab = tab;
          },
        }
      : {};
  function list(title: string, items: ProfileCard[], supporting = false) {
    return (
      <section className="prof-section" aria-label={title}>
        <h2 className="prof-sec-title">{title}</h2>
        <div className="prof-list-card">
          {items.map((item) => {
            const content = (
              <>
                <span className={`prof-ico-circle ${toneClass}`} aria-hidden="true">
                  {item.icon}
                </span>
                <span className="prof-row-copy">
                  <strong>{item.title}</strong>
                  <small>{item.sub}</small>
                </span>
                <span className="prof-row-end" aria-hidden={item.href || supporting ? true : undefined}>
                  {item.badge ? (
                    <span className={`prof-row-pill ${item.badgeOn ? "is-on" : ""}`}>{item.badge}</span>
                  ) : (
                    ACCT_ICONS.chev
                  )}
                </span>
              </>
            );
            return item.href ? (
              <a key={item.title} href={item.href} className="prof-list-row" {...taskLink(item.tab)}>
                {content}
              </a>
            ) : (
              <button key={item.title} type="button" className="prof-list-row" id={item.id} onClick={actions[item.id!]}>
                {content}
              </button>
            );
          })}
        </div>
      </section>
    );
  }
  return (
    <div className="container prof-shell">
      <h1 className="prof-page-title">{pageTitle}</h1>
      <section className={`prof-hero ${toneClass}`} aria-label="Ringkasan profil akun">
        <div className="prof-hero-top">
          <span className="prof-hero-avatar" aria-hidden="true">
            {avatarText}
          </span>
          <div className="prof-hero-copy">
            <strong>{greeting}</strong>
            <span>{subtitle}</span>
          </div>
        </div>
      </section>
      {list(prefTitle, prefs)}
      {list(supportTitle, supports, true)}
      {footer}
    </div>
  );
}

export function renderTasksView(_main: HTMLElement) {
  const u = getUser();
  const metaByRole = {
    guest: {
      title: "Aktivitas & Pantauan Publik",
      sub: "Masuk dengan akun OTP untuk melacak laporan pribadi, pengajuan layanan, dan draf offline.",
    },
    warga: {
      title: "Laporan & Aktivitas Saya",
      sub: "Pantau laporan yang Anda kirim atau ikuti, tiket layanan harian, serta draf offline.",
    },
    komunitas: {
      title: "Meja Kerja Komunitas Lapangan",
      sub: "Periksa antrean verifikasi laporan awal dan tindak lanjuti tugas lapangan di wilayah Anda.",
    },
    petugas: {
      title: `Ruang Kerja ${u.agency || "Dinas Teknis"}`,
      sub: "Kerjakan laporan terverifikasi, alihkan kewenangan (maks. 2x), dan proses pengajuan layanan warga.",
    },
    admin: {
      title: "Pusat Kendali & Tata Kelola Admin",
      sub: "Tangani eskalasi, banding 1x, pemisahan duplikat, moderasi Forum Warga, Matriks RBAC, dan Jejak Audit.",
    },
  };
  const meta = metaByRole[u.role] || metaByRole.guest;
  renderMarkup(
    <div className="container">
      <header className="ops-head">
        <div>
          <h1>{meta.title}</h1>
          <p className="ops-sub">{meta.sub}</p>
        </div>
        <div className="ops-head-links">
          <a href="#akun" className="btn btn-outline btn-sm">
            Profil Akun
          </a>
        </div>
      </header>
      <div id="role-workspace">
        <RoleWorkspace user={u} />
      </div>
    </div>,
  );
}

function GuestAccount({ user: u }: RoleProfileProps) {

  const actions = {
    "guest-info-privacy": () => {
      openModal(
        "Keterbukaan & Privasi CIVORA",
        "Prinsip transparansi laporan publik Kota Semarang.",
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">Status penanganan, dinas pelaksana, dan foto bukti tuntas terbuka untuk diperiksa publik. Nomor telepon dan metadata EXIF foto pelapor dibersihkan otomatis sebelum disimpan.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="info-ok">Mengerti</button></div>`,
        (r) => r.querySelector("#info-ok").addEventListener("click", closeModal),
      );
    },
  };
  return (
    <ProfileShell
      actions={actions}
      {...{
        pageTitle: "Akses Tamu",
        toneClass: "is-guest",
        avatarText: u.avatar,
        greeting: "Halo, Tamu Publik",
        subtitle: "Mode baca terbuka Kota Semarang",
        prefTitle: "Akses Publik",
        prefs: [
          {
            title: "Direktori Layanan Harian",
            sub: "Cek syarat & jadwal loket tanpa login",
            href: "#layanan",
            icon: ACCT_ICONS.doc,
          },
          {
            title: "Forum Warga Semarang",
            sub: "Baca usulan dan tanggapan resmi dinas",
            href: "#musyawarah",
            icon: ACCT_ICONS.chat,
          },
        ],
        supportTitle: "Informasi Portal",
        supports: [
          {
            id: "guest-info-privacy",
            title: "Keterbukaan & Privasi Data",
            sub: "Pelajari perlindungan identitas pelapor & EXIF foto",
            icon: ACCT_ICONS.shield,
          },
        ],
        footer: (
          <a href="#masuk" className="prof-action-bar is-primary">
            {ACCT_ICONS.user}
            <span>Masuk ke Akun CIVORA</span>
          </a>
        ),
      }}
    />
  );
}

function WargaAccount({ user: u, refresh }: RoleProfileProps) {
  const prefs = ensureAccountPrefs();
  const dispName = prefs.displayName || u.name;
  const districts = DATA.DISTRICTS.map((d) => d.replace(/^Kec\.\s*/, ""));

  const actions = {
    "warga-edit-name": () => {
      openModal(
        "Ubah Nama Tampilan",
        "Nama ini digunakan pada ruang aktivitas akun warga Anda.",
        `<form id="name-f" class="field" style="gap:12px;" novalidate><div class="field"><label class="field-label" for="inp-dn">Nama Tampilan</label><input class="input" id="inp-dn" maxlength="48" value="${esc(dispName)}" /><span class="field-error" id="err-dn" hidden></span></div><div style="display:flex; gap:8px; justify-content:flex-end;"><button type="button" class="btn btn-outline" id="dn-cancel">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div></form>`,
        (r) => {
          r.querySelector("#dn-cancel").addEventListener("click", closeModal);
          r.querySelector("#name-f").addEventListener("submit", (e) => {
            e.preventDefault();
            const inp = r.querySelector<HTMLInputElement>("#inp-dn");
            const val = inp.value.trim();
            if (val.length < 2) {
              setFieldError(inp, r.querySelector<HTMLElement>("#err-dn"), "Minimal 2 karakter.");
              return;
            }
            prefs.displayName = val;
            saveState();
            updateChrome();
            closeModal();
            showToast("Nama tampilan diperbarui.");
            refresh();
          });
        },
      );
    },
    "warga-edit-dist": () => {
      openModal(
        "Pilih Wilayah Domisili",
        "Membantu memprioritaskan informasi laporan di sekitar kecamatan Anda.",
        `<form id="dist-f" class="field" style="gap:12px;"><div class="field"><label class="field-label" for="sel-d">Kecamatan di Kota Semarang</label><select class="select" id="sel-d">${districts.map((d) => `<option value="${esc(d)}" ${prefs.district === d ? "selected" : ""}>Kec. ${esc(d)}</option>`).join("")}</select></div><div style="display:flex; gap:8px; justify-content:flex-end;"><button type="button" class="btn btn-outline" id="d-cancel">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div></form>`,
        (r) => {
          r.querySelector("#d-cancel").addEventListener("click", closeModal);
          r.querySelector("#dist-f").addEventListener("submit", (e) => {
            e.preventDefault();
            prefs.district = r.querySelector<HTMLSelectElement>("#sel-d").value;
            saveState();
            closeModal();
            showToast(`Domisili disimpan: Kec. ${prefs.district}.`);
            refresh();
          });
        },
      );
    },
    "warga-toggle-notif": () => {
      prefs.statusNotif = !prefs.statusNotif;
      saveState();
      showToast(prefs.statusNotif ? "Notifikasi status aktif." : "Notifikasi status dimatikan.");
      refresh();
    },
    "warga-otp-refresh": () => {
      openModal(
        "Perbarui Verifikasi Nomor HP (OTP)",
        "Masukkan nomor ponsel baru dan kode OTP simulasi (123456).",
        `<form id="otp-f" class="field" style="gap:12px;" novalidate><div class="field"><label class="field-label" for="sec-phone">Nomor Ponsel Baru</label><input class="input tabular" id="sec-phone" value="081234564410" /></div><div class="field"><label class="field-label" for="sec-otp">Kode OTP Simulasi (123456)</label><input class="input tabular" id="sec-otp" maxlength="6" placeholder="123456" /><span class="field-error" id="sec-err" hidden></span></div><div style="display:flex; gap:8px; justify-content:flex-end;"><button type="button" class="btn btn-outline" id="sec-cancel">Batal</button><button type="submit" class="btn btn-primary">Simpan Verifikasi</button></div></form>`,
        (r) => {
          r.querySelector("#sec-cancel").addEventListener("click", closeModal);
          r.querySelector("#otp-f").addEventListener("submit", (e) => {
            e.preventDefault();
            const otp = r.querySelector<HTMLInputElement>("#sec-otp");
            if (otp.value.trim() !== "123456") {
              setFieldError(otp, r.querySelector<HTMLElement>("#sec-err"), "Masukkan kode OTP simulasi 123456.");
              return;
            }
            closeModal();
            showToast("Verifikasi OTP diperbarui.");
          });
        },
      );
    },
    "warga-exif-info": () => {
      openModal(
        "Keamanan Foto & Privasi",
        "Perlindungan otomatis saat warga mengunggah foto laporan.",
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">CIVORA membersihkan metadata EXIF (koordinat perangkat, tipe kamera, waktu internal) setiap kali Anda mengunggah foto laporan. Hindari memotret wajah atau pelat nomor secara dekat.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="ex-ok">Mengerti</button></div>`,
        (r) => r.querySelector("#ex-ok").addEventListener("click", closeModal),
      );
    },
  };
  return (
    <ProfileShell
      actions={actions}
      {...{
        pageTitle: "Profil Warga",
        toneClass: "is-warga",
        avatarText: u.avatar,
        greeting: `Halo, ${dispName}`,
        subtitle: `Warga OTP (+62 812-****-4410) · Kec. ${prefs.district}`,
        prefTitle: "Pengaturan Warga",
        prefs: [
          { id: "warga-edit-name", title: "Nama Tampilan", sub: dispName, icon: ACCT_ICONS.user },
          {
            id: "warga-edit-dist",
            title: "Wilayah Domisili",
            sub: `Kec. ${prefs.district}, Kota Semarang`,
            icon: ACCT_ICONS.pin,
          },
          {
            id: "warga-toggle-notif",
            title: "Notifikasi Perubahan Status",
            sub: "Pemberitahuan saat laporan diverifikasi atau tuntas",
            icon: ACCT_ICONS.bell,
            badge: prefs.statusNotif ? "Aktif" : "Nonaktif",
            badgeOn: prefs.statusNotif,
          },
        ],
        supportTitle: "Keamanan & Bantuan",
        supports: [
          {
            id: "warga-otp-refresh",
            title: "Perbarui Verifikasi Nomor HP (OTP)",
            sub: "Ganti nomor OTP aktif untuk notifikasi",
            icon: ACCT_ICONS.lock,
          },
          {
            id: "warga-exif-info",
            title: "Keamanan Foto & Privasi",
            sub: "Penghapusan metadata EXIF foto otomatis aktif",
            icon: ACCT_ICONS.shield,
          },
        ],
        footer: (
          <button type="button" className="prof-action-bar is-danger" id="btn-sign-out" onClick={() => signOut(u)}>
            {ACCT_ICONS.logout}
            <span>Keluar Akun</span>
          </button>
        ),
      }}
    />
  );
}

function KomunitasAccount({ user: u, refresh }: RoleProfileProps) {
  const prefs = ensureAccountPrefs();

  const actions = {
    "kom-toggle-notif": () => {
      prefs.statusNotif = !prefs.statusNotif;
      saveState();
      showToast(prefs.statusNotif ? "Notifikasi wilayah aktif." : "Notifikasi wilayah dimatikan.");
      refresh();
    },
    "kom-sod-info": () => {
      openModal(
        "Aturan Pemisahan Kewenangan Komunitas",
        "Menjaga objektivitas verifikasi lapangan.",
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">Komunitas Lapangan dapat memverifikasi laporan awal dan menutup Tuntas tugas yang ditugaskan kepadanya, namun sistem otomatis mengunci tombol Tuntas pada laporan yang diverifikasi oleh akun yang sama.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="sod-ok">Mengerti</button></div>`,
        (r) => r.querySelector("#sod-ok").addEventListener("click", closeModal),
      );
    },
    "kom-pw": () => {
      openPasswordModal("Ubah Kata Sandi Komunitas", "Kredensial koordinator wilayah.");
    },
  };
  return (
    <ProfileShell
      actions={actions}
      {...{
        pageTitle: "Profil Komunitas",
        toneClass: "is-komunitas",
        avatarText: u.avatar,
        greeting: u.name,
        subtitle: `Koordinator Lapangan · ${u.wilayah || "Kec. Tembalang"}`,
        prefTitle: "Pengaturan Wilayah",
        prefs: [
          {
            id: "kom-toggle-notif",
            title: "Notifikasi Laporan Wilayah",
            sub: "Pemberitahuan otomatis untuk laporan masuk baru",
            icon: ACCT_ICONS.bell,
            badge: prefs.statusNotif ? "Aktif" : "Nonaktif",
            badgeOn: prefs.statusNotif,
          },
        ],
        supportTitle: "Kewenangan & Keamanan",
        supports: [
          {
            id: "kom-sod-info",
            title: "Aturan Pemisahan Kewenangan (SoD)",
            sub: "Larangan menutup Tuntas laporan yang diverifikasi sendiri",
            icon: ACCT_ICONS.shield,
          },
          {
            id: "kom-pw",
            title: "Ubah Kata Sandi Koordinator",
            sub: "komunitas@semarangkota.go.id",
            icon: ACCT_ICONS.lock,
          },
        ],
        footer: (
          <button type="button" className="prof-action-bar is-danger" id="btn-sign-out" onClick={() => signOut(u)}>
            {ACCT_ICONS.logout}
            <span>Keluar Akun Komunitas</span>
          </button>
        ),
      }}
    />
  );
}

function PetugasAccount({ user: u, refresh }: RoleProfileProps) {
  const prefs = ensureAccountPrefs();
  const canMerge = canRoleByRbac("petugas", "merge_duplicate");

  const actions = {
    "pet-toggle-notif": () => {
      prefs.statusNotif = !prefs.statusNotif;
      saveState();
      showToast(prefs.statusNotif ? "Notifikasi antrean aktif." : "Notifikasi antrean dimatikan.");
      refresh();
    },
    "pet-ops-info": () => {
      openModal(
        "Ketentuan Operasional Petugas Dinas",
        u.agency,
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">Pengalihan ke dinas lain dibatasi maksimal 2 kali (pengalihan ke-3 otomatis naik ke Admin). Sesuai Opsi B, petugas hanya dapat menggabungkan duplikat pada dinas & kecamatan yang sama dengan alasan tertulis wajib.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="po-ok">Mengerti</button></div>`,
        (r) => r.querySelector("#po-ok").addEventListener("click", closeModal),
      );
    },
    "pet-pw": () => {
      openPasswordModal("Ubah Kata Sandi Dinas", `Kredensial untuk ${u.agency}.`);
    },
  };
  return (
    <ProfileShell
      actions={actions}
      {...{
        pageTitle: "Profil Dinas",
        toneClass: "is-petugas",
        avatarText: u.avatar,
        greeting: u.name,
        subtitle: `${u.agency} · petugas@semarangkota.go.id`,
        prefTitle: "Operasional Unit",
        prefs: [
          {
            id: "pet-ops-info",
            title: "Kebijakan Pengalihan & Opsi B",
            sub: `Maks. 2x alih dinas · Gabung duplikat: ${canMerge ? "Aktif (1 Dinas)" : "Nonaktif (RBAC)"}`,
            icon: ACCT_ICONS.shield,
          },
          {
            id: "pet-toggle-notif",
            title: "Peringatan Tiket Baru & Kritis",
            sub: `Notifikasi antrean ${u.agency}`,
            icon: ACCT_ICONS.bell,
            badge: prefs.statusNotif ? "Aktif" : "Nonaktif",
            badgeOn: prefs.statusNotif,
          },
        ],
        supportTitle: "Keamanan Akun",
        supports: [
          {
            id: "pet-pw",
            title: "Ubah Kata Sandi Dinas",
            sub: "Kelola kredensial akun petugas demo",
            icon: ACCT_ICONS.lock,
          },
        ],
        footer: (
          <button type="button" className="prof-action-bar is-danger" id="btn-sign-out" onClick={() => signOut(u)}>
            {ACCT_ICONS.logout}
            <span>Keluar Akun Dinas</span>
          </button>
        ),
      }}
    />
  );
}

function AdminAccount({ user: u }: RoleProfileProps) {

  const actions = {
    "adm-antispam-info": () => {
      openModal(
        "Status Pengamanan Anti-Spam",
        "Aktif secara otomatis di seluruh halaman Forum Warga.",
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">Sistem menerapkan jeda kirim 3 detik pada tanggapan Forum Warga, jeda 5 detik + alasan wajib pada pelaporan konten, deteksi duplikat, batas 2 tautan, blokir NIK/HP, dan honeypot anti-bot.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="as-ok">Tutup</button></div>`,
        (r) => r.querySelector("#as-ok").addEventListener("click", closeModal),
      );
    },
    "adm-sod": () => {
      openModal(
        "Batasan Peran Administrator",
        "Menjaga akuntabilitas tata kelola publik.",
        `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0 0 12px;">Admin bertugas mengatur Matriks RBAC, menangani eskalasi, memutus banding 1x, memisahkan duplikat keliru, dan memoderasi Forum Warga. Penutupan status Tuntas tetap menjadi kewenangan dinas/komunitas berwenang.</p><div style="display:flex; justify-content:flex-end;"><button type="button" class="btn btn-primary" id="asod-ok">Mengerti</button></div>`,
        (r) => r.querySelector("#asod-ok").addEventListener("click", closeModal),
      );
    },
    "adm-pw": () => {
      openPasswordModal("Ubah Kata Sandi Administrator", "Kredensial tata kelola & RBAC.");
    },
  };
  return (
    <ProfileShell
      actions={actions}
      {...{
        pageTitle: "Profil Admin",
        toneClass: "is-admin",
        avatarText: u.avatar,
        greeting: u.name,
        subtitle: "admin@semarangkota.go.id · Tata Kelola & RBAC",
        prefTitle: "Informasi Akun",
        prefs: [
          {
            id: "adm-antispam-info",
            title: "Pengamanan Anti-Spam Aktif",
            sub: "Forum jeda 3 dtk · Laporan jeda 5 dtk · Honeypot",
            icon: ACCT_ICONS.shield,
          },
        ],
        supportTitle: "Keamanan Administrator",
        supports: [
          {
            id: "adm-pw",
            title: "Ubah Kata Sandi Administrator",
            sub: "Melindungi akses konfigurasi RBAC & moderasi",
            icon: ACCT_ICONS.lock,
          },
          {
            id: "adm-sod",
            title: "Batasan Pemisahan Kewenangan",
            sub: "Admin tidak melapor & tidak menutup Tuntas langsung",
            icon: ACCT_ICONS.info,
          },
        ],
        footer: (
          <button type="button" className="prof-action-bar is-danger" id="btn-sign-out" onClick={() => signOut(u)}>
            {ACCT_ICONS.logout}
            <span>Keluar Akun Admin</span>
          </button>
        ),
      }}
    />
  );
}

const accounts = {
  guest: GuestAccount,
  warga: WargaAccount,
  komunitas: KomunitasAccount,
  petugas: PetugasAccount,
  admin: AdminAccount,
};

function AccountPage() {
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  const user = getUser();
  const Profile = accounts[user.role] || GuestAccount;
  return <Profile key={revision} user={user} refresh={refresh} />;
}

export function renderAccountView(_main: HTMLElement) {
  renderMarkup(<AccountPage />);
}
