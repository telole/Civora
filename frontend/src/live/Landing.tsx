import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import L from 'leaflet';
import type { LiveUser } from './api';
import { DISTRICTS, DISTRICT_CENTERS, SEMARANG_WILAYAH } from './regions';
import { categoryLabels, shortCode, statusLabels } from './ReportVisuals';
import { matchesService, normalized, reportHref, serviceHref, usePortalDirectory, type DirectoryReport } from './PortalDirectory';

type Directory = ReturnType<typeof usePortalDirectory>;
const villageCount = Object.values(SEMARANG_WILAYAH).flat().length;
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' });

function stagger(ms: number): CSSProperties {
  return { "--stagger": `${ms}ms` } as CSSProperties;
}

const serviceCards = [
  {
    href: "#layanan/sidnok-adminduk",
    title: "Si D'Nok Adminduk",
    desc: "Informasi dokumen kependudukan digital dari Disdukcapil.",
    img: "assets/img/svc-admin.jpg"
  },
  {
    href: "#layanan/epuskesmas-pustaka",
    title: "e-Puskesmas (PUSTAKA)",
    desc: "Pendaftaran daring dan antrean puskesmas Kota Semarang.",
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
    desc: "Persyaratan dan tahapan pengajuan izin daerah.",
    img: "assets/img/svc-hero.jpg"
  },
  {
    href: "#layanan/dlh-sampah-lingkungan",
    title: "Lingkungan & DLH",
    desc: "Pengelolaan sampah dan informasi kebersihan lingkungan.",
    img: "assets/img/svc-waste.jpg"
  }
];

function Hero({ reports, services }: Directory) {
  const input = useRef<HTMLInputElement>(null);
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = input.current?.value.trim() ?? '';
    const q = normalized(raw);
    if (!q) { location.hash = '#peta'; return; }
    const exact = reports.items?.find(r => r.id.toLowerCase() === q);
    if (exact) { location.hash = reportHref(exact.id); return; }
    // Pasted IDs must work even before the summaries finish loading.
    if (!reports.items && /^cvr-[a-f0-9]{32}$/.test(q)) {
      location.hash = reportHref('CVR-' + q.slice(4)); return;
    }
    const matches = services.items?.filter(s => matchesService(s, q)) ?? [];
    if (matches.length === 1 && !reports.items?.some(r => normalized(r.title + ' ' + r.district).includes(q))) {
      location.hash = serviceHref(matches[0].slug); return;
    }
    if (q === 'layanan') { location.hash = '#layanan'; return; }
    location.hash = '#peta?q=' + encodeURIComponent(raw);
  }

  function openCategory(category: string) {
    location.hash = '#peta?category=' + encodeURIComponent(category);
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
              <input type="search" ref={input} id="drb-search-inp" className="drb-search-inp" placeholder="Cari jalan, layanan, atau kode CVR-001..." autoComplete="off" maxLength={140} />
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
          <div id="drb-hero-vis" className="drb-hero-visual civ-rev civ-rev-up is-visible" aria-hidden="true">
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

function PublicServices({ services }: Pick<Directory, 'services'>) {
  const cards = serviceCards.filter(c => services.items?.some(s => serviceHref(s.slug) === c.href));
  return (
    <section className="drb-sec drb-sec-light" id="sec-layanan" aria-labelledby="drb-svc-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-svc-title">Layanan Publik<br/>untuk <span>Warga</span></h2>
          <p className="drb-head-sub civ-rev civ-rev-right">Akses langsung layanan daring resmi Pemerintah Kota Semarang lengkap dengan syarat dokumen dan tautan portal resmi.</p>
        </div>

        {services.error ? <p role="alert">{services.error} <button type="button" className="prose-link" onClick={services.refresh}>Coba lagi</button></p>
          : !cards.length && <p role="status">{services.items ? 'Direktori layanan belum tersedia.' : 'Memuat layanan…'}</p>}
        <div className="drb-svc-grid">
          {cards.map((s, i) => (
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

function PortalBanner({ user, reports, services, resolved }: Directory & { user: LiveUser | null }) {
  return (
    <section className="drb-sec drb-sec-white" aria-label="Portal Satu Pintu CIVORA">
      <div className="land-wrap">
        <div className="drb-app-banner civ-rev civ-rev-up">
          <div className="drb-app-copy civ-rev civ-rev-left">
            <span className="drb-app-kicker">Satu Pintu Digital</span>
            <h2 className="drb-app-title">Portal <span>CIVORA</span> Semarang</h2>
            <p>Buat laporan dalam 4 langkah mudah, lacak status secara terbuka, dan cek foto bukti tuntas langsung dari perangkat Anda.</p>
            <div className="drb-app-actions">
              <a href="#peta" className="btn drb-btn-orange">Buka Peta Laporan &rarr;</a>
              {!user || user.role === 'warga' ? <a href="#lapor" className="btn drb-btn-outline-light">Buat Laporan</a>
                : <a href="#tugas" className="btn drb-btn-outline-light">Ruang Tugas</a>}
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
                <div><strong className="tabular">{reports.items?.length ?? '—'}</strong><small>Laporan</small></div>
                <div><strong className="tabular">{resolved ?? '—'}</strong><small>Tuntas</small></div>
              </div>
              <div className="drb-phone-mini-row"><span>{DISTRICTS.length}</span><small>Kecamatan</small></div>
              <div className="drb-phone-mini-row"><span>{villageCount}</span><small>Kelurahan</small></div>
              <div className="drb-phone-mini-row is-teal"><span>6</span><small>Layanan Resmi Pemkot</small></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Never use intake or objection photos as public thumbnails. A category
// illustration is labelled separately from an actual closure photograph.
const illustrations: Record<string, string> = {
  jalan: 'prop-mobility.jpg', drainase: 'impact-before.jpg', lampu: 'report-pju.jpg',
  lingkungan: 'prop-green.jpg', fasilitas: 'prop-community.jpg',
};
function ReportImage({ report, featured = false }: { report: DirectoryReport; featured?: boolean }) {
  const [failed, setFailed] = useState(false);
  const proof = !failed && report.status === 'tuntas' && report.afterPhoto?.startsWith('/api/v1/reports/' + report.id + '/photos/');
  const url = proof ? report.afterPhoto : 'assets/img/' + (illustrations[report.category] || 'prop-community.jpg');
  return <>
    <img src={url} alt={proof ? 'Foto bukti tuntas' : ''} width={featured ? 640 : 112} height={featured ? 440 : 80}
      loading="lazy" className={featured ? undefined : 'drb-news-thumb'} onError={() => setFailed(true)} />
    {!proof && <span className="landing-illustration">Ilustrasi</span>}
  </>;
}

function ReportNews({ reports }: Pick<Directory, 'reports'>) {
  const active = (reports.items ?? []).filter(r => !['digabung', 'ditolak'].includes(r.status));
  const heroFeat = active.find(r => r.status === 'tuntas') ?? active[0];
  const sideReports = active.filter(r => r.id !== heroFeat?.id).slice(0, 3);
  const statusText = (r: DirectoryReport) => shortCode(r.id) + ' · ' + statusLabels[r.status];
  const locationText = (r: DirectoryReport) => r.district + ' · ' + dateFormat.format(new Date(r.updatedAt));
  // The public front page never repeats private free-text titles, even for staff.
  const publicTitle = (r: DirectoryReport) => categoryLabels[r.category] + ' di Kel. ' + r.kelurahan;

  return (
    <section className="drb-sec drb-sec-light" id="sec-bukti" aria-labelledby="drb-news-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-news-title">Laporan &amp; Bukti <span>Terkini</span></h2>
          <a href="#laporan" className="drb-see-all civ-rev civ-rev-right">Lihat Semua <span aria-hidden="true">&rarr;</span></a>
        </div>

        {reports.error ? <p role="alert">{reports.error} <button type="button" className="prose-link" onClick={reports.refresh}>Coba lagi</button></p>
          : !heroFeat && <p role="status">{reports.items ? 'Belum ada laporan aktif atau bukti tuntas di wilayah ini.' : 'Memuat laporan terkini…'}</p>}
        <div className={'drb-news-grid' + (!sideReports.length ? ' one-story' : '')}>
          {heroFeat && (
            <a href={reportHref(heroFeat.id)} className="drb-news-feat civ-rev civ-rev-up">
              <ReportImage report={heroFeat} featured />
              <div className="drb-news-scrim" aria-hidden="true"></div>
              <div className="drb-news-feat-body">
                <span className="drb-feat-pill" title={heroFeat.id}>{statusText(heroFeat)}</span>
                <h3>{publicTitle(heroFeat)}</h3>
                <small>{locationText(heroFeat)}</small>
              </div>
            </a>
          )}
          <div className="drb-news-list">
            {sideReports.map((r, i) => (
              <a key={r.id} href={reportHref(r.id)} className="drb-news-item civ-rev civ-rev-right" style={stagger(i * 90)}>
                <ReportImage report={r} />
                <div className="drb-news-copy">
                  <span className="drb-news-meta" title={r.id}>{statusText(r)}</span>
                  <h3>{publicTitle(r)}</h3>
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

function NetworkMap({ reports }: Pick<Directory, 'reports'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [missing, setMissing] = useState(false);
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports.items ?? []) {
      if (!['digabung', 'ditolak'].includes(r.status)) counts.set(r.district, (counts.get(r.district) ?? 0) + 1);
    }
    return counts;
  }, [reports.items]);

  // Do not request third-party tiles for people who never scroll to the map.
  useEffect(() => {
    if (!('IntersectionObserver' in window)) { setVisible(true); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); }
    }, { rootMargin: '120px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  const layers = useRef<L.LayerGroup>(null);
  useEffect(() => {
    if (!visible) return;
    const m = L.map(ref.current, { scrollWheelZoom: false }).setView([-7.016, 110.401], 11);
    const tile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    tile.on('tileerror', () => setMissing(true)).addTo(m);
    layers.current = L.layerGroup().addTo(m);
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(ref.current);
    return () => { resize.disconnect(); m.remove(); layers.current = null; };
  }, [visible]);

  useEffect(() => {
    const layer = layers.current;
    if (!layer) return;
    layer.clearLayers();
    groups.forEach((count, district) => {
      const center = DISTRICT_CENTERS[district] as L.LatLngTuple | undefined;
      if (!center) return;
      const label = district + ': ' + count + ' laporan';
      const icon = L.divIcon({ className: 'landing-map-pin', iconSize: [34, 34], html: String(count) });
      L.marker(center, { title: label, alt: label, icon }).addTo(layer)
        .on('click', () => { location.hash = '#peta?district=' + encodeURIComponent(district); });
    });
  }, [groups, visible]);
  return (
    <section className="drb-sec drb-sec-white" aria-labelledby="drb-map-title">
      <div className="land-wrap">
        <div className="drb-split-head">
          <h2 className="drb-h2 civ-rev civ-rev-left" id="drb-map-title">Jaringan laporan di seluruh<br/><span>Kota Semarang</span></h2>
          <div className="civ-rev civ-rev-right drb-map-cta-col">
            <p>Mencakup <strong>{DISTRICTS.length} kecamatan</strong> dan <strong>{villageCount} kelurahan</strong>. Pin menunjukkan jumlah laporan di pusat kecamatan, bukan alamat pelapor.</p>
            <a href="#peta" className="btn drb-btn-orange btn-sm">Buka Peta Interaktif &rarr;</a>
          </div>
        </div>

        <div className="drb-map-frame civ-rev civ-rev-up">
          <div ref={ref} id="land-map" aria-label="Peta sebaran laporan Kota Semarang"></div>
        </div>
        {missing && <p role="status" className="field-hint">Sebagian peta tidak tersedia. <a className="prose-link" href="#laporan">Buka daftar laporan</a></p>}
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

function LandingFooter({ user, registrationOpen }: {user: LiveUser | null; registrationOpen: boolean}) {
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
          <p>Layanan Publik &middot; Peta Laporan &middot; Musyawarah Warga Kota Semarang. Portal warga independen, bukan kanal pengaduan pemerintah.</p>
          <p className="drb-logo-meaning">Huruf C = lingkaran musyawarah dengan bukaan sebagai pintu. Pin oranye = laporan di peta. Titik teal = warga masuk, urusan tuntas.</p>
        </div>

        <div className="drb-footer-cols civ-rev civ-rev-right">
          <div>
            <h4>Layanan</h4>
            {(!user || user.role === "warga") && <a href="#lapor">Buat Laporan</a>}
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
            {user ? <><a href="#dashboard">Buka Portal</a><a href="#akun">Akun Saya</a></>
              : <><a href="#masuk">Masuk Akun</a>{registrationOpen && <a href="#daftar">Daftar Warga</a>}</>}
          </div>
        </div>
      </div>
      <div className="drb-footer-watermark" aria-hidden="true">CIVORA</div>
      <div className="land-wrap drb-footer-bottom">
        <span>&copy; 2026 CIVORA Kota Semarang &middot; Bukan kanal pengaduan resmi.</span>
        <span>Tidak menerima permintaan darurat.</span>
      </div>
    </footer>
  );
}

export default function Landing({ user, registrationOpen }: { user: LiveUser | null; registrationOpen: boolean }) {
  const directory = usePortalDirectory(user);
  useLayoutEffect(() => {
    const elements = document.querySelectorAll('#main-content .civ-rev:not(.is-visible)');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    }), { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
    elements.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [directory.services.items, directory.reports.items]);

  return <>
    <Hero {...directory} />
    <PublicServices services={directory.services} />
    <PortalBanner user={user} {...directory} />
    <ReportNews reports={directory.reports} />
    <CommunityBanner />
    <NetworkMap reports={directory.reports} />
    <PublicInformation />
    <Commitment />
    <LandingFooter user={user} registrationOpen={registrationOpen} />
  </>;
}
