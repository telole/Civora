import { useLayoutEffect, useRef, type CSSProperties, type FormEvent } from "react";
import { renderMarkup } from "../renderMarkup";

function stagger(ms: number): CSSProperties {
  return { "--stagger": `${ms}ms` } as CSSProperties;
}

function statusLabel(status: string): string {
  const meta: Readonly<Record<string, { label: string }>> = DATA.STATUS_META;
  return meta[toStatusKey(status)]?.label || status;
}

const getRepThumb = (r: ReportRecord) => {
  if (r.afterPhoto) return r.afterPhoto;
  if (r.beforePhoto) return r.beforePhoto;
  const byId: Record<string, string> = {
    "CVR-001": "assets/img/impact-after.jpg",
    "CVR-002": "assets/img/report-pju.jpg",
    "CVR-003": "assets/img/prop-mobility.jpg",
    "CVR-004": "assets/img/impact-before.jpg",
    "CVR-005": "assets/img/prop-community.jpg",
    "CVR-006": "assets/img/prop-green.jpg"
  };
  return byId[r.id] || "assets/img/prop-community.jpg";
};

const formatSlashDate = (raw: string) => {
  const d = String(raw || "").split(" ")[0];
  const parts = d.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : d;
};

const serviceCards = [
  {
    href: "#layanan/sidnok-adminduk",
    title: "Si D'Nok Adminduk",
    desc: "KK, Akta Lahir/Mati, SKPWNI & IKD daring resmi Disdukcapil.",
    img: "assets/img/svc-admin.jpg"
  },
  {
    href: "#layanan/epuskesmas-pustaka",
    title: "e-Puskesmas (PUSTAKA)",
    desc: "Pendaftaran antrean online seluruh Puskesmas Kota Semarang.",
    img: "assets/img/svc-health.jpg"
  },
  {
    href: "#layanan/bapenda-lakone-pbb",
    title: "LAKONE & e-SPPT PBB",
    desc: "Cek & unduh SPPT PBB-P2 serta pajak daerah Bapenda Semarang.",
    img: "assets/img/svc-hero-wide.jpg"
  },
  {
    href: "#layanan/dpmptsp-perizinan",
    title: "Perizinan DPMPTSP",
    desc: "Izin usaha OSS-RBA, reklame & konsultasi perizinan daerah.",
    img: "assets/img/svc-hero.jpg"
  },
  {
    href: "#layanan/dlh-sampah-lingkungan",
    title: "Lingkungan & DLH",
    desc: "Bank sampah RW, angkut sampah & pemangkasan pohon rawan.",
    img: "assets/img/svc-waste.jpg"
  }
];

function Hero() {
  const input = useRef<HTMLInputElement>(null);
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = (input.current?.value || "").trim();
    if (!q) {
      window.location.hash = "#peta";
      return;
    }
    const upper = q.toUpperCase();
    const exactReport = state.reports.find((r) => r.id.toUpperCase() === upper);
    if (exactReport) {
      window.location.hash = `#laporan/${exactReport.id}`;
      return;
    }
    ui.mapFilters = { ...ui.mapFilters, q };
    window.location.hash = "#peta";
  }

  function openCategory(category: string) {
    ui.mapFilters = { q: "", category, status: "all", urgency: "all", district: "all", kelurahan: "all" };
    window.location.hash = "#peta";
  }

  return (
    <section className="drb-hero" aria-label="Beranda Portal CIVORA Kota Semarang">
      <img src="assets/img/hero-semarang.jpg" alt="Koridor jalan protokol Kota Semarang" className="drb-hero-bg" fetchPriority="high" />
      <div className="drb-hero-scrim" aria-hidden="true"></div>

      <div className="land-wrap drb-hero-inner">
        <div className="drb-hero-grid">
          <div className="drb-hero-copy civ-rev civ-rev-left is-visible">
            <h1 className="drb-h1">CIVORA bersama<br/><span>warga Semarang.</span></h1>
            <p className="drb-lead">Laporkan masalah kota, akses layanan resmi Pemkot Semarang, dan pantau bukti tuntas secara terbuka dari satu tempat.</p>

            <form className="drb-search-bar" id="drb-hero-search" role="search" noValidate onSubmit={search}>
              <label htmlFor="drb-search-inp" className="sr-only">Cari laporan atau layanan</label>
              <input type="search" ref={input} id="drb-search-inp" className="drb-search-inp" placeholder="Cari jalan, layanan, atau kode CVR-001..." autoComplete="off" />
              <button type="submit" className="drb-search-btn" aria-label="Cari di CIVORA">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
              </button>
            </form>

            <div className="drb-quick-chips" aria-label="Pintasan kategori cepat">
              <button type="button" className="drb-chip" data-quick-cat="jalan" onClick={() => openCategory("jalan")}>Jalan</button>
              <button type="button" className="drb-chip" data-quick-cat="drainase" onClick={() => openCategory("drainase")}>Drainase</button>
              <button type="button" className="drb-chip" data-quick-cat="lampu" onClick={() => openCategory("lampu")}>Lampu Jalan</button>
              <a href="#layanan/sidnok-adminduk" className="drb-chip">Si D&rsquo;Nok</a>
            </div>
          </div>

          {/* Floating CIVORA C-pin */}
          <div className="drb-hero-visual civ-rev civ-rev-up is-visible" aria-hidden="true">
            <div className="drb-beacon-wrap">
              <span className="drb-ring drb-ring-1"></span>
              <span className="drb-ring drb-ring-2"></span>
              <div className="drb-cpin-float">
                <img src="assets/img/civora-cpin-3d.jpg" alt="" width="440" height="440" className="drb-cpin-3d-img" fetchPriority="high" />
              </div>
              <span className="drb-float-dot drb-fd-1"></span>
              <span className="drb-float-dot drb-fd-2"></span>
              <span className="drb-float-dot drb-fd-3"></span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PublicServices() {
  return (
    <section className="drb-sec drb-sec-light" id="sec-layanan" aria-labelledby="drb-svc-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-svc-title">Layanan Publik<br/>untuk <span>Warga</span></h2>
          <p className="drb-head-sub civ-rev civ-rev-right">Akses langsung layanan daring resmi Pemerintah Kota Semarang lengkap dengan syarat dokumen dan tautan portal resmi.</p>
        </div>

        <div className="drb-svc-grid">
          {serviceCards.map((s, i) => (
            <a href={s.href} key={s.href} className="drb-svc-card civ-rev civ-rev-up" style={stagger(i * 70)}>
              <div className="drb-svc-copy">
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
              <div className="drb-svc-media">
                <img src={s.img} alt={s.title} width="320" height="190" loading="lazy" />
              </div>
              <span className="drb-svc-arrow" aria-hidden="true">&rarr;</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function PortalBanner({ resolved }: { resolved: number }) {
  return (
    <section className="drb-sec drb-sec-white" aria-label="Portal Satu Pintu CIVORA">
      <div className="land-wrap">
        <div className="drb-app-banner civ-rev civ-rev-up">
          <div className="drb-app-copy civ-rev civ-rev-left">
            <span className="drb-app-kicker">Satu Pintu Digital</span>
            <h2 className="drb-app-title">Portal <span>CIVORA</span> Semarang</h2>
            <p>Buat laporan dalam 4 langkah mudah, lacak status secara terbuka, dan cek bukti foto sebelum–sesudah langsung dari perangkat Anda.</p>
            <div className="drb-app-actions">
              <a href="#peta" className="btn drb-btn-orange">Buka Peta Laporan &rarr;</a>
              <a href="#lapor" className="btn drb-btn-outline-light">Buat Laporan</a>
            </div>
          </div>

          <div className="drb-app-preview civ-rev civ-rev-right" aria-hidden="true">
            <div className="drb-phone-mock">
              <div className="drb-phone-notch"></div>
              <div className="drb-phone-head">
                <strong>civora</strong>
                <span>Semarang</span>
              </div>
              <div className="drb-phone-stats">
                <div><strong className="tabular">{state.reports.length}</strong><small>Laporan</small></div>
                <div><strong className="tabular">{resolved}</strong><small>Tuntas</small></div>
              </div>
              <div className="drb-phone-mini-row"><span>16</span><small>Kecamatan Terjangkau</small></div>
              <div className="drb-phone-mini-row"><span>177</span><small>Kelurahan Lengkap</small></div>
              <div className="drb-phone-mini-row is-teal"><span>6</span><small>Layanan di Direktori</small></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ReportNews({ heroFeat, activeReports }: { heroFeat?: ReportRecord; activeReports: ReportRecord[] }) {
  const sideReports = activeReports.filter((r) => r.id !== heroFeat?.id).slice(0, 3);
  const statusText = (r: ReportRecord) =>
    `${r.id} · ${statusLabel(r.status)}`;
  const locationText = (r: ReportRecord) => `${r.district} · ${formatSlashDate(r.updatedAt)}`;

  return (
    <section className="drb-sec drb-sec-light" id="sec-bukti" aria-labelledby="drb-news-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-news-title">Laporan <span>Terkini</span></h2>
          <a href="#laporan" className="drb-see-all civ-rev civ-rev-right">Lihat Semua <span aria-hidden="true">&rarr;</span></a>
        </div>

        <div className="drb-news-grid">
          {heroFeat && (
            <a href={`#laporan/${heroFeat.id}`} className="drb-news-feat civ-rev civ-rev-up">
              <img src={getRepThumb(heroFeat)} alt={heroFeat.title} width="640" height="440" loading="lazy" />
              <div className="drb-news-scrim" aria-hidden="true"></div>
              <div className="drb-news-feat-body">
                <span className="drb-feat-pill">{statusText(heroFeat)}</span>
                <h3>{heroFeat.title}</h3>
                <small>{locationText(heroFeat)}</small>
              </div>
            </a>
          )}
          <div className="drb-news-list">
            {sideReports.map((r, i) => (
              <a key={r.id} href={`#laporan/${r.id}`} className="drb-news-item civ-rev civ-rev-right" style={stagger(i * 90)}>
                <img src={getRepThumb(r)} alt="" width="112" height="80" loading="lazy" className="drb-news-thumb" />
                <div className="drb-news-copy">
                  <span className="drb-news-meta">{statusText(r)}</span>
                  <h3>{r.title}</h3>
                  <small>{locationText(r)}</small>
                </div>
                <span className="drb-news-arrow" aria-hidden="true">&rarr;</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CommunityBanner() {
  return (
    <section className="drb-full-band" aria-label="Kolaborasi warga dan dinas">
      <img src="assets/img/prop-community.jpg" alt="Suasana ruang publik dan interaksi warga Kota Semarang" className="drb-full-bg" loading="lazy" />
      <div className="drb-full-scrim" aria-hidden="true"></div>
      <div className="land-wrap drb-full-inner">
        <div className="drb-full-copy civ-rev civ-rev-left">
          <h2>Hadir di Tengah<br/><span>Warga Semarang.</span></h2>
          <p>Warga, komunitas lapangan, dan dinas teknis bekerja dalam satu alur transparan. Setiap laporan memiliki penanggung jawab jelas hingga bukti foto selesai terbit.</p>
          <a href="#komunitas" className="btn drb-btn-orange">Kenali Komunitas &rarr;</a>
        </div>
      </div>
    </section>
  );
}

function NetworkMap() {
  return (
    <section className="drb-sec drb-sec-white" aria-labelledby="drb-map-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-map-title">Jaringan laporan di seluruh<br/><span>Kota Semarang</span></h2>
          <div className="civ-rev civ-rev-right drb-map-cta-col">
            <p>Mencakup <strong>16 kecamatan</strong> dan <strong>177 kelurahan</strong> dengan filter wilayah berjenjang dan lapisan heatmap urgensi.</p>
            <a href="#peta" className="btn drb-btn-orange btn-sm">Buka Peta Interaktif &rarr;</a>
          </div>
        </div>

        <div className="drb-map-frame civ-rev civ-rev-up">
          <div id="land-map" aria-label="Peta sebaran laporan Kota Semarang"></div>
        </div>
      </div>
    </section>
  );
}

function PublicInformation() {
  return (
    <section className="drb-sec drb-sec-light" id="sec-mulai" aria-labelledby="drb-info-title">
      <div className="land-wrap drb-info-grid">
        <div className="civ-rev civ-rev-left">
          <span className="drb-info-kicker">Transparansi &amp; Bantuan</span>
          <h2 className="drb-h2" id="drb-info-title">Informasi Publik.<br/><span>Mudah Diakses.</span></h2>
          <p className="drb-head-sub" style={{ marginTop: 10, marginBottom: 18 }}>Cek laporan per kecamatan, temukan kampanye relawan, dan ikuti diskusi warga Semarang.</p>
          <a href="#analitik" className="btn drb-btn-orange btn-sm">Lihat Data Wilayah &rarr;</a>
        </div>

        <div className="drb-info-list">
          <a href="#analitik" className="drb-info-row civ-rev civ-rev-right" style={stagger(0)}><span>Sebaran &amp; Analitik 16 Kecamatan</span><span aria-hidden="true">&rarr;</span></a>
          <a href="#layanan" className="drb-info-row civ-rev civ-rev-right" style={stagger(70)}><span>Layanan Harian</span><span aria-hidden="true">&rarr;</span></a>
          <a href="#komunitas/kampanye" className="drb-info-row civ-rev civ-rev-right" style={stagger(140)}><span>Kampanye &amp; Relawan</span><span aria-hidden="true">&rarr;</span></a>
          <a href="#musyawarah" className="drb-info-row civ-rev civ-rev-right" style={stagger(210)}><span>Forum Warga</span><span aria-hidden="true">&rarr;</span></a>
        </div>
      </div>
    </section>
  );
}

function Commitment() {
  return (
    <section className="drb-sec drb-sec-white" aria-label="Komitmen transparansi CIVORA">
      <div className="land-wrap drb-quote-grid">
        <div className="drb-quote-copy civ-rev civ-rev-left">
          <span className="drb-info-kicker">Komitmen Portal</span>
          <blockquote>&ldquo;Setiap laporan warga harus <span>terukur prosesnya</span> dan berakhir pada <span>bukti nyata.</span>&rdquo;</blockquote>
          <p>Metadata EXIF foto dibersihkan otomatis demi privasi pelapor. Verifikator tidak diperbolehkan menutup tuntas laporan yang diverifikasinya sendiri.</p>
        </div>
        <div className="drb-quote-art civ-rev civ-rev-up">
          <img src="assets/img/svc-hero-wide.jpg" alt="Ilustrasi pelayanan warga terpadu Kota Semarang" width="960" height="540" loading="lazy" />
        </div>
      </div>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer className="drb-footer" aria-label="Footer CIVORA Kota Semarang">
      <div className="land-wrap drb-footer-top">
        <div className="drb-footer-brand civ-rev civ-rev-left">
          <div className="drb-footer-logo">
            <svg width="32" height="32" viewBox="0 0 100 100" aria-hidden="true">
              <path d="M76.05 28.14 A34 34 0 1 0 76.05 71.86" fill="none" stroke="#12355B" strokeWidth="12" strokeLinecap="round" />
              <path fillRule="evenodd" fill="#F2994A" d="M50 70 C50 70 37 56 37 46 A13 13 0 0 1 63 46 C63 56 50 70 50 70Z M50 41 a5 5 0 1 0 0.01 0Z" />
              <circle cx="84" cy="50" r="6" fill="#136F69" />
            </svg>
            <strong>civora</strong>
          </div>
          <p>Layanan Publik &middot; Peta Laporan &middot; Musyawarah Warga Kota Semarang. Mockup simulasi tanpa backend.</p>
          <p className="drb-logo-meaning">Huruf C = lingkaran musyawarah dengan bukaan sebagai pintu. Pin oranye = laporan di peta. Titik teal = warga masuk, urusan tuntas.</p>
        </div>

        <div className="drb-footer-cols civ-rev civ-rev-right">
          <div>
            <h4>Layanan</h4>
            <a href="#lapor">Buat Laporan</a>
            <a href="#layanan">Layanan Harian</a>
            <a href="#peta">Peta Laporan</a>
            <a href="#musyawarah">Forum Warga</a>
          </div>
          <div>
            <h4>Transparansi</h4>
            <a href="#laporan">Detail Laporan &amp; Bukti</a>
            <a href="#analitik">Data Wilayah</a>
            <a href="#komunitas/kampanye">Kampanye &amp; Relawan</a>
            <a href="#komunitas">Komunitas</a>
          </div>
          <div>
            <h4>Akses</h4>
            <a href="#masuk">Masuk Akun</a>
            <a href="#dashboard">Buka Portal</a>
            <button type="button" className="drb-footer-demo-btn" id="land-demo-btn" onClick={() => openDemoModeModal()}>Mode Demo</button>
          </div>
        </div>
      </div>
      <div className="drb-footer-watermark" aria-hidden="true">CIVORA</div>
      <div className="land-wrap drb-footer-bottom">
        <span>&copy; 2026 CIVORA Kota Semarang &middot; Simulasi lokal, bukan kanal pengaduan resmi.</span>
        <span>{`Darurat jiwa: ${DATA.EMERGENCY_NUMBER}`}</span>
      </div>
    </footer>
  );
}

function Landing({ main }: { main: HTMLElement }) {
  const tuntas = state.reports.filter((r) => toStatusKey(r.status) === "tuntas");
  const activeReports = state.reports.filter((r) => !["digabung", "ditolak"].includes(toStatusKey(r.status)));
  const heroFeat = tuntas[0] || activeReports[0] || state.reports[0];

  useLayoutEffect(() => {
    // Smooth Directional Scroll Reveal Observer (left/right -> center, bottom -> top)
    const revEls = main.querySelectorAll(".civ-rev:not(.is-visible)");
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
      );
      revEls.forEach((el) => io.observe(el));
      return () => io.disconnect();
    } else {
      revEls.forEach((el) => el.classList.add("is-visible"));
    }
  }, [main]);

  return (
    <>
      <Hero />
      <PublicServices />
      <PortalBanner resolved={tuntas.length} />
      <ReportNews heroFeat={heroFeat} activeReports={activeReports} />
      <CommunityBanner />
      <NetworkMap />
      <PublicInformation />
      <Commitment />
      <LandingFooter />
    </>
  );
}

export function renderLandingView(main: HTMLElement) {
  renderMarkup(<Landing main={main} />);

  // Real Interactive Leaflet Mini-Map for Semarang Network Section
  const miniMap = createLeafletMap("land-map", SEMARANG_CENTER, 12, "standard");
  if (miniMap) {
    state.reports
      .filter((r) => !["digabung", "ditolak"].includes(toStatusKey(r.status)))
      .forEach((r) => {
        window.L.marker([r.lat, r.lng], { icon: createPinIcon(r) })
          .addTo(miniMap)
          .bindPopup(
            `<div style="max-width:200px; font-family:var(--font-sans);">
              <div style="font-size:11px; font-weight:700; color:#4E6072;">${esc(r.id)} &middot; ${esc(statusLabel(r.status))}</div>
              <div style="font-size:12.5px; font-weight:700; margin:3px 0 6px;">${esc(r.title)}</div>
              <a href="#laporan/${esc(r.id)}" style="font-size:11.5px; font-weight:700; color:#12355B; text-decoration:underline;">Buka Detail</a>
            </div>`
          );
      });
  }
}
