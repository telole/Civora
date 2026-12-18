// Offline browser test of repeated disputes, a failed write, real image uploads and SoD.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const {createServer} = await import('vite');
  const server = await createServer({logLevel:'error',server:{host:'127.0.0.1', port:0, hmr:false}});
  await server.listen(); const base = 'http://127.0.0.1:'+server.httpServer.address().port+'/';
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}});
    page.setDefaultTimeout(12000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
    async function as(role, id) {
      await page.goto(base+'?demo=1#masuk');
      await page.locator('#demo-role-form').waitFor();
      await page.check('#demo-role-'+role);
      if (id) await page.selectOption('#demo-petugas-id',id);
      await page.locator('#demo-role-form [type=submit]').click();
      await page.locator('#demo-role-form').waitFor({state:'hidden'});
    }
    const go=async id=>{await page.goto(base+'#laporan/'+id);await page.locator('.detail-breadcrumb').waitFor();};
    const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('civora_mockup_state_v9')));
    const report=async id=>(await data()).reports.find(r=>r.id===id);
    const id='CVR-001', file=path.resolve('public/assets/img/impact-before.webp');
    async function reopen(round, checkQuota=false) {
      await as('warga');await go(id);
      await page.click('#btn-dispute');await page.setInputFiles('#disp-photo',file);
      await page.waitForFunction(()=>/dikompresi/.test(document.querySelector('#disp-photo-status')?.textContent||''));
      await page.fill('#disp-reason','Lokasi masih perlu ditinjau, uji siklus '+round+'.');
      if(checkQuota){
        await page.evaluate(()=>{
          window.originalSet=Storage.prototype.setItem;
          Storage.prototype.setItem=function(key,value){if(key==='civora_mockup_state_v9')throw new DOMException('Full','QuotaExceededError');return window.originalSet.call(this,key,value)};
        });
        await page.click('#dispute-form [type=submit]');
        assert.match(await page.locator('#disp-err').innerText(),/tidak tersimpan/i);
        assert.equal((await report(id)).status,'tuntas');
        assert.equal(await page.evaluate(()=>findReport('CVR-001').status),'tuntas');
        await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;delete window.originalSet});
      }
      await page.click('#dispute-form [type=submit]');await page.locator('#dispute-form').waitFor({state:'hidden'});
      await page.reload();await page.locator('[data-evidence-cycle="'+round+'"] summary').click();
      const r=await report(id);assert.equal(r.status,'diverifikasi');assert.equal(r.afterPhoto,null);
      assert.equal(r.evidenceHistory.length,round);assert.equal(r.evidenceHistory[round-1].disputeBy,'warga-1');
      assert.match(await page.locator('[data-dispute-evidence="'+round+'"] img').getAttribute('src'),/^data:image\/jpeg;base64,/);
      assert.equal(await page.locator('#compare-box').count(),0);
      return r;
    }
    await reopen(1,true);
    await as('guest');await go(id);
    assert.equal(await page.locator('[data-dispute-evidence]').count(),0);
    assert.equal(await page.locator('[data-evidence-cycle="1"]').count(),1);
    assert.doesNotMatch(await page.locator('#main-content').textContent(),/Lokasi masih perlu ditinjau/);
    await as('petugas','petugas-2');await go(id);assert.equal(await page.locator('[data-dispute-evidence]').count(),0);
    await as('petugas','petugas-1');await go(id);assert.equal(await page.locator('[data-dispute-evidence]').count(),1);
    await page.locator('[data-act=close]').click();await page.setInputFiles('#close-photo',file);
    await page.waitForFunction(()=>/dikompresi/.test(document.querySelector('#close-photo-status')?.textContent||''));
    await page.fill('#close-note','Foto setelah pemeriksaan uji.');await page.click('#close-form [type=submit]');
    await page.locator('#close-form').waitFor({state:'hidden'});
    const first=await report(id);assert.equal(first.status,'tuntas');assert.match(first.afterPhoto,/^data:image\/jpeg;base64,/);
    const r2=await reopen(2);assert.equal(r2.evidenceHistory[1].afterPhoto,first.afterPhoto);assert.equal(r2.escalatedToAdmin,true);
    await as('petugas','petugas-1');await go(id);assert.equal(await page.locator('[data-act=close]').count(),0);
    await as('admin');await go(id);assert.equal(await page.locator('[data-act=close]').count(),0);
    await page.goto(base+'#tugas');await page.locator('[data-a-resolve-esc="'+id+'"]').click();
    await page.fill('#confirm-reason','Tinjauan internal selesai untuk pengujian.');await page.click('#confirm-ok');
    assert.equal((await report(id)).status,'diverifikasi');assert.equal((await report(id)).escalatedToAdmin,false);
    for(const uid of ['warga-1','petugas-1']) assert.ok((await data()).notifications.some(n=>n.userId===uid&&n.text.includes('Tinjauan eskalasi '+id+' selesai')));
    await as('warga');await go('CVR-008');
    await page.click('#btn-appeal');await page.fill('#app-reason','Mohon periksa batas lahan.');await page.click('#appeal-form [type=submit]');
    await as('admin');await go('CVR-008');await page.getByRole('button',{name:'Terima Banding (Kembali ke Diterima)'}).click();
    await page.fill('#confirm-reason','Diperiksa kembali sebagai fasilitas publik.');await page.click('#confirm-ok');
    assert.equal((await report('CVR-008')).status,'diterima');
    await page.click('[data-act=reject]');await page.fill('#rej-reason','Ditolak kembali setelah peninjauan.');await page.click('#reject-form [type=submit]');
    await as('warga');await go('CVR-008');assert.equal(await page.locator('#btn-appeal').count(),0);
    await as('komunitas');await go('CVR-006');assert.equal(await page.locator('[data-act=close]').count(),0);
    assert.deepEqual(errors,[]);console.log('PASS: appeal single use; two upload/reload cycles, archive, privacy, quota rollback, escalation resolution notification, verifier distinct from closer.');
  } finally {await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
