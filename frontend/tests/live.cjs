'use strict';
// Only for an empty disposable local PostgreSQL database, never a published host.
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

const dsn = new URL(process.env.TEST_DATABASE_URL);
assert.equal(process.env.CIVORA_QA_DISPOSABLE,'1','Only use a fresh disposable database.');
assert.equal(dsn.hostname,'127.0.0.1'); assert.equal(dsn.pathname,'/civora_qa');
assert.ok(['postgres:','postgresql:'].includes(dsn.protocol));
for(const key of dsn.searchParams.keys()) assert.equal(key,'sslmode');
const out = path.resolve(process.env.CIVORA_QA_DIR);
const origin = 'http://127.0.0.1:8080';
const work = fs.mkdtempSync(path.join(os.tmpdir(),'civora-live-'));
const dbFile = path.join(work,'database_url');
fs.writeFileSync(dbFile,dsn.href,{mode:0o600});
const env = { ...process.env, CIVORA_STATIC_DIR:path.resolve(process.env.CIVORA_QA_WEB),
   CIVORA_ORIGIN:origin, CIVORA_REGISTRATION:'open', CIVORA_LISTEN:'127.0.0.1:8080', DATABASE_URL_FILE:dbFile,
   PGUSER:decodeURIComponent(dsn.username),PGPASSWORD:decodeURIComponent(dsn.password),
   PGDATABASE:'civora_qa', PGHOST:dsn.hostname, PGPORT:dsn.port||'5432' };
delete env.TEST_DATABASE_URL; delete env.DATABASE_URL;
const bin = n => path.join(process.env.CIVORA_QA_BIN,n);
const run = (name,args,input) => execFileSync(name,args,{env,input,encoding:'utf8',stdio:['pipe','pipe','inherit']}).trim();
const sql = query => run('psql',['-XAt','-v','ON_ERROR_STOP=1','-c',query]);
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.mkdirSync(out,{recursive:true});
const test = {startedAt:new Date().toISOString(),environment:'Go + PostgreSQL, native loopback, isolated Chromium browser contexts. No mock API. Synthetic records.',checks:[],screenshots:[],writes:[],errors:[],files:{}};
const save = () => fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(test,null,2)+'\n');
function pass(name,detail){test.checks.push({name,detail,ok:true}); console.log('PASS',name,detail); save();}
let server,browser,serial=0;
async function start(){
  server=spawn(bin('civora'),[],{env,stdio:['ignore','ignore','inherit']});
  for(let i=0;i<150;i++){
    if(server.exitCode!==null) throw new Error('CIVORA stopped during startup');
    try{if((await fetch(origin+'/readyz')).status===200)break;}catch{}
    await delay(100);
  }
  run(bin('healthcheck'),[]);
  assert.equal((await fetch(origin+'/healthz')).status,200);
  assert.equal((await fetch(origin+'/civora-live.json').then(r=>r.json())).mode,'live');
}
async function stop(){
  if(!server || server.exitCode!==null || server.signalCode!==null)return;
  const exit=once(server,'exit');server.kill('SIGTERM');
  const [code]=await exit;assert.equal(code,0);
}
const viewport = {desktop:{width:1440,height:1000},mobile:{width:390,height:844}};
const tile = PNG.sync.write(new PNG({width:256,height:256,fill:true}));
async function page(size='desktop'){
  const ctx=await browser.newContext({viewport:viewport[size],locale:'id-ID',timezoneId:'Asia/Jakarta',reducedMotion:'reduce',serviceWorkers:'block',hasTouch:size==='mobile',isMobile:size==='mobile'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(10000);p.setDefaultNavigationTimeout(13000);
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin)return r.continue();
    if(u.hostname==='tile.openstreetmap.org'||u.hostname==='server.arcgisonline.com')return r.fulfill({body:tile,contentType:'image/png'});
    return r.abort();
  });
  p.on('pageerror',error=>test.errors.push(String(error.message).slice(0,250)));
  p.on('response',r=>{
    const url=new URL(r.url()),m=r.request().method();
    if(url.origin===origin&&url.pathname.startsWith('/api/')&&!['GET','HEAD'].includes(m)){
      test.writes.push({method:m,path:url.pathname,status:r.status()});
    }
  });
  return p;
}
const done=p=>p.context().close();
async function go(p,route,selector='main'){
  await p.goto(origin+'/?qa='+ ++serial +'#'+route,{waitUntil:'domcontentloaded'});
  await p.locator(selector).first().waitFor({state:'visible'});
}
async function read(p,route){
  const response=await p.request.get(origin+'/api/v1/'+route);
  assert.ok(response.ok(),route+': '+response.status());return response.json();
}
async function mutation(p,suffix,click){
  const [response]=await Promise.all([
     p.waitForResponse(r=>new URL(r.url()).pathname.endsWith(suffix)&&['POST','PATCH'].includes(r.request().method())),click()
  ]);
  if(!response.ok()) throw new Error(suffix+': '+response.status()+' '+(await response.text()).slice(0,200));
  return response.json();
}
async function capture(p,file,label,english,verified,focus){
  if(focus)await p.locator(focus).first().scrollIntoViewIfNeeded();else await p.evaluate(()=>window.scrollTo(0,0));
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  const viewport=p.viewportSize(),filename=file+'.png',filepath=path.join(out,filename);
  const overflow=await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-window.innerWidth));
  await p.screenshot({path:filepath,animations:'disabled',caret:'hide'});
  const shot={filename,label,english,verified,viewport,route:new URL(p.url()).hash,overflow,sha256:sha(filepath)};
  test.screenshots.push(shot);save();
  assert.ok(overflow<5,'Horizontal overflow '+overflow+'px on '+shot.route);
}
const accounts={
  reg:['warga','Warga Tembalang'], watch:['warga','Pemantau Uji'],admin:['admin','Admin Portal'],
  community:['komunitas','Tim Verifikasi Tembalang'], dpu:['petugas','Petugas DPU'], dishub:['petugas','Petugas Dishub'],
  dlh:['petugas','Petugas DLH'], disdukcapil:['petugas','Petugas Disdukcapil'], dinkes:['petugas','Petugas Dinkes'],
  bapenda:['petugas','Petugas Bapenda'],dpmptsp:['petugas','Petugas DPMPTSP'],
};
const users=Object.fromEntries(Object.entries(accounts).map(([name, [role,displayName]])=>[name,{role,displayName,username:'qa.'+name,password:crypto.randomBytes(20).toString('hex')}]));
async function login(name,size='desktop',register=false){
  const p=await page(size),u=users[name];
  await go(p,register?'daftar':'masuk','#auth-form');
  await p.fill('#auth-form [name=username]',u.username);await p.fill('#auth-form [name=password]',u.password);
  if(register){
    await p.fill('#auth-form [name=displayName]',u.displayName);
    await p.selectOption('#auth-form [name=district]','Kec. Tembalang');
  }
  const result=await mutation(p,register?'/auth/register':'/auth/login',()=>p.click('#auth-form [type=submit]'));
  assert.equal(result.user.role,u.role);
  await p.waitForURL(url=>url.hash==='#dashboard');
  await p.locator('#main-content h1').first().waitFor();
  return p;
}
// Distinct generated color targets, not field photographs. The browser uploads an
// actual PNG and the server must return its normalized JPEG from PostgreSQL.
function sample(n){
  const png=new PNG({width:360,height:145});
  for(let y=0;y<png.height;y++)for(let x=0;x<png.width;x++){
    const offset=4*(y*png.width+x);
    const colors=[ [18,53,91], n%2 ? [15,135,117]:[223,119,44], [235,242,246] ];
    const ci = y<12||y>132?0: (Math.floor((x+y*.55)/50)+n)%3;
    Buffer.from([...colors[ci],255]).copy(png.data,offset);
  }
  return {name:'pola-uji-'+n+'.png',mimeType:'image/png',buffer:PNG.sync.write(png)};
}
async function createReport(p,title,record=false){
  await go(p,'lapor','#report-create');
  const root='#report-create ';
  await p.locator(root+'[data-category="jalan"]').click();
  await p.fill(root+'[name=title]',title);
  await p.selectOption('#rep-urgency','normal');
  if(record)await capture(p,'00a-kategori','Langkah 1 · Kategori','Report wizard: category','Warga memilih kategori dan mengisi judul serta urgensi.');
  await p.click('#wiz-next');
  await p.selectOption(root+'[name=district]','Kec. Tembalang');
  await p.selectOption(root+'[name=kelurahan]','Tembalang');
  await p.fill(root+'[name=address]','Lokasi contoh A, hanya untuk pengujian');
  if(record)await capture(p,'00b-lokasi','Langkah 2 · Lokasi','Report wizard: location','Kecamatan, kelurahan, dan patokan terisi sesuai data uji.');
  await p.click('#wiz-next');
  await p.fill(root+'[name=description]','Data uji: jalur pejalan kaki memerlukan pemeriksaan. Bukan pengaduan nyata.');
  if(record)await capture(p,'00c-keterangan','Langkah 3 · Keterangan','Report wizard: description','Uraian dimasukkan sebelum tinjauan akhir.');
  await p.click('#wiz-next');
  if(record){
    await p.click('#wiz-prev');
    assert.match(await p.inputValue(root+'[name=description]'),/jalur pejalan kaki/);
    await p.click('#wiz-next');
  }
  await p.check('#rep-consent');
  if(record)await capture(p,'00d-tinjauan','Langkah 4 · Tinjauan','Report wizard: review','Isi tetap tersimpan setelah kembali ke langkah sebelumnya; warga memberikan persetujuan.');
  await p.click(root+'[type=submit]');
  const {report}=await mutation(p,'/reports',()=>p.click('#confirm-ok'));
  assert.equal(report.status,'diterima');
  assert.equal(report.title,title);assert.equal(report.category,'jalan');
  assert.equal(report.district,'Kec. Tembalang');assert.equal(report.kelurahan,'Tembalang');
  assert.match(report.description,/jalur pejalan kaki/);
  await detailVisible(p,report.id);return report.id;
}
const detailVisible=(p,id)=>p.locator('[data-report-detail="'+id+'"]').waitFor();
const detail=(p,id)=>go(p,'laporan/'+id,'[data-report-detail="'+id+'"]');
async function task(p,id){
  const sel='a[data-report-id="'+id+'"]';await go(p,'tugas/laporan',sel);
  await p.locator(sel).click();await detailVisible(p,id);
}
async function action(p,verb,expected,agency,photo,note){
  const control='[data-report-action="'+verb+'"]';
  const direct=['follow','unfollow','start'].includes(verb);
  if(!direct){
    await p.click(control);
    if(agency)await p.selectOption('#report-action [name=agencyId]',agency);
    await p.fill('#report-action [name=reason]',note||'Pemeriksaan internal data uji: '+verb+'.');
    if(photo)await p.setInputFiles('#report-action [name=photo]',sample(photo));
  }
  const {report}=await mutation(p,'/actions',()=>p.click(direct?control:'#report-action [type=submit]'));
  assert.equal(report.status,expected,verb);
  await p.locator('[data-report-status="'+expected+'"]').first().waitFor();
  if(!direct)await p.locator('#report-action').waitFor({state:'detached'});
  return report;
}

async function reports(w){
  const id=await createReport(w,'Trotoar dekat halte perlu pemeriksaan (uji)',true);
  pass('Formulir laporan','Empat langkah, kembali tanpa kehilangan data, persetujuan, konfirmasi, lalu Diterima dengan judul dan wilayah yang benar.');
  await go(w,'laporan/saya','[data-report-id="'+id+'"]');
  await capture(w,'01-laporan-saya','Laporan masuk ke akun pembuat','Resident filing','Laporan yang dikirim lewat formulir tampil pada Laporan Saya dengan status Diterima.');
  const watch=await login('watch','mobile');
  await detail(watch,id);await action(watch,'follow','diterima');
  await go(watch,'laporan/pantau','[data-report-id="'+id+'"]');
  assert.equal((await read(watch,'reports?scope=mine')).total,0);
  assert.equal((await read(w,'reports?scope=followed')).total,0);
  await done(watch);
  pass('Kepemilikan dan pantauan','Laporan Saya dan Saya Pantau terpisah pada dua akun.');
  let p=await login('community');
  await go(p,'tugas','[data-task-action=verify]');
  assert.match(await p.innerText('#ws-tab-verifikasi'),/\(1\)/);
  await p.click('[data-task-action=verify]');await detailVisible(p,id);
  await p.locator('#report-action [name=agencyId]').waitFor();
  await p.keyboard.press('Escape');await p.locator('#report-action').waitFor({state:'detached'});
  await task(p,id);
  await capture(p,'02-verifikasi','Verifikasi di wilayah Tembalang','District verification','Akun Komunitas menemukan laporan di Ruang Tugas dan dapat memilih Verifikasi.');
  const verified=await action(p,'verify','diverifikasi','dpu');assert.equal(verified.agencyId,'dpu');await done(p);
  p=await login('dpu');await task(p,id);
  const sent=await action(p,'transfer','dialihkan','dishub');
  assert.equal(sent.agencyId,'dpu');assert.equal(sent.transferTo,'dishub');
  await done(p);
  p=await login('dlh');assert.equal((await read(p,'reports?scope=tasks')).total,0);await done(p);
  p=await login('dishub');
  await go(p,'tugas?tab=alih','[data-task-action=accept]');
  assert.match(await p.innerText('#ws-tab-alih'),/\(1\)/);
  await capture(p,'02b-antrean','Antrean pengalihan masuk','Incoming queue','Antrean Dishub menampilkan laporan dan kedua tombol keputusan sebelum penanggung jawab berubah.');
  await task(p,id);await p.locator('[data-report-action=accept]').waitFor();
  await capture(p,'03-pengalihan','Dinas tujuan menerima tugas','Target-unit handoff','Antrean Dishub memuat laporan Dialihkan; DPU tetap bertanggung jawab dan DLH tidak menerima tugas.');
  const returned=await action(p,'return','diverifikasi');assert.equal(returned.agencyId,'dpu');await done(p);
  p=await login('dpu');await task(p,id);await action(p,'transfer','dialihkan','dishub');await done(p);
  p=await login('dishub');await task(p,id);
  const accepted=await action(p,'accept','ditindaklanjuti');assert.equal(accepted.agencyId,'dishub');
  pass('Pengalihan antardinas','DPU ke Dishub, dikembalikan dengan alasan, dialihkan lagi lalu diterima. Unit ketiga tidak menerima tugas.');
  const closed=await action(p,'close','tuntas',null,1);
  assert.ok(closed.afterPhoto);await done(p);
  await go(w,'notifikasi','a.live-notification[href="#laporan/'+id+'"]');
  await w.locator('a.live-notification[href="#laporan/'+id+'"]').filter({hasText:/Tuntas/}).first().click();
  await detailVisible(w,id);
  await w.locator('img[src="'+closed.afterPhoto+'"]').evaluate(img=>img.decode());
  await capture(w,'04-bukti','Bukti penutupan diterima pelapor','Closure evidence','Tautan notifikasi membuka laporan Tuntas. Gambar uji PNG tersimpan dan tampil sebagai JPEG.','img[src="'+closed.afterPhoto+'"]');
  const disputed=await action(w,'dispute','diverifikasi',null,2,'Permukaan belum rata menurut bukti uji kedua.');
  assert.ok(!disputed.afterPhoto);assert.equal(disputed.history[0].afterPhoto,closed.afterPhoto);
  await w.reload({waitUntil:'domcontentloaded'});await detailVisible(w,id);
  await w.locator('.rp-archive summary').first().click();
  await w.locator('img[src="'+disputed.history[0].disputePhoto+'"]').evaluate(img=>img.decode());
  await capture(w,'05-sanggahan','Arsip dan sanggahan terpisah','Appeal evidence archive','Setelah halaman dimuat ulang bukti lama masuk riwayat; pelapor dapat melihat foto sanggahan.','.rp-archive');
  const guest=await page('mobile');await go(guest,'masuk','#auth-form');
  await guest.getByRole('link',{name:/Lihat peta tanpa masuk/}).click();
  await guest.locator('.rp-map-frame').waitFor(); await guest.locator('.rp-marker').first().waitFor();
  const map=await guest.locator('.rp-map-frame').boundingBox();
  assert.ok(map&&map.y+150<viewport.mobile.height&&map.height>=150,'Public map below first viewport');
  await capture(guest,'05b-peta','Peta tanpa masuk','Mobile guest map','Peta dan penanda pusat kecamatan muncul di layar pertama. Ubin eksternal diganti gambar transparan.');
  await guest.click('#sheet-toggle');
  await guest.locator('#sheet-toggle[aria-expanded=true]').waitFor();
  await guest.locator('[data-report-id="'+id+'"]').click();await detailVisible(guest,id);
  const pub=(await read(guest,'reports/'+id)).report;
  assert.ok(!pub.address&&!pub.description&&!pub.history[0].disputePhoto&&!pub.history[0].disputeReason);
  assert.ok(pub.timeline.every(e=>!e.reason));assert.ok(!pub.title.includes('halte'));
  assert.doesNotMatch(await guest.locator('#main-content').innerText(),/Pemeriksaan internal data uji|Permukaan belum rata|Lokasi contoh A/);
  assert.equal((await read(guest,'reports?scope=all')).items.find(r=>r.id===id).afterPhoto,undefined);
  await capture(guest,'06-tamu','Detail publik di layar HP','Public mobile view','Tamu dapat membuka peta dan detail; judul asli, alamat, catatan, dan foto sanggahan tidak ada di respons publik.');
  await go(guest,'dashboard','#auth-form');await done(guest);
  pass('Privasi dan bukti','Lampiran JPEG tampil untuk pelapor setelah muat ulang. Respons publik menyisihkan rincian terbatas. Peta terbuka; Dashboard meminta login. Ubin peta eksternal tidak diuji.');
  p=await login('dishub');await task(p,id);await action(p,'start','ditindaklanjuti');await action(p,'close','tuntas',null,3);await done(p);
  await detail(w,id);const twice=await action(w,'dispute','diverifikasi',null,4);
  assert.equal(twice.escalation,'reopen_repeat');assert.equal(twice.history.length,2);
  p=await login('admin');await task(p,id);await p.locator('[data-report-action=resolve]').waitFor();
  await capture(p,'07-eskalasi','Sanggahan berulang ke Admin','Repeated objection','Dua sanggahan menyimpan dua putaran bukti dan memunculkan tugas peninjauan Admin.');
  const resolved=await action(p,'resolve','diverifikasi');assert.ok(!resolved.escalation);
  const feed=(await read(w,'notifications')).items;assert.ok(feed.some(n=>n.link==='#laporan/'+id&&/eskalasi/i.test(n.message)));
  await done(p);pass('Sanggahan berulang','Admin menyelesaikan eskalasi; pelapor mendapat notifikasi terkait laporan.');
  const appeal=await createReport(w,'Pemeriksaan usulan jalur pejalan kaki (uji)');
  p=await login('admin');await task(p,appeal);await action(p,'reject','ditolak');await done(p);
  await detail(w,appeal);await action(w,'appeal','ditolak',null,null,'Titik uji berbeda dari pelaporan awal.');
  p=await login('admin');await task(p,appeal);await action(p,'accept_appeal','diterima');
  await capture(p,'08-banding','Banding diterima','Appeal accepted','Keputusan Admin mengembalikan status ke Diterima untuk verifikasi ulang, bukan Diverifikasi.');
  await done(p);pass('Banding warga','Tolak → ajukan banding → setujui → Diterima.');
  const watcher=await login('watch','mobile');
  const tracked=(await read(watcher,'notifications')).items.filter(n=>n.link==='#laporan/'+id);
  assert.ok(tracked.some(n=>n.title.includes('Tuntas')));assert.ok(tracked.every(n=>!n.message.includes('internal')));
  await done(watcher);pass('Pembaruan pemantau','Notifikasi Tuntas diterima pengikut tanpa catatan internal.');
  return id;
}

async function services(w){
  const cases=[['sidnok-adminduk','disdukcapil'],['epuskesmas-pustaka','dinkes'],['bapenda-lakone-pbb','bapenda'],['dpmptsp-perizinan','dpmptsp']];
  const ids=[];
  for(const [slug,unit] of cases){
    await go(w,'layanan/'+slug,'#svc-apply-form');
    assert.match(await w.locator('#main-content').innerText(),/bukan nomor resmi/i);
    await w.fill('#svc-note','Di mana saya bisa membaca persyaratan dan panduan layanan ini?');
    const {ticket}=await mutation(w,'/service-tickets',()=>w.click('#svc-apply-form [type=submit]'));
    assert.equal(ticket.agencyId,unit);assert.equal(ticket.status,'Diterima');
    await w.locator('[data-service-ticket="'+ticket.id+'"]').waitFor();
    ids.push(ticket.id);
  }
  const other=await login('watch','mobile');assert.equal((await read(other,'service-tickets')).items.length,0);await done(other);
  for(const [i,[,unit]] of cases.entries()){
    const p=await login(unit,i===1?'mobile':'desktop');
    await go(p,'tugas','[data-service-ticket="'+ids[i]+'"]');
    assert.equal(await p.locator('#ws-active-panel [data-service-ticket]').count(),1);
    assert.match(await p.innerText('#ws-tab-layanan'),/\(1\)/);
    await go(p,'tugas/layanan','[data-service-ticket="'+ids[i]+'"]');
    assert.equal(await p.locator('[data-service-ticket]').count(),1);
    assert.equal(await p.locator('#svc-count').innerText(),'1 aktif');
    await p.locator('[data-service-ticket] a').first().click();
    await mutation(p,'/status',()=>p.locator('[data-next=Diproses]').click());
    await p.locator('[data-next=Selesai]').waitFor();
    if(!i) await capture(p,'09-layanan','Petugas memproses tiket','Service operator workflow','Antrean petugas memuat satu tiket sesuai unit. Status beralih dari Diterima ke Diproses.');
    await p.fill('#svc-response','Panduan tersedia melalui tautan resmi yang tercantum pada layanan.');
    const {ticket}=await mutation(p,'/status',()=>p.click('[data-next=Selesai]'));
    assert.equal(ticket.status,'Selesai');
    await go(p,'tugas/layanan','#svc-count');
    assert.equal(await p.locator('#svc-count').innerText(),'0 aktif');
    await go(p,'tugas','#ws-tab-layanan');
    await p.locator('#ws-tab-layanan').filter({hasText:/\(0\)/}).waitFor();
    await done(p);
    pass('Tiket '+unit,'Diterima → Diproses → Selesai, badge aktif dan isi antrean 1 → 0.');
  }
  const mobile=await login('reg','mobile');
  await go(mobile,'notifikasi','a.live-notification');
  const items=(await read(mobile,'notifications')).items;
  for(const id of ids)assert.ok(items.some(n=>n.link==='#tugas/layanan/'+id&&/selesai/i.test(n.message+' '+n.title)));
  await capture(mobile,'10-notifikasi','Notifikasi di akun pemohon','Applicant inbox','Keempat tiket menghasilkan notifikasi Selesai dengan tautan langsung ke tiket masing-masing.');
  await mobile.locator('a.live-notification[href="#tugas/layanan/'+ids[3]+'"]').filter({hasText:/selesai/i}).first().click();
  await mobile.locator('[data-service-ticket="'+ids[3]+'"]').waitFor();
  const body=await mobile.locator('article[data-service-ticket]').innerText();
  assert.match(body,/Selesai/);assert.match(body,/bukan nomor resmi/i);
  await capture(mobile,'11-tiket','Tiket bantuan di HP','Mobile ticket history','Tautan notifikasi membuka tiket DPMPTSP milik pemohon, bukan nomor permohonan instansi.');
  await done(mobile);
  pass('Pemisahan tiket dan notifikasi','Empat lembaga memiliki antrean terpisah, akun lain tidak menerima tiket dan pemohon dapat membuka hasil di layar HP.');
}

async function community(w,reportId){
  let p=await login('admin');await go(p,'komunitas/kelola','#program-form');
  await p.selectOption('#program-form [name=kind]','campaign');
  await p.fill('#program-form [name=title]','Kerja bakti Tembalang (kegiatan uji)');
  await p.selectOption('#program-form [name=district]','Tembalang');
  await p.fill('#program-form [name=description]','Contoh program pembersihan jalur pejalan kaki. Tidak ada kegiatan nyata.');
  await p.fill('#program-form [name=quota]','10');
  const {program}=await mutation(p,'/programs',()=>p.click('#program-form [type=submit]'));
  await p.locator('[data-program="'+program.id+'"]').waitFor();await done(p);
  await go(w,'komunitas/kampanye','[data-program-action=join]');
  await mutation(w,'/join',()=>w.click('[data-program-action=join]'));
  await w.locator('[data-program-action=leave]').waitFor();await w.reload();
  await w.locator('[data-program-action=leave]').waitFor();
  await capture(w,'12-relawan','Keikutsertaan relawan','Volunteer enrolment','Program terbit dari akun Admin. Pendaftaran warga masih aktif setelah muat ulang.');
  await mutation(w,'/leave',()=>w.click('[data-program-action=leave]'));
  await w.locator('[data-program-action=join]').waitFor();
  pass('Kampanye dan relawan','Admin membuat kampanye; pendaftaran warga bertahan setelah muat ulang dan bisa dibatalkan.');
  await go(w,'musyawarah/buat?report='+reportId,'#topic-form');
  await w.fill('#topic-form [name=title]','Jalur pejalan kaki yang nyaman di Tembalang');
  await w.selectOption('#topic-form [name=district]','Tembalang');
  await w.fill('#topic-form [name=body]','Topik uji: kapan waktu terbaik untuk pemeriksaan trotoar?');
  const {topic}=await mutation(w,'/topics',()=>w.click('#topic-form [type=submit]'));
  await w.locator('#comment-form').waitFor();
  const pageRoute='musyawarah/'+topic.id;
  p=await login('watch','mobile');await go(p,pageRoute,'#comment-form');
  const text='Komentar contoh untuk pengujian moderasi.';
  await p.fill('#comment-form [name=text]',text);
  await mutation(p,'/comments',()=>p.click('#comment-form [type=submit]'));
  await p.getByText(text,{exact:true}).first().waitFor();
  await p.click('[data-flag-type=topic]');await p.fill('[data-flag-form=topic] [name=reason]','Periksa apakah topik sesuai cakupan.');
  await mutation(p,'/flag',()=>p.click('[data-flag-form=topic] [type=submit]')); await done(p);
  await go(w,pageRoute,'[data-flag-type=comment]');
  await w.click('[data-flag-type=comment]');await w.fill('[data-flag-form=comment] [name=reason]','Komentar contoh ini perlu diperiksa.');
  await mutation(w,'/flag',()=>w.click('[data-flag-form=comment] [type=submit]'));
  p=await login('admin');await go(p,'tugas?tab=musyawarah','[data-moderation-kind=topic]');
  assert.equal(await p.locator('#ws-active-panel [data-moderation-kind]').count(),2);
  assert.match(await p.innerText('#ws-tab-musyawarah'),/\(2\)/);
  await go(p,'tugas/moderasi','[data-moderation-kind=topic]');
  assert.equal(await p.locator('[data-moderation-kind]').count(),2);
  await capture(p,'13-moderasi','Topik dan komentar dalam satu antrean','Unified moderation queue','Admin melihat dua objek terpisah dari satu diskusi, masing-masing dengan keputusan dan alasan sendiri.');
  for(const [kind,decision] of [['topic','keep'],['comment','hide']]){
    const article=p.locator('[data-moderation-kind='+kind+']');
    await article.locator('[name=reason]').fill('Keputusan internal pengujian moderator.');
    await article.locator('[data-decision='+decision+']').click();
    await article.waitFor({state:'detached'});
  }
  assert.equal((await read(p,'community/moderation')).items.length,0);await done(p);
  p=await page();await go(p,pageRoute,'#main-content h1');
  await p.getByText('Topik uji: kapan waktu terbaik untuk pemeriksaan trotoar?',{exact:true}).first().waitFor();
  const guest=await read(p,'community/topics/'+topic.id);
  assert.ok(!JSON.stringify(guest).includes(text));
  assert.ok(!JSON.stringify(guest).includes('Keputusan internal'));
  await done(p);pass('Moderasi bersama','Topik dipertahankan dan komentar disembunyikan; antrean kembali kosong dan komentar hilang dari data publik.');
}
async function runAll(){
  assert.equal(sql("SELECT to_regclass('public.civora_users') IS NULL"),'t','This runner requires a new empty database.');
  test.database=sql('SHOW server_version');
  test.files.api=sha(bin('civora'));test.files.index=sha(path.join(env.CIVORA_STATIC_DIR,'index.html'));
  test.files.frontend=Object.fromEntries(fs.readdirSync(path.join(env.CIVORA_STATIC_DIR,'assets')).filter(n=>n.endsWith('.js')||n.endsWith('.css')).map(n=>[n,sha(path.join(env.CIVORA_STATIC_DIR,'assets',n))]));
  run(bin('civoractl'),['migrate']);run(bin('civoractl'),['migrate']);
  for(const [name,u] of Object.entries(users)){
    if(name==='reg') continue;
    const extra=u.role==='petugas'?['-agency',name]:u.role==='komunitas'?['-district','Tembalang']:[];
    run(bin('civoractl'),['create-user','-username',u.username,'-name',u.displayName,'-role',u.role,...extra],u.password+'\n');
  }
  await start(); pass('PostgreSQL dan pemeriksaan kesiapan','Migrasi idempoten; CLI membuat akun uji. /healthz, /readyz dan penanda live berhasil.');
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
  test.browser=browser.version();
  let w=await login('reg','desktop',true);
  await go(w,'akun','[data-open-profile]');await w.click('[data-open-profile]');
  await w.fill('#profile-form [name=displayName]','Warga Tembalang Uji');
  const profile=await mutation(w,'/account',()=>w.click('#profile-form [type=submit]'));
  assert.equal(profile.user.displayName,'Warga Tembalang Uji');
  await w.locator('#profile-form [role=status]').waitFor();await w.click('[data-close-profile]');
  await mutation(w,'/auth/logout',()=>w.click('#live-logout'));
  assert.equal((await read(w,'session')).user,null);await done(w);
  w=await login('reg');assert.equal((await read(w,'session')).user.displayName,'Warga Tembalang Uji');
  pass('Akun warga','Daftar, ubah profil, keluar, lalu masuk lagi; data akun tersimpan.');
  const id=await reports(w);await services(w);await community(w,id);
  await stop();await start();await detail(w,id);
  const reopened=await read(w,'reports/'+id);
  assert.equal(reopened.report.history.length,2);
  assert.equal((await read(w,'service-tickets')).items.filter(t=>t.status==='Selesai').length,4);
  test.counts=JSON.parse(sql("SELECT json_build_object('users',(SELECT count(*) FROM civora_users),'records',(SELECT count(*) FROM civora_records),'attachments',(SELECT count(*) FROM civora_records WHERE bucket='report_photos'),'notices',(SELECT count(*) FROM civora_notifications),'migrations',(SELECT count(*) FROM civora_migrations))"));
  assert.equal(test.counts.attachments,4);
  pass('Restart server Go','Setelah proses Go dimulai ulang, sesi yang sah, dua arsip dan empat tiket Selesai tetap tersedia dari PostgreSQL.');
  await done(w);await browser.close();browser=null;
  assert.equal(test.errors.length,0,'Unexpected browser errors');
  assert.ok(test.writes.every(w=>w.status>=200&&w.status<300),'Unsuccessful UI mutations');
  test.finishedAt=new Date().toISOString();test.passed=true;save();console.log('Verified',test.checks.length,'groups;',test.screenshots.length,'screenshots');
}
runAll().catch(e=>{
  console.error(e.message.slice(0,700));console.error(e.stack.split('\n').filter(l=>l.includes('live.cjs:')).slice(0,3).join('\n'));
  console.error('Recent writes:',test.writes.slice(-4));test.passed=false;save();process.exitCode=1;
}).finally(async()=>{
  if(browser)await browser.close();
  await stop();fs.unlinkSync(dbFile);fs.rmdirSync(work);
});
