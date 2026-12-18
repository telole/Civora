'use strict';
const assert = require('node:assert/strict');

// Berdasarkan parseHash() dari branch main, commit 522fe9f. Versi master
// memiliki rute, formulir, dan konten yang berbeda dari situs GitHub Pages.
const report = 'laporan/CVR-001';
const service = 'layanan/sidnok-adminduk';
const topic = 'musyawarah/MSW-01';
const publicViews = ['beranda', 'masuk'];
const portal = [
  'dashboard', 'peta', 'laporan', report, 'lapor', 'layanan', service, 'musyawarah',
  topic, 'komunitas', 'aksi', 'analitik', 'transparansi', 'notifikasi', 'tugas', 'akun',
];
const details = [
  ...[2, 3, 4, 5, 6, 7, 8].map(n => 'laporan/CVR-00' + n),
  'layanan/epuskesmas-pustaka', 'layanan/bapenda-lakone-pbb', 'layanan/dpmptsp-perizinan',
  'layanan/mpp-semarang-mangkang', 'layanan/dlh-sampah-lingkungan',
  'musyawarah/MSW-02', 'musyawarah/MSW-03',
];
const roleRoutes = {
  guest: [...publicViews, '', 'landing', 'login', 'tidak-ada', ...portal],
  warga: [...portal, ...details, 'laporan/tidak-ada', 'layanan/tidak-ada', 'musyawarah/tidak-ada', 'masuk'],
  komunitas: ['dashboard', 'akun', 'tugas', 'komunitas', 'laporan/CVR-003'],
  petugas: ['dashboard', 'akun', 'tugas', 'lapor', 'laporan/CVR-002', service],
  admin: ['dashboard', 'akun', 'tugas', 'lapor', 'laporan/CVR-007', 'musyawarah'],
};

function cases(smoke, flows) {
  const list = [];
  for (const [role, routes] of Object.entries(roleRoutes)) {
    const hashes = smoke ? (role === 'guest' ? publicViews : role === 'warga' ? portal : ['dashboard', 'tugas']) : routes;
    for (const hash of hashes) list.push({ role, hash });
    if (flows) {
      for (const [hash, label, action] of interactions[role]) {
        list.push({ role, hash, label, action });
      }
    }
  }
  return list;
}

const click = selector => async page => { await page.locator(selector).first().click(); };
const tab = (key, value) => async page => {
  const selector = '[data-' + key + '="' + value + '"]';
  await page.locator(selector).click();
  await page.locator(selector + '[aria-selected="true"]').waitFor();
};
const wizard = step => async page => {
  await page.fill('#rep-title', 'Laporan pengujian lokal');
  await page.click('#wiz-next');
  await page.waitForSelector('#rep-address');
  if (step === 2) return;
  await page.fill('#rep-address', 'Jalan Simpang Lima');
  await page.click('#wiz-next');
  await page.waitForSelector('#rep-desc');
  if (step === 3) return;
  await page.fill('#rep-desc', 'Contoh keterangan lokal untuk pengujian tampilan.');
  await page.click('#btn-sample-photo');
  await page.click('#wiz-next');
  await page.waitForSelector('#rep-consent', { state: 'attached' });
};
const interactions = {
  guest: [
    ['beranda', 'pencarian', async page => {
      await page.fill('#drb-search-inp', 'CVR-001');
      await page.press('#drb-search-inp', 'Enter');
      await page.locator('#detail-map').waitFor({ state: 'attached' });
    }],
    ['beranda', 'kategori', async page => {
      await page.click('[data-quick-cat="jalan"]');
      assert.equal(await page.inputValue('#map-cat'), 'jalan');
    }],
    ['beranda', 'demo', click('#land-demo-btn')],
    ['masuk', 'petugas', tab('auth-tab', 'staff')],
  ],
  warga: [
    ['dashboard', 'aktif', click('[data-dash-seg="aktif"]')],
    ['dashboard', 'hasil-kosong', async page => {
      await page.fill('#dash-live-search', 'tidak-ada-hasil');
      await page.locator('#dash-reset-btn').waitFor();
    }],
    ['dashboard', 'cari-cepat', async page => {
      await page.keyboard.press('Control+k');
      await page.fill('#gs-input', 'CVR-003');
      await page.locator('#gs-results a').first().waitFor();
    }],
    ['peta', 'filter', async page => {
      await page.selectOption('#map-cat', 'jalan');
      await page.locator('#map-reset-filter').waitFor({ state: 'attached' });
    }],
    ['peta', 'lapisan', click('#btn-map-layers')],
    ['laporan', 'galeri', click('[data-dir-mode="gallery"]')],
    [report, 'pantau', click('#btn-follow')],
    [report, 'foto', click('#btn-lightbox')],
    ['lapor', 'draf', async page => {
      await page.fill('#rep-title', 'Contoh judul lokal');
      await page.click('#btn-save-draft');
      await page.reload();
      assert.equal(await page.inputValue('#rep-title'), 'Contoh judul lokal');
    }],
    ...[2, 3, 4].map(step => ['lapor', 'langkah-' + step, wizard(step)]),
    ['layanan', 'loket', async page => { await page.selectOption('#svc-type-select', 'katalog_loket'); }],
    [service, 'validasi', async page => {
      await page.locator('#svc-apply-form [type="submit"]').click();
      await page.locator('#err-svc-name').waitFor();
    }],
    ['musyawarah', 'urut', async page => { await page.selectOption('#msw-sort-select', 'support'); }],
    ['musyawarah', 'dialog-topik', click('#btn-new-topic')],
    [topic, 'balas', click('[data-reply-id]')],
    ['komunitas', 'gabung', click('[data-join-com]')],
    ['aksi', 'relawan', click('[data-join-cmp]')],
    ['analitik', 'ke-peta', async page => {
      await page.click('[data-ana-cat="jalan"]');
      assert.equal(await page.inputValue('#map-cat'), 'jalan');
    }],
    ['notifikasi', 'tautan', async page => {
      await page.locator('#main-content .ledger-row[href="#laporan/CVR-001"]').first().click();
      await page.locator('#btn-follow').waitFor();
    }],
    ['notifikasi', 'dibaca', click('#btn-mark-all-read')],
    ['akun', 'nama', click('#warga-edit-name')],
    ...['layanan', 'draf'].map(t => ['tugas', t, tab('tab', t)]),
  ],
  komunitas: [['tugas', 'verifikasi-tugas', tab('ktab', 'tugas')]],
  petugas: [['tugas', 'layanan', tab('ptab', 'layanan')]],
  admin: ['banding', 'duplikat', 'musyawarah', 'rbac', 'audit'].map(t => ['tugas', t, tab('atab', t)]),
};

module.exports = { cases };
