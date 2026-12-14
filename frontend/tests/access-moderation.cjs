'use strict';
// Local-only entry-point regression tests; no external tile, asset or API request leaves the test browser.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const server = await (await import('vite')).createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
  await server.listen();
  const base = 'http://127.0.0.1:' + server.httpServer.address().port;
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH}).catch(async error => { await server.close(); throw error; });
  const page = await browser.newPage({reducedMotion:'reduce'}); const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7000);
  await page.route('**/*',route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  async function go(hash, role) {
    await page.evaluate(({hash,role}) => { if(role) setActiveRole(role); ui.akunTab = 'default'; navigate(hash); }, {hash,role});
    await page.waitForFunction(hash => location.hash === hash, hash);
  }
  async function flag(selector) {
    await page.click(selector); await page.locator('input[name="flag-reason"]').first().check(); await page.check('#flag-pledge'); await page.click('#flag-submit');
    await page.locator('#flag-anti-spam-form').waitFor({state:'hidden'}).catch(async error=>{
      throw new Error("Flag " + selector + ": " + JSON.stringify(errors) + "; " + await page.locator('#flag-err').textContent() + "; " + error.message);
    });
  }
  try {
    await page.goto(base+'/#masuk'); await page.waitForFunction(()=>typeof renderRoute === 'function' && !!document.querySelector('#auth-phone'));
    await page.getByRole('link',{name:'Lihat peta tanpa masuk'}).click();
    await page.locator('#main-map').waitFor(); assert.equal(new URL(page.url()).hash,'#peta');
    await page.evaluate(()=>navigate('#dashboard')); await page.locator('#auth-phone').waitFor(); assert.match(page.url(),/#masuk$/);
    await go('#laporan/CVR-002');
    await page.click('#btn-follow'); await page.locator('#otp-form').waitFor();
    assert.equal(await page.evaluate(()=>getFollowedReportIds('guest').length),0);
    await page.click('#otp-cancel');
    await go('#laporan/CVR-002','warga');
    await page.click('#btn-follow'); await page.click('#follow-confirm');
    await go('#tugas'); await page.locator('[data-tab="laporan"]').click();
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-001"]').count(),1);
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-002"]').count(),0);
    await page.click('[data-tab="pantau"]');
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-001"]').count(),0);
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-002"]').count(),1);
    assert.deepEqual(await page.evaluate(()=>getFollowedReportIds('warga-3')),[]);
    await page.reload(); await page.click('[data-tab="pantau"]'); await page.locator('#warga-tab-body [href="#laporan/CVR-002"]').waitFor();
    // Demo identity is scoped by actor ID, not just role name.
    await page.evaluate(()=>{ setActiveRole('warga','warga-2'); ui.akunTab='laporan'; renderRoute(); });
    await page.locator('#warga-tab-body [href="#laporan/CVR-002"]').waitFor();
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-001"]').count(),0);
    await page.click('[data-tab="pantau"]');
    assert.equal(await page.locator('#warga-tab-body [href="#laporan/CVR-002"]').count(),0);
    // Explicit following produces a status-only notice. The incoming owner gets the detailed one.
    const notices = await page.evaluate(()=>{
      setActiveRole('petugas');
      const report = findReport('CVR-002');
      const result = transitionReport(report,'transferred',getUser(),{target:'Komunitas Lapangan', reason:'Alasan-internal-QA'});
      return {ok: result.ok, follower: getUserNotifications('warga-1').filter(n=>n.text.startsWith('Status laporan yang Anda pantau, CVR-002'))};
    });
    assert.equal(notices.ok,true); assert.equal(notices.follower.length,1);
    assert.doesNotMatch(notices.follower[0].text,/Alasan-internal-QA/);
    // Inject a synthetic internal audit entry into an otherwise ordinary report.
    await page.evaluate(()=> {
      const r = findReport('CVR-001'); r.timeline.push({status:'tuntas',event:'escalation_resolved',at:'2026-12-13 12:00',actor:'Aktor-Privat-QA',note:'CATATAN-RAHASIA-QA'});
      saveState();
    });
    await go('#laporan/CVR-001','guest'); const timeline=page.locator('[aria-label="Linimasa penanganan"]');
    assert.match(await timeline.innerText(),/Tuntas/); assert.doesNotMatch(await timeline.innerText(),/Aktor-Privat-QA|CATATAN-RAHASIA-QA|12:00/);
    await go('#musyawarah/MSW-01','warga');
    await flag('[data-flag-comment="c-1"]');
    await page.reload(); await page.locator('#btn-flag-detail').waitFor(); await flag('#btn-flag-detail');
    await go('#tugas','admin'); await page.click('[data-atab="musyawarah"]');
    assert.match(await page.locator('[data-atab="musyawarah"]').innerText(),/2/);
    await page.locator('[data-mod-keep="MSW-01"]').click(); await page.click('#confirm-ok');
    assert.equal(await page.locator('[data-mod-keep="MSW-01"]').count(),0);
    await page.click('[data-mod-hide="MSW-01/c-1"]'); await page.fill('#confirm-reason','Uji simulasi moderasi lokal'); await page.click('#confirm-ok');
    assert.match(await page.locator('[data-atab="musyawarah"]').innerText(),/0/);
    await go('#musyawarah/MSW-01','guest');
    await page.locator('[data-comment-id="c-2"]').waitFor();
    assert.equal(await page.locator('[data-comment-id="c-1"]').count(),0);
    assert.doesNotMatch(await page.locator('main').innerText(),/Kami siap mengoordinasikan relawan/);
    await page.reload(); await page.locator('[data-comment-id="c-2"]').waitFor();
    assert.equal(await page.locator('[data-comment-id="c-1"]').count(),0);
    assert.deepEqual(errors,[]); console.log('PASS guest map + guard; identity-scoped owned/followed lists; reload; safe public timeline; actual flag → admin queue → keep topic/hide comment; thread and reply privacy.');
  } finally { await browser.close(); await server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
