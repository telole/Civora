/* Local browser test: four fictional applications, four independently scoped operators.
   Run with: node tests/service-lifecycle.cjs (set CHROMIUM_PATH for system Chromium). */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ logLevel: 'error', server: {host:'127.0.0.1',port:0} });
  await server.listen();
  let browser;
  try {
    const base = 'http://127.0.0.1:'+server.httpServer.address().port+'/';
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
    const page = await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:\/\//, r=>new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort());
    const switchAs = async (role,id) => {
      await page.goto(base+'?demo=1#beranda');
      await page.locator('#demo-role-form').waitFor();
      await page.check('#demo-role-'+role);
      if(id) await page.selectOption('#demo-petugas-id',id);
      await page.click('#demo-role-form button[type=submit]');
      await page.locator('#demo-role-form').waitFor({state:'hidden'});
      await page.goto(base+'#layanan');
      await page.waitForSelector('#svc-type-select');
    };
    const roles = [
      ['sidnok-adminduk','disdukcapil','warga'], ['epuskesmas-pustaka','dinkes','komunitas'],
      ['bapenda-lakone-pbb','bapenda','warga'], ['dpmptsp-perizinan','dpmptsp','komunitas']
    ];
    const tickets=[];
    for(const [slug,agency,applicant] of roles){
      console.log('Submit demo:',slug,applicant);
      await switchAs(applicant);
      await page.goto(base+'#layanan/'+slug);
      assert.match(await page.locator('.svc-official-box a').getAttribute('href'),/^https:\/\/[^/]+\.semarangkota\.go\.id\//);
      await page.fill('#svc-name','Pemohon Demo');
      await page.fill('#svc-note','Keperluan fiktif untuk pengujian CIVORA');
      await page.click('#svc-apply-form button[type=submit]');
      assert.match(await page.locator('#civora-confirm-form').innerText(),/bukan nomor resmi/);
      await page.click('#confirm-ok');
      await page.waitForSelector('[data-service-ticket]');
      const id = await page.locator('[data-service-ticket]').getAttribute('data-service-ticket');
      assert.match(id,/^DEMO-LYN-/);
      assert.equal(new URL(page.url()).hash,'#tugas/layanan/'+id);
      tickets.push({id,agency,applicant});
    }
    assert.equal(new Set(tickets.map(t=>t.id)).size,4);
    for(const t of tickets){
      const {id,agency,applicant} = t;
      console.log('Verify queue / notifications:',agency,applicant);
      await switchAs('petugas','petugas-'+agency);
      await page.goto(base+'#notifikasi');
      const msg = page.locator('.notif-row[href="#tugas/layanan/'+id+'"]').first();
      await msg.click();
      await page.locator('[data-service-ticket="'+id+'"]').waitFor();
      await page.goto(base+'#tugas');
      await page.locator('[data-ptab=layanan]').click();
      const rows=page.locator('[data-service-ticket]');
      const ids=await rows.evaluateAll(es=>es.map(e=>e.dataset.serviceTicket));
      assert.ok(ids.includes(id));
      assert.ok(tickets.every(other=>other.agency===agency || !ids.includes(other.id)));
      assert.equal(Number((await page.locator('[data-ptab=layanan]').innerText()).match(/\d+/)[0]),ids.length);
      assert.equal(await page.locator('[data-svc-step="'+id+'"][data-next=Selesai]').count(),0);
      await page.click('[data-svc-step="'+id+'"][data-next=Diproses]');
      await page.click('#confirm-ok');
      await page.click('[data-svc-step="'+id+'"][data-next=Selesai]');
      await page.click('#confirm-ok');
      await page.locator('[data-service-ticket="'+id+'"]').waitFor({state:'detached'});
      assert.equal(Number((await page.locator('[data-ptab=layanan]').innerText()).match(/\d+/)[0]),ids.length-1);
      await page.reload();
      const actor=await page.evaluate(()=>getUser().id);
      assert.equal(actor,'petugas-'+agency);
      await page.goto(base+'#notifikasi');
      assert.equal(await page.locator('.notif-row').filter({hasText:id}).filter({hasText:'kini berstatus'}).count(),0);
      await switchAs(applicant);
      await page.goto(base+'#notifikasi');
      const updates=page.locator('.notif-row').filter({hasText:id}).filter({hasText:'kini berstatus'});
      await updates.first().waitFor();
      assert.equal(await updates.count(),2);
      await updates.filter({hasText:'Selesai'}).click();
      assert.match(await page.locator('[data-service-ticket="'+id+'"]').innerText(),/Selesai/);
      await page.getByText('Kembali ke Ruang Tugas').click();
      await page.locator('[data-service-ticket="'+id+'"]').waitFor();
      for(const other of tickets.filter(o=>o.applicant!==applicant)) {
        assert.equal(await page.locator('[data-service-ticket="'+other.id+'"]').count(),0);
        await page.goto(base+'#tugas/layanan/'+other.id);
        await page.getByRole('heading',{name:'Tiket tidak tersedia untuk akun ini'}).waitFor();
        assert.equal(await page.locator('[data-service-ticket]').count(),0);
      }
      await switchAs('petugas','petugas-1');
      await page.goto(base+'#tugas/layanan/'+id);
      await page.getByRole('heading',{name:'Tiket tidak tersedia untuk akun ini'}).waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: 4/4 provider links, applications, dedicated operator queues and counts, ordered statuses, persisted identities, private tracking and applicant-only update notifications.');
  } finally { await browser?.close(); await server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
