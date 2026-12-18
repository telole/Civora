'use strict';
// End-to-end offline acceptance tests for CIVORA's simulated multi-role workflows.
// Each case starts with an isolated browser profile. Turn changes go through Mode Demo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const { parseArgs } = require('node:util');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const { values } = parseArgs({ options: { candidate:{type:'string',default:'dist'}, filter:{type:'string',default:''}, desktop:{type:'boolean'}, mobile:{type:'boolean'}, out:{type:'string'} } });
const tests = [];
const test = (title, fn) => tests.push({title, fn});
const mime = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const img = new PNG({width:4,height:4,fill:true}); img.data.fill(180); const png = PNG.sync.write(img);
let seq = 0;
let base;
async function serve(dir) {
  dir=fs.realpathSync(dir); fs.accessSync(path.join(dir,'index.html'));
  const server=http.createServer((req,res)=>{
    try {
      const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
      const file=fs.realpathSync(path.join(dir,name==='/'?'index.html':name));
      if (!file.startsWith(dir+path.sep)||!fs.statSync(file).isFile()) throw Error();
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}); fs.createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  base='http://127.0.0.1:'+server.address().port+'/'; return server;
}
async function go(p, hash, demo=false) {
  await p.goto(base+'?qa='+ ++seq +(demo?'&demo=1':'')+'#'+hash);
  await p.locator('#main-content > *').first().waitFor({state:'attached'});
  if(await p.locator('#intro:not([hidden])').count()) await p.keyboard.press('Escape');
}
async function role(p, name, operator) {
  await go(p,'beranda',true);
  await p.locator('#demo-role-'+name).check();
  if(operator) await p.locator('#demo-petugas-id').selectOption(operator);
  await p.locator('#demo-role-form button[type="submit"]').click();
  await p.locator('#demo-role-form').waitFor({state:'detached'});
  assert.equal(await p.locator('body').getAttribute('data-role'),name);
}
async function mainText(p) { return p.locator('#main-content').innerText(); }
async function report(p,id){return p.evaluate(id=>JSON.parse(JSON.stringify(findReport(id))),id);}
async function queue(p,selector){ await go(p,'tugas'); await p.locator(selector).click(); }
const slugs=['sidnok-adminduk','epuskesmas-pustaka','bapenda-lakone-pbb','dpmptsp-perizinan'];
const operators=['petugas-disdukcapil','petugas-dinkes','petugas-bapenda','petugas-dpmptsp'];

test('01 peta publik dari halaman masuk; dashboard tetap privat',async p=>{
  await role(p,'guest'); await go(p,'masuk'); await p.getByRole('link',{name:/lihat peta tanpa masuk/i}).click();
  await p.locator('#map-cat').waitFor(); assert.equal(new URL(p.url()).hash,'#peta');
  await go(p,'dashboard'); assert.equal(new URL(p.url()).hash,'#masuk');
});

test('02 banding milik pelapor kembali ke Diterima; catatan keputusan tidak publik',async p=>{
  await role(p,'warga'); await go(p,'laporan/CVR-008'); await p.click('#btn-appeal');
  await p.fill('#app-reason','CATATAN-UJI-BANDING bukan isi publik.');
  await p.click('#appeal-form [type=submit]'); await p.locator('#appeal-form').waitFor({state:'detached'});
  await role(p,'admin'); await queue(p,'[data-atab=banding]');
  await p.click('[data-app-ok="CVR-008"]'); await p.fill('#confirm-reason','CATATAN-UJI-ADMIN keputusan internal.');
  await p.click('#confirm-ok'); assert.equal((await report(p,'CVR-008')).status,'diterima');
  await role(p,'guest'); await go(p,'laporan/CVR-008'); const s=await mainText(p);
  assert.match(s,/Diterima/i); assert.doesNotMatch(s,/CATATAN-UJI/);
});

test('03 foto sanggahan tersimpan sesudah muat ulang; bukti Tuntas lama menjadi riwayat',async p=>{
  await role(p,'warga'); await go(p,'laporan/CVR-001'); const prior=(await report(p,'CVR-001')).afterPhoto;
  assert.ok(prior); await p.click('#btn-dispute');
  await p.locator('#disp-photo').setInputFiles({name:'kondisi-uji.png',mimeType:'image/png',buffer:png});
  await p.waitForFunction(()=>!document.querySelector('#disp-photo-status').textContent.includes('Belum'));
  await p.fill('#disp-reason','ALASAN-UJI-SANGGAHAN: kondisi terbaru belum sesuai.');
  await p.click('#dispute-form [type=submit]');
  await p.locator('#dispute-form').waitFor({state:'detached'});
  await go(p,'laporan/CVR-001'); const updated=await report(p,'CVR-001');
  assert.equal(updated.status,'diverifikasi'); assert.ok(!updated.afterPhoto,'Foto lama masih dianggap bukti Tuntas aktif');
  assert.match(await mainText(p),/riwayat/i);
  const ownerImages=await p.locator('#main-content img').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')));
  assert.ok(ownerImages.some(src=>src&&src.includes(prior)),'Foto penutupan lama tidak ditemukan di detail');
  assert.ok(ownerImages.some(src=>src&&src.startsWith('data:image/')),'Foto sanggahan hasil unggahan tidak ada setelah reload');
  await role(p,'guest'); await go(p,'laporan/CVR-001');
  assert.doesNotMatch(await mainText(p),/ALASAN-UJI-SANGGAHAN/);
  assert.equal(await p.locator('#main-content img[src^="data:image/"]').count(),0,'Publik dapat melihat bukti sanggahan privat');
});

test('04 verifikator tidak dapat menutup laporannya sendiri',async p=>{
  await role(p,'komunitas'); await go(p,'laporan/CVR-006');
  assert.equal(await p.locator('[data-act=close]:enabled').count(),0);
  const result=await p.evaluate(()=>transitionReport(findReport('CVR-006'),'closed',getUser(),{afterPhoto:'assets/img/impact-after.webp',note:'Uji validasi pemisahan peran'}));
  assert.equal(result.ok,false); assert.notEqual((await report(p,'CVR-006')).status,'tuntas');
});
async function transfer(p,id,target,fromRole='admin',operator) {
  await role(p,fromRole,operator); await go(p,'laporan/'+id);
  const before=await report(p,id); await p.locator('[data-act=transfer]').click();
  await p.selectOption('#tr-agency',{label:target});
  await p.fill('#tr-reason','ALIH-UJI-PRIVAT: kewenangan unit penerima.');
  await p.click('#transfer-form [type=submit]'); await p.locator('#transfer-form').waitFor({state:'detached'});
  assert.equal((await report(p,id)).status,'dialihkan'); return before;
}
async function pendingTask(p,id) { await queue(p,'[data-ptab=laporan]'); assert.ok((await mainText(p)).includes(id),'Pengalihan tidak ada di ruang tugas penerima'); }
function transferControl(p,verb) { return p.getByRole('button',{name:verb==='terima'?/^terima(?!.*banding)/i:/^kembalikan/i}).first(); }
async function applyTransferDecision(p,verb) {
  await transferControl(p,verb).click(); const dlg=p.locator('dialog[open]');
  const reason=dlg.locator('textarea'); if(await reason.count()) {
    if(verb==='kembali'){ await dlg.locator('button[type=submit]').click(); assert.ok(await dlg.count(),'Alasan kembali seharusnya wajib'); }
    await reason.fill('Penerimaan/pengembalian karena otoritas unit uji.');
  }
  await dlg.locator('button[type=submit]').click(); await dlg.waitFor({state:'hidden'});
}
for(const verb of ['terima','kembali']) test((verb==='terima'?'05':'06')+' pengalihan: '+verb+' dari antrean unit tujuan',async p=>{
  const id='CVR-006'; const before=await transfer(p,id,'[NAMA DINAS A]');
  const pending=await report(p,id); assert.equal(pending.assignedTo,before.assignedTo,'Pengirim tetap penanggung jawab sampai tujuan menerima');
  await role(p,'warga'); await go(p,'laporan/'+id); assert.equal(await transferControl(p,verb).count(),0);
  await role(p,'petugas'); await pendingTask(p,id);
  if(verb==='terima') await p.locator('[data-p-sel="'+id+'"]').click(); else await go(p,'laporan/'+id);
  await applyTransferDecision(p,verb); const after=await report(p,id);
  assert.notEqual(after.status,'dialihkan'); assert.equal(after.assignedTo,verb==='terima'?'[NAMA DINAS A]':before.assignedTo);
  if(verb==='kembali') assert.equal(after.status,before.status);
  await role(p,'guest'); await go(p,'laporan/'+id); assert.doesNotMatch(await mainText(p),/ALIH-UJI-PRIVAT/);
});
async function applyService(p,slug,name){
  await go(p,'layanan/'+slug);
  const official=p.locator('#main-content a[href^="https://"]');
  assert.ok((await official.evaluateAll(nodes=>nodes.map(n=>n.href))).some(h=>new URL(h).hostname.endsWith('.go.id')),'Tidak ada rujukan kanal pemerintah');
  const form=p.locator('#svc-apply-form'); if(!await form.isVisible()) {
    const opener=p.getByRole('button',{name:/simulasi|demo/i}).or(p.locator('summary').filter({hasText:/simulasi|demo/i})).last();
    if(await opener.count()) await opener.click();
  }
  await p.fill('#svc-name',name); await p.fill('#svc-note','Keperluan simulasi untuk pengujian lokal.');
  await form.locator('[type=submit]').click();
  const modal=p.locator('#civora-modal'); assert.doesNotMatch(await modal.innerText(),/nomor lacak resmi akan diterbitkan/i);
  await p.click('#confirm-ok'); await p.locator('#confirm-ok').waitFor({state:'detached'});
  const t=await p.evaluate(s=>state.serviceTickets.find(x=>x.serviceSlug===s),slug);
  assert.ok(t&&t.agencyId&&t.applicantId,'Identitas instansi/pemohon kosong');
  assert.match(t.id,/DEMO/i); return t;
}
test('07 empat layanan: pengajuan → antrean dinas → progres → pemohon yang tepat',async p=>{
  const submitted=[];
  for(const [i,slug] of slugs.entries()) {
    await role(p,i===1?'komunitas':'warga');
    submitted.push(await applyService(p,slug,'Pemohon Simulasi'));
  }
  for (let i=0;i<4;i++) {
    const t=submitted[i]; await role(p,'petugas',operators[i]); await queue(p,'[data-ptab=layanan]');
    const main=await mainText(p); assert.ok(main.includes(t.id));
    for(const sibling of submitted) if(sibling!==t) assert.ok(!main.includes(sibling.id),'Dinas lain melihat tiket');
    const steps=p.locator('[data-svc-step]'); const activeIds=new Set(await steps.evaluateAll(ns=>ns.map(n=>n.getAttribute('data-svc-step'))));
    const side=p.locator('.side-link[data-set-akun-tab=layanan] .side-badge');
    assert.equal(Number(await side.first().textContent()),activeIds.size,'Badge tidak sama dengan jumlah tiket aktif');
    assert.equal(await p.locator('[data-svc-step="'+t.id+'"][data-next=Selesai]').count(),0,'Bisa melewati status Diproses');
    for(const next of ['Diproses','Selesai']) {
      await p.click('[data-svc-step="'+t.id+'"][data-next='+next+']');
      await p.click('#confirm-ok');
      assert.equal(await p.evaluate(id=>state.serviceTickets.find(x=>x.id===id).status,t.id),next);
    }
    await role(p,i===1?'komunitas':'warga'); await go(p,'notifikasi');
    const link=p.locator('#main-content a').filter({hasText:new RegExp(t.id+'.*Selesai|Selesai.*'+t.id,'i')}).first();
    assert.ok(await link.count(),'Notifikasi Selesai tidak sampai ke pemohon'); await link.click();
    await p.locator('[data-service-ticket="'+t.id+'"]').waitFor();
    const contents=await mainText(p); assert.ok(contents.includes(t.id));
    for(const other of submitted) if(other.applicantId!==t.applicantId) {
      assert.ok(!contents.includes(other.id),'Riwayat pemohon lain bocor'); await go(p,'tugas/layanan/'+other.id);
      assert.equal(await p.locator('[data-service-ticket]').count(),0,'Tiket orang lain muncul melalui tautan langsung');
    }
  }
});
test('08 laporan milik saya terpisah dari pantauan dan dari profil komunitas',async p=>{
  await role(p,'warga'); await go(p,'laporan/CVR-002'); await p.click('#btn-follow'); await p.click('#follow-confirm');
  await go(p,'tugas'); await p.getByRole('tab',{name:/laporan saya/i}).click();
  const owned=await mainText(p); assert.match(owned,/CVR-003/); assert.doesNotMatch(owned,/CVR-002/);
  await p.getByRole('tab',{name:/saya pantau/i}).click(); assert.match(await mainText(p),/CVR-002/);
  await role(p,'komunitas'); await go(p,'laporan/CVR-002'); const follow=p.locator('#btn-follow');
  if(await follow.count()) assert.doesNotMatch(await follow.innerText(),/berhenti|dipantau|memantau/i);
});
async function flag(p,sel,memo){
  await p.locator(sel).first().click(); await p.locator('input[name=flag-reason]').first().check();
  await p.fill('#flag-detail',memo); await p.check('#flag-pledge'); await p.click('#flag-submit'); await p.locator('#flag-submit').waitFor({state:'detached'});
}
test('09 moderasi topik dan komentar: antrean bersama, keputusan terpisah, tampilan publik',async p=>{
  await role(p,'warga'); await go(p,'musyawarah/MSW-01'); await flag(p,'#btn-flag-detail','TOPIK-UJI-MODERASI');
  await go(p,'musyawarah/MSW-01');
  const text=await p.evaluate(()=>state.discussions.find(t=>t.id==='MSW-01').comments.find(c=>c.id==='c-1').text);
  await flag(p,'[data-flag-comment="c-1"]','KOMENTAR-UJI-MODERASI');
  await role(p,'admin'); await queue(p,'[data-atab=musyawarah]');
  const admin=p.locator('#admin-tab-body'); assert.match(await admin.innerText(),/TOPIK-UJI-MODERASI/); assert.match(await admin.innerText(),/KOMENTAR-UJI-MODERASI/);
  const comment=admin.locator('.ledger-row').filter({hasText:'KOMENTAR-UJI-MODERASI'});
  await comment.getByRole('button',{name:/sembunyikan/i}).click(); await p.fill('#confirm-reason','Konten simulasi disembunyikan moderator.'); await p.click('#confirm-ok');
  const topic=admin.locator('.ledger-row').filter({hasText:'TOPIK-UJI-MODERASI'});
  await topic.getByRole('button',{name:/pertahankan/i}).click(); await p.click('#confirm-ok');
  assert.equal(await admin.locator('.ledger-row').filter({hasText:'UJI-MODERASI'}).count(),0);
  await role(p,'guest'); await go(p,'musyawarah/MSW-01'); const visible=await mainText(p);
  assert.ok(!visible.includes(text)); assert.doesNotMatch(visible,/UJI-MODERASI/); assert.match(visible,/Mulawarman/i);
});
test('10 navigasi: Dashboard ringkas, Akun profil, Komunitas memuat kampanye/relawan',async p=>{
  for(const name of ['warga','petugas','komunitas','admin']){
    await role(p,name); await go(p,'dashboard');
    assert.equal(await p.locator('#main-content [data-svc-step],#main-content [data-app-ok],#main-content [data-k-verify],#main-content [data-transfer-accept]').count(),0);
    assert.ok(await p.locator('#main-content a[href^="#tugas"]').count(),'Dashboard tidak punya jalan ke Ruang Tugas: '+name);
    await go(p,'akun'); assert.match(await mainText(p),/profil|akun/i);
    assert.equal(await p.locator('#main-content [role=tabpanel] [data-svc-step],#main-content [data-app-ok],#main-content [data-k-verify],#main-content [data-transfer-accept]').count(),0);
    assert.doesNotMatch(await mainText(p),/\[SLA|\[BATAS WAKTU\]/i);
  }
  await role(p,'warga'); await go(p,'komunitas'); assert.match(await mainText(p),/kampanye|aksi (lingkungan|warga)|relawan/i);
  await go(p,'aksi'); await p.waitForURL(url=>url.hash.startsWith('#komunitas'));
  const campaign=p.locator('[data-join-cmp]'); assert.ok(await campaign.count(),'Tautan lama tidak membuka kampanye yang dapat diikuti');
  const entry=p.locator('[data-join-cmp="CMP-01"]');
  assert.match(await entry.innerText(),/daftar relawan/i); await entry.click(); await p.click('#confirm-ok');
  await go(p,'komunitas/kampanye'); assert.match(await entry.innerText(),/terdaftar/i); await entry.click(); await p.click('#confirm-ok');
  await go(p,'komunitas/kampanye'); assert.match(await entry.innerText(),/daftar relawan/i);
  await go(p,'transparansi'); assert.doesNotMatch(await mainText(p),/\b(35|45|65)%|\[PAGU/i);
  await go(p,'laporan/CVR-002'); assert.doesNotMatch(await mainText(p),/\[SLA|\[BATAS WAKTU\]/i);
});
test('11 transfer tertunda dari simpanan sebelum pembaruan pulih ke tujuan yang benar',async p=>{
  await role(p,'petugas');
  await p.evaluate(()=>{const key='civora_mockup_state_v9';const legacy=JSON.parse(localStorage.getItem(key));const r=legacy.reports.find(x=>x.id==='CVR-006');
    if(!r) throw Error('Legacy fixture missing');
    r.status='dialihkan'; r.assignedTo='[NAMA DINAS A]';r.assignedDinas=r.assignedTo;r.assignedType='dinas';delete r.pendingTransfer;
    r.transferHistory=[{from:'Komunitas Lapangan',to:r.assignedTo,at:'2026-12-01T10:00:00Z',reason:'Contoh tersimpan'}];
    r.timeline.push({event:'transferred',actorId:'admin-1',fromStatus:'Diverifikasi',toStatus:'Dialihkan',status:'dialihkan',note:'Uji migrasi'});localStorage.setItem(key,JSON.stringify(legacy));
  });
  await pendingTask(p,'CVR-006'); await go(p,'laporan/CVR-006');
  assert.ok(await transferControl(p,'terima').count()); assert.equal((await report(p,'CVR-006')).assignedTo,'Komunitas Lapangan');
});
test('12 pengalihan antardinas A ke B: operator C tidak menerima; operator B menindaklanjuti',async p=>{
  const id='CVR-003'; await transfer(p,id,'[NAMA DINAS B]','petugas','petugas-1');
  await role(p,'petugas','petugas-3'); await queue(p,'[data-ptab=laporan]');
  assert.equal(await p.locator('[data-p-sel="'+id+'"]').count(),0);
  await go(p,'laporan/'+id); assert.equal(await p.locator('[data-transfer-accept="'+id+'"]').count(),0);
  await role(p,'petugas','petugas-2'); await go(p,'notifikasi');
  const link=p.locator('#main-content a[href="#laporan/'+id+'"]').filter({hasText:/pengalihan|dialihkan/i}).first();
  assert.equal(await link.count(),1,'Notifikasi permintaan tidak sampai ke operator B'); await link.click();
  await applyTransferDecision(p,'terima'); const r=await report(p,id);
  assert.equal(r.status,'ditindaklanjuti'); assert.equal(r.assignedTo,'[NAMA DINAS B]');
});
test('13 buat laporan baru, verifikasi Komunitas, tutup Petugas dengan unggahan asli', async p=>{
  await role(p,'warga'); await go(p,'lapor');
  await p.fill('#rep-title','Perbaikan jalur pejalan kaki untuk simulasi'); await p.click('#wiz-next');
  await p.fill('#rep-address','Titik simulasi Tembalang'); await p.click('#wiz-next');
  await p.fill('#rep-desc','Skenario kondisi jalan fiktif untuk pengujian koordinasi dinas.');
  await p.click('#wiz-next'); await p.check('#rep-consent'); await p.locator('#main-content button[type=submit]').click();
  await p.click('#confirm-ok'); await p.waitForURL(u=>/^#laporan\/CVR-/.test(u.hash));
  const id=new URL(p.url()).hash.split('/')[1]; assert.equal((await report(p,id)).status,'diterima');
  await role(p,'komunitas'); await queue(p,'[data-ktab=verifikasi]'); await p.click('[data-k-verify="'+id+'"]');
  await p.selectOption('#verify-agency',{label:'[NAMA DINAS A]'}); await p.fill('#verify-note','Hasil verifikasi internal simulasi.');
  await p.click('#verify-form [type=submit]'); assert.equal((await report(p,id)).status,'diverifikasi');
  await role(p,'petugas','petugas-1'); await pendingTask(p,id); await go(p,'laporan/'+id);
  await p.click('[data-act=followup]'); await p.click('#confirm-ok'); assert.equal((await report(p,id)).status,'ditindaklanjuti');
  await p.click('[data-act=close]'); await p.locator('#close-photo').setInputFiles({name:'selesai-uji.png',mimeType:'image/png',buffer:png});
  await p.waitForFunction(()=>!document.querySelector('#close-photo-status').textContent.includes('Belum'));
  await p.fill('#close-note','Bukti penutupan simulasi melalui foto unggahan.'); await p.click('#close-form [type=submit]');
  await p.locator('#close-form').waitFor({state:'detached'}); const done=await report(p,id); assert.equal(done.status,'tuntas');
  assert.equal(done.verifierId,'komunitas-1'); assert.equal(done.closerId,'petugas-1'); assert.match(done.afterPhoto,/^data:image/);
  await role(p,'warga'); await go(p,'notifikasi'); await p.locator('#main-content a[href="#laporan/'+id+'"]').filter({hasText:/tuntas/i}).first().click();
  await p.waitForURL(u=>u.hash==='#laporan/'+id);
  const afterImage=p.locator('#main-content img[src^="data:image/"]').first();
  await afterImage.waitFor({state:'visible'});
  assert.equal(await afterImage.getAttribute('src'),done.afterPhoto,'Foto yang terbuka harus persis foto yang disimpan petugas');
});
test('14 contoh publik dan isian demo dapat diedit tanpa menimpa draf',async p=>{
  p.setDefaultTimeout(15000);
  await go(p,'masuk');
  assert.ok(await p.inputValue('#auth-phone'));
  assert.equal(await p.isChecked('#auth-consent'),false);
  await p.check('#auth-consent');
  await p.click('#auth-phone-form button[type=submit]');
  const boxes=p.locator('[data-otp]');
  await boxes.first().waitFor();
  assert.equal(await boxes.evaluateAll(els=>els.map(e=>e.value).join('')),'123456');
  await boxes.first().evaluate(el=>{
    const data=new DataTransfer();
    data.setData('text/plain','123');
    el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  assert.equal(await boxes.last().inputValue(),'');
  await go(p,'musyawarah/MSW-04');
  assert.match(await mainText(p),/Penataan tempat duduk/);
  assert.deepEqual(await p.evaluate(()=>[state.reports.length,state.discussions.length,state.campaigns.length,state.serviceTickets.length]),[11,6,5,4]);
  await role(p,'warga');
  await go(p,'lapor');
  assert.ok(await p.inputValue('#rep-title'));
  await p.fill('#rep-title','Judul milik pengguna');
  await p.click('#wiz-next');
  assert.ok(await p.inputValue('#rep-address'));
  await p.click('#wiz-next');
  assert.ok(await p.inputValue('#rep-desc'));
  await p.click('#wiz-next');
  assert.equal(await p.isChecked('#rep-consent'),false);
  await go(p,'lapor');
  assert.equal(await p.inputValue('#rep-title'),'Judul milik pengguna');
  await go(p,'layanan/sidnok-adminduk');
  assert.ok(await p.inputValue('#svc-name'));
  assert.ok(await p.inputValue('#svc-note'));
  await go(p,'musyawarah/MSW-04');
  assert.ok(await p.inputValue('#comment-text'));
  await go(p,'musyawarah');
  await p.click('#btn-new-topic');
  assert.ok(await p.inputValue('#top-title'));
  assert.ok(await p.inputValue('#top-body'));
  assert.equal(await p.inputValue('#top-hp'),'');
});
async function run(){
  const results=[]; const wanted=tests.filter(t=>new RegExp(values.filter,'i').test(t.title));
  assert.ok(wanted.length,'Filter tidak cocok dengan skenario'); const server=await serve(values.candidate);
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
    const sizes=values.mobile?['mobile']:values.desktop?['desktop']:['desktop','mobile'];
    for(const size of sizes){
      const each=async t=>{
        const p=await browser.newPage({viewport:size==='desktop'?{width:1440,height:900}:{width:390,height:844},locale:'id-ID',reducedMotion:'reduce',serviceWorkers:'block'});
        const errors=[];p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(3000);
        await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.origin===new URL(base).origin)return r.continue();
          if(u.hostname.endsWith('tile.openstreetmap.org')||u.hostname==='server.arcgisonline.com')return r.fulfill({contentType:'image/png',body:png});
          return r.abort();});
        let error;try{await t.fn(p);assert.deepEqual(errors,[]);}catch(e){error=String(e.message)+(errors.length?' | '+errors.join('; '):'');}
        await p.close();return {size,case:t.title,ok:!error,...(error?{error}:{})};
      };
      for(const t of wanted){ const result=await each(t);results.push(result);console.log(result.size,result.ok?'PASS':'FAIL',result.case,result.error||''); }
    }
  } finally {if(browser)await browser.close();server.close();}
  if(values.out)fs.writeFileSync(values.out,JSON.stringify({passed:results.filter(r=>r.ok).length,total:results.length,results},null,2)+'\n');
  console.log('Passed',results.filter(r=>r.ok).length,'/',results.length); if(results.some(r=>!r.ok))process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1;});
