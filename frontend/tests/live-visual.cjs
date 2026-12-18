'use strict';
// Live visual regression against the public HTML at 522fe9f. For disposable
// local PostgreSQL only. There is no mock response for the Go API, and the
// static reference is strictly isolated from the live app and its browser.
const assert = require('node:assert/strict');
const {createHash, randomBytes} = require('node:crypto');
const {spawn,execFileSync} = require('node:child_process');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');
const {parseArgs} = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium, request} = require('playwright');
const {PNG} = require('pngjs');

const {values:args} = parseArgs({options:{
  reference:{type:'string'}, bin:{type:'string'}, web:{type:'string'},
  out:{type:'string'}, 'before-web':{type:'string'}, 'before-bin':{type:'string'}, 'strict-pixels':{type:'boolean'}
}});
const orig = path.resolve(args.reference || '../civora-mockup');
const out = path.resolve(args.out || 'visual-results');
const web = path.resolve(args.web || process.env.CIVORA_QA_WEB || 'dist');
const bin = name => path.resolve(args.bin || process.env.CIVORA_QA_BIN || 'bin',name);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fileHash = file => sha(fs.readFileSync(file));
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const dsn = new URL(process.env.CIVORA_VISUAL_DATABASE_URL);
assert.equal(process.env.CIVORA_QA_DISPOSABLE,'1','Disposable visual test database only');
assert.ok(['postgres:','postgresql:'].includes(dsn.protocol));
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/civora_visual');
for(const key of dsn.searchParams.keys())assert.equal(key,'sslmode');
const live = 'http://127.0.0.1:4983',before = 'http://127.0.0.1:4984';
const beforeWeb=path.resolve(args['before-web']||'../civora-before/dist');
const beforeBin=path.resolve(args['before-bin']||'../civora-before/bin/civora');
assert.equal(read(path.join(beforeWeb,'civora-live.json')).mode,'live');
const env = {...process.env,CIVORA_ORIGIN:live,CIVORA_LISTEN:new URL(live).host,
  CIVORA_STATIC_DIR:web,CIVORA_REGISTRATION:'open',DATABASE_URL:dsn.href,
  PGUSER:decodeURIComponent(dsn.username),PGPASSWORD:decodeURIComponent(dsn.password),
  PGDATABASE:'civora_visual',PGHOST:dsn.hostname,PGPORT:dsn.port||'5432'};
delete env.DATABASE_URL_FILE;
const cli = (name,argv,input) => execFileSync(name,argv,{env,input,encoding:'utf8',stdio:['pipe','pipe','inherit']}).trim();
const sql = query => cli('psql',['-XAt','-v','ON_ERROR_STOP=1','-c',query]);
const referenceCommit = '522fe9f8c2443e983a8f679e6c0b44aba5913f93';
const referenceHash = '15c09e718b40b293f797f6f58b944c079d79bb83b198529289d090c2505bab3a';
const files = ['index.html',...fs.readdirSync(path.join(orig,'assets'),{recursive:true})
  .map(f=>'assets/'+f.split(path.sep).join('/')).filter(f=>fs.statSync(path.join(orig,f)).isFile())].sort();
assert.equal(sha(files.map(f=>f+' '+fileHash(path.join(orig,f))).join('\n')),referenceHash,
  'Reference must be the original main 522fe9f index.html and assets');
assert.equal(read(path.join(web,'civora-live.json')).mode,'live');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const reference = http.createServer((req,res)=>{
  const relative = new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
  if(!files.includes(relative))return res.writeHead(404).end();
  res.writeHead(200,{'content-type':mime[path.extname(relative)]||'application/octet-stream'});
  fs.createReadStream(path.join(orig,relative)).pipe(res);
});
const font = require.resolve('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2');
const leaflet = path.dirname(require.resolve('leaflet'));
const fontCSS = '@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-weight:400 800;font-display:swap;src:url(https://fonts.gstatic.com/civora-latin.woff2) format("woff2")}';
const tile = PNG.sync.write(new PNG({width:256,height:256,fill:true}));
const hashes = Object.fromEntries(fs.readdirSync(path.join(web,'assets')).filter(f=>/\.(css|js)$/.test(f))
  .map(f=>[f,fileHash(path.join(web,'assets',f))]));
const matrix = {startedAt:new Date().toISOString(),referenceCommit,referenceHash,
  files:{api:fileHash(bin('civora')),index:fileHash(path.join(web,'index.html')),frontend:hashes},
  method:'Initial live vs new live and original HTML. Both Go servers read the same local PostgreSQL fixtures; separate browser sessions. Same Chromium and viewport, local font and Leaflet, transparent external tiles, reduced motion, DPR 1. No pixel masking.',
  sizes:{desktop:{width:1440,height:900},ponsel:{width:390,height:844}},checks:[],errors:[],pairs:[]};
const folder = path.join(out,'frames');
fs.mkdirSync(folder,{recursive:true});
const save = ()=>{
  fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify(matrix,null,2)+'\n');
  fs.writeFileSync(path.join(out,'visual-results.json'),JSON.stringify(matrix.pairs,null,2)+'\n');
};
let old,server,baseline,browser;
async function start(){
  assert.equal(sql("SELECT to_regclass('public.civora_users') IS NULL"),'t','Empty visual database required');
  matrix.database=sql('SHOW server_version');
  cli(bin('civoractl'),['migrate']);
  await new Promise(resolve=>reference.listen(0,'127.0.0.1',resolve));
  old='http://127.0.0.1:'+reference.address().port;
  server=spawn(bin('civora'),[],{env,stdio:['ignore','ignore','inherit']});
  for(let i=0;i<150;i++){
    if(server.exitCode!==null)throw Error('Live server stopped during startup');
    try{if((await fetch(live+'/readyz')).ok)break;}catch{}
    await delay(100);
  }
  assert.equal((await fetch(live+'/readyz')).status,200);
  assert.equal((await fetch(live+'/civora-live.json').then(r=>r.json())).mode,'live');
  matrix.before={commit:'f1e9537',api:fileHash(beforeBin),index:fileHash(path.join(beforeWeb,'index.html')),
    frontend:Object.fromEntries(fs.readdirSync(path.join(beforeWeb,'assets')).filter(f=>/\.(css|js)$/.test(f))
      .map(f=>[f,fileHash(path.join(beforeWeb,'assets',f))]))};
  baseline=spawn(beforeBin,[],{env:{...env,CIVORA_ORIGIN:before,CIVORA_LISTEN:new URL(before).host,CIVORA_STATIC_DIR:beforeWeb},
    stdio:['ignore','ignore','inherit']});
  for(let i=0;i<150;i++){
    if(baseline.exitCode!==null)throw Error('Initial full-stack stopped during startup');
    try{if((await fetch(before+'/readyz')).ok)break;}catch{}
    await delay(100);
  }
  assert.equal((await fetch(before+'/readyz')).status,200);
  assert.equal((await fetch(before+'/civora-live.json').then(r=>r.json())).mode,'live');
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
  matrix.browser=browser.version();
}
async function page(base,size='desktop',motion='reduce'){
  const p=await browser.newPage({viewport:matrix.sizes[size],deviceScaleFactor:1,locale:'id-ID',timezoneId:'Asia/Jakarta',
    reducedMotion:motion,hasTouch:size==='ponsel',isMobile:size==='ponsel',serviceWorkers:'block'});
  p.setDefaultTimeout(18000);
  p.on('pageerror',e=>matrix.errors.push({base,size,route:new URL(p.url()).hash,error:e.message}));
  p.on('response',resp=>{
    const u=new URL(resp.url());
    if(u.origin===base&&resp.status()>=400)matrix.errors.push({base,size,route:new URL(p.url()).hash,path:u.pathname,status:resp.status()});
  });
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===base)return r.continue();
    if(base===old){
      const headers={'access-control-allow-origin':'*'};
      if(u.hostname==='fonts.googleapis.com')return r.fulfill({body:fontCSS,contentType:'text/css',headers});
      if(u.hostname==='fonts.gstatic.com')return r.fulfill({path:font,contentType:'font/woff2',headers});
      const m=u.pathname.match(/leaflet@1\.9\.4\/dist\/(leaflet\.(?:js|css)|images\/[\w-]+\.png)$/);
      if(u.hostname==='unpkg.com'&&m)return r.fulfill({path:path.join(leaflet,m[1]),headers});
    }
    if(u.hostname.endsWith('tile.openstreetmap.org')||u.hostname==='server.arcgisonline.com')
      return r.fulfill({body:tile,contentType:'image/png'});
    return r.abort();
  });
  return p;
}

// Mirror the original synthetic records using real create/action requests.
// Never import the demo runtime, roles, counters or OTP into the live build.
const accounts={warga:['warga','Warga Semarang','-district','Tembalang'],
  komunitas:['komunitas','Komunitas Lapangan','-district','Tembalang'],
  admin:['admin','Admin Portal'],dpu:['petugas','Petugas DPU','-agency','dpu'],
  dishub:['petugas','Petugas Dishub','-agency','dishub'],dlh:['petugas','Petugas DLH','-agency','dlh']};
const users=Object.fromEntries(Object.keys(accounts).map(k=>[k,{username:'visual.'+k,password:randomBytes(18).toString('hex')}]));
async function seed(){
  const fixture=await page(old);
  await fixture.goto(old+'/#beranda');
  const {reports,topics,groups,campaigns}=await fixture.evaluate(()=>{
    const {REPORTS,DISCUSSIONS,COMMUNITIES,CAMPAIGNS}=window.CIVORA_DATA;
    return {reports:REPORTS,topics:DISCUSSIONS,groups:COMMUNITIES,campaigns:CAMPAIGNS};
  });
  await fixture.close();
  const contexts={},reportIds={},topicIds={},statuses={};
  const send=async(who,route,data,photo)=>{
    let body={data};
    if(photo){
      assert.match(photo,/^assets\/img\/[\w-]+\.jpg$/);
      body={multipart:{...data,photo:{name:path.basename(photo),mimeType:'image/jpeg',buffer:fs.readFileSync(path.join(orig,photo))}}};
    }
    const res=await contexts[who].post(live+'/api/v1/'+route,{...body,headers:{Origin:live},maxRedirects:0});
    assert.ok(res.ok(),who+' '+route+': '+res.status());
    return res.json();
  };
  try{
    for(const [who,[role,name,...extra]] of Object.entries(accounts)){
      const u=users[who];
      cli(bin('civoractl'),['create-user','-username',u.username,'-name',name,'-role',role,...extra],u.password+'\n');
      contexts[who]=await request.newContext();
      assert.equal((await send(who,'auth/login',u)).user.role,role);
    }
    const source=Object.fromEntries(reports.map(r=>[r.id,r]));
    // UpdatedAt is assigned by Go. Create in reverse order of the reference list.
    for(const key of ['008','001','005','006','002','004','003','007']){
      const row=source['CVR-'+key];
      const {title,description,district,kelurahan,category,urgency,address,status}=row;
      let {report}=await send('warga','reports',{title,description,district,kelurahan,category,urgency,address},row.beforePhoto);
      reportIds[row.id]=report.id;
      const step=async(who,action,fields={},photo)=>{
        ({report}=await send(who,'reports/'+report.id+'/actions',
          {version:report.version,action,reason:'Catatan pengujian antarmuka lokal.',...fields},photo));
      };
      if(['diverifikasi','ditindaklanjuti','tuntas'].includes(status)){
        const agencyId={lampu:'dishub',lingkungan:'dlh',jalan:'dpu'}[category];
        await step('admin','verify',{agencyId});
        if(status!=='diverifikasi')await step(agencyId,'start');
        if(status==='tuntas')await step(agencyId,'close',{},row.afterPhoto);
      }else if(status==='ditolak')await step('admin','reject');
      else if(status==='digabung')await step('admin','merge',{targetId:reportIds[row.mergedInto]});
      assert.equal(report.status,status,row.id);statuses[row.id]=report.status;
    }
    const queue=await contexts.komunitas.get(live+'/api/v1/reports?scope=tasks');
    assert.deepEqual((await queue.json()).items.map(r=>r.id),[reportIds['CVR-004']]);
    const gallery=await contexts.admin.get(live+'/api/v1/reports?scope=all');
    const {items}=await gallery.json();
    assert.equal(items.length,8);
    assert.equal(items.filter(r=>r.afterPhoto).length,1);
    assert.ok(items.every(r=>!r.beforePhoto&&!r.address&&!r.history));
    for(const t of [topics[1],topics[0],topics[2]]){
      const {topic}=await send('warga','community/topics',{title:t.title,district:t.district,body:t.body,reportId:reportIds[t.linkedReportId]});
      topicIds[t.id]=topic.id;
      const replies={};
      for(const [i,c] of t.comments.entries()){
        const {comment}=await send(['komunitas','dpu','warga'][i],'community/topics/'+topic.id+'/comments',
          {text:c.text,parentId:replies[c.replyToId]});
        replies[c.id]=comment.id;
      }
    }
    for(const group of [...groups].reverse())await send('admin','community/programs',
      {kind:'group',title:group.name,district:group.district,description:group.description,quota:0});
    for(const c of [...campaigns].reverse())await send('admin','community/programs',
      {kind:'campaign',title:c.title,district:c.district,description:c.summary,quota:c.quota});
    matrix.fixtures={statuses,topics:topics.length,comments:topics.reduce((n,t)=>n+t.comments.length,0),
      groups:groups.length,campaigns:campaigns.length,queue:1,
      differences:'One resident owns eight synthetic records. No demo memberships, support, SLA or project statistics. IDs, actors, timestamps, case assignments, notices and available actions are server-generated.'};
    return {report:reportIds['CVR-004'],topic:topicIds['MSW-01']};
  }finally{
    for(const c of Object.values(contexts))await c.dispose();
  }
}

const routes=[
  ['beranda','beranda','guest','.drb-hero','data','Beranda memakai angka dan laporan PostgreSQL, bukan statistik contoh.'],
  ['masuk','masuk','guest','#auth-form','user-choice','Desain autentikasi live f1e9537 dipertahankan atas permintaan pengguna.'],
  ['dasbor','dashboard','warga','.live-summary','role','Ringkasan, pintasan dan notifikasi mengikuti akun.'],
  ['daftar-laporan','laporan','warga','[data-dir-mode=gallery]','privacy','Daftar hanya menyediakan foto penutupan yang boleh dilihat publik.'],
  ['peta','peta','warga','.rp-marker','privacy','Pusat kecamatan, bukan koordinat pribadi. Ubin eksternal dibuat transparan.'],
  ['buat-laporan','lapor','warga','.wiz-stepper','workflow','Tahap pertama dari empat langkah; tidak ada pelacakan lokasi privat.'],
  ['detil-laporan','laporan/CVR-004','warga','[data-report-detail]','privacy','Kasus drainase Kramas, Diterima; pelapor live melihat lampiran sendiri.'],
  ['layanan','layanan','warga','.svc-digital-card','service','Empat layanan daring dan dua loket: jalur resmi dipisahkan dari bantuan CIVORA.'],
  ['detil-layanan','layanan/sidnok-adminduk','warga','#svc-apply-form','service','Bantuan internal, bukan pendaftaran resmi atau OTP contoh.'],
  ['komunitas','komunitas','warga','[data-program]','data','Tiga grup dari Admin; jumlah anggota berasal dari partisipasi akun uji.'],
  ['kampanye','aksi','warga','[data-program]','alias','Halaman kampanye terintegrasi di Komunitas. Bukti Tuntas ada di detail laporan.'],
  ['forum','musyawarah','warga','a[href^="#musyawarah/MSW-"]','data','Tiga topik dan balasan asli contoh, tanpa jumlah dukungan buatan.'],
  ['detil-forum','musyawarah/MSW-01','warga','#comment-form','data','Topik drainase berisi tiga komentar. Identitas dan waktu diatur server.'],
  ['analitik','analitik','warga','h1','data','Distribusi dihitung dari delapan kasus uji.'],
  ['transparansi','transparansi','warga','h1','alias','Data Wilayah menggantikan progres proyek yang belum memiliki sumber resmi.'],
  ['notifikasi','notifikasi','warga','a.live-notification','data','Notifikasi dari peristiwa akun uji, bukan riwayat contoh.'],
  ['akun','akun','warga','[data-open-profile]','role','Penyuntingan profil dan kata sandi lewat API.'],
  ['tugas','tugas','komunitas','a[href^="#laporan/CVR-"]','role','Verifikasi Tembalang untuk satu laporan Diterima; hak dan antrean mengikuti server.']
];
async function signIn(p,base,role){
  if(role==='guest')return;
  if(base===old){
    await p.goto(base+'/?demo=1#beranda');
    await p.locator('#demo-role-'+role).check();
    await p.locator('#demo-role-form button[type=submit]').click();
    await p.locator('#demo-role-form').waitFor({state:'hidden'});
  }else{
    await p.goto(base+'/#masuk');
    await p.fill('#auth-form [name=username]',users[role].username);
    await p.fill('#auth-form [name=password]',users[role].password);
    await p.click('#auth-form [type=submit]');
    await p.waitForURL(url=>url.hash==='#dashboard');
  }
  const expected=accounts[role][0];
  await p.locator('body[data-role="'+expected+'"]').waitFor();
}
let serial=0;
async function load(p,base,route,selector){
  // Full navigation prevents an old heading being sampled during a hash update.
  await p.goto(base+'/?frame='+ ++serial +'#'+route,{waitUntil:'domcontentloaded'});
  if(base===old&&await p.locator('#intro:visible').count())await p.keyboard.press('Escape');
  await p.locator('#main-content :is(h1,h2):visible').first().waitFor();
  if(selector)await p.locator('#main-content '+selector).first().waitFor({state:'attached'});
  await p.waitForFunction(()=>!/\bMemuat (?:data|CIVORA|pemberitahuan|laporan|layanan|tugas)/i.test(document.querySelector('#main-content').innerText));
  await p.evaluate(async()=>{
    window.scrollTo(0,0);await document.fonts.ready;
    await Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight&&i.getClientRects().length)
      .map(i=>i.decode().catch(()=>{})));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
}
async function capture(p,name){
  const info=await p.evaluate(()=>{
    const main=document.querySelector('#main-content');
    const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
    const rect=sel=>{
      const e=[...document.querySelectorAll(sel)].find(visible);
      if(!e)return null;
      const {x,y,width,height}=e.getBoundingClientRect();
      return {x:Math.round(x),y:Math.round(y),width:Math.round(width),height:Math.round(height),
        visibleHeight:Math.round(Math.max(0,Math.min(innerHeight,y+height)-Math.max(0,y)))};
    };
    return {title:document.title,h:[...main.querySelectorAll('h1,h2,h3')].filter(visible).slice(0,8).map(e=>e.textContent.trim()),
      width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,body:document.body.dataset.role,
      hash:location.hash,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
      topbar:rect('.topbar'),heading:rect('#main-content h1'),sidebar:rect('#portal-sidebar'),map:rect('#main-content .leaflet-container, #main-content .rp-map-frame'),
      firstReport:rect('#main-content a[href^="#laporan/CVR-"]'),wizard:rect('.wiz-stepper'),
      errors:[...main.querySelectorAll('[role=alert]')].filter(visible).map(e=>e.textContent.trim()).filter(Boolean),
      broken:[...main.querySelectorAll('img')].filter(i=>visible(i)&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))};
  });
  const filename=name+'.png';
  const png=await p.screenshot({path:path.join(folder,filename),animations:'disabled',caret:'hide'});
  return {...info,filename,sha256:sha(png)};
}
function pixels(a,b){
  const ref=PNG.sync.read(fs.readFileSync(path.join(folder,a.filename)));
  const cur=PNG.sync.read(fs.readFileSync(path.join(folder,b.filename)));
  assert.equal(ref.width,cur.width);assert.equal(ref.height,cur.height);
  const n=cur.width*cur.height;
  let changed=0;
  for(let i=0;i<cur.data.length;i+=4)if(cur.data.readUInt32LE(i)!==ref.data.readUInt32LE(i))changed++;
  return {pixels:n,changed,exact:changed===0,percentChanged:Number((changed*100/n).toFixed(4))};
}

async function checks(p,id,ids,size){
  const main=p.locator('#main-content');
  const count=sel=>main.locator(sel).count();
  const text=await main.innerText();
  assert.doesNotMatch(text,/Halaman (?:ini tidak tersedia|tidak ditemukan)|Koneksi ke CIVORA belum tersedia/i);
  assert.equal(await p.locator('#demo-role-form, #open-demo-mode-btn').count(),0);
  if(id==='daftar-laporan'){
    assert.equal(await count('a[data-report-id]'),8);
    await main.locator('[data-dir-mode=gallery]').click();
    const photo=main.locator('img[src^="/api/v1/reports/"]');
    assert.equal(await photo.count(),1);
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate(i=>i.decode());
    const first=await main.locator('[role=listitem]').first().boundingBox();
    assert.ok(first&&first.width>0,'Missing gallery cards');
    assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
    matrix.checks.push({name:'gallery',size,links:await count('a[data-report-id]'),publicPhotos:1,ok:true});
  }else if(id==='peta'){
    const map=await main.locator('.rp-map-frame').boundingBox();
    assert.ok(map&&Math.min(map.height,matrix.sizes[size].height-Math.max(0,map.y))>=150,'Map below first viewport');
    assert.ok(await count('.rp-marker')>0);
  }else if(id==='buat-laporan'){
    assert.ok(await count('[data-category]')>=5);
    assert.equal(await count('#wiz-next'),1);
  }else if(id==='detil-laporan'){
    assert.equal(await count('[data-report-detail="'+ids.report+'"]'),1);
    assert.match(text,/Diterima/i);
    assert.match(text,/Mulawarman Selatan/);
  }else if(id==='layanan'){
    assert.equal(await count('.svc-digital-card'),4);assert.equal(await count('.svc-counter'),2);
  }else if(id==='detil-layanan'){
    assert.match(text,/bukan nomor resmi/i);
  }else if(id==='komunitas'||id==='kampanye'){
    assert.equal(await count('[data-program]'),id==='komunitas'?3:2);
  }else if(id==='detil-forum'){
    assert.match(text,/kegiatan|sedimen/i);assert.match(text,/titik paling parah/i);
  }else if(id==='tugas'){
    const task=main.locator('a[href="#laporan/'+ids.report+'"]').first();
    await task.waitFor();
    const box=await main.locator('#ws-active-panel article').first().boundingBox();
    assert.ok(box&&box.y<matrix.sizes[size].height-60,'First task is below the initial viewport');
    await task.click();
    await p.locator('[data-report-detail="'+ids.report+'"]').waitFor();
    await p.locator('[data-report-action=verify]').waitFor();
  }else if(id==='transparansi'||id==='analitik'){
    assert.doesNotMatch(text,/Normalisasi Saluran Drainase Wilayah|Perbaikan Berkala Penerangan Jalan Koridor|pagu anggaran/i);
    assert.match(text,/wilayah|sebaran/i);
  }
}


const initialSelectors={
  beranda:'.drb-hero',masuk:'#auth-form',dasbor:'.live-summary','daftar-laporan':'[data-report-id]',peta:'.rp-marker',
  'buat-laporan':'[name=title]','detil-laporan':'[data-report-detail]',layanan:'a[href="#layanan/sidnok-adminduk"]',
  'detil-layanan':'#svc-apply-form',komunitas:'[data-program]',kampanye:'[data-program]',forum:'a[href^="#musyawarah/MSW-"]',
  'detil-forum':'#comment-form',analitik:'h2',transparansi:'h2',notifikasi:'.live-notification',akun:'#profile-form',tugas:'.live-summary'
};
async function compare(ids){
  for(const size of Object.keys(matrix.sizes)){
    for(const role of ['guest','warga','komunitas']){
      const a=await page(old,size),b=await page(before,size),c=await page(live,size);
      await signIn(a,old,role);await signIn(b,before,role);await signIn(c,live,role);
      for(const [id,route,who,selector,category,note] of routes.filter(row=>row[2]===role)){
        const liveRoute=route.replace('CVR-004',ids.report).replace('MSW-01',ids.topic);
        const pair={id,size,role:who,oldRoute:route,liveRoute,category,note};
        const prefix=size+'-'+id;
        try{
          await load(a,old,route);
          pair.reference=await capture(a,prefix+'-reference');
          await load(b,before,liveRoute,initialSelectors[id]);
          pair.before=await capture(b,prefix+'-before');
          await load(c,live,liveRoute,selector);
          pair.after=await capture(c,prefix+'-after');
          pair.vsBefore=pixels(pair.before,pair.after);
          pair.vsReference=pixels(pair.reference,pair.after);
          assert.equal(pair.reference.hash,'#'+route);
          assert.equal(pair.reference.body,who);
          for(const captured of [pair.before,pair.after]){
            assert.equal(captured.hash,'#'+liveRoute);assert.equal(captured.body,who);
            assert.deepEqual(captured.broken,[]);assert.deepEqual(captured.errors,[]);
          }
          assert.equal(pair.after.overflow,0,'Horizontal overflow: '+pair.after.overflow);
          if(id==='masuk')assert.equal(pair.vsBefore.exact,true,'Login changed from initial full-stack');
          await checks(c,id,ids,size);
          pair.renderPassed=true;
        }catch(e){
          pair.renderPassed=false;pair.failure=e.message.slice(0,420);
          console.error(size,id,pair.failure);
          if(!pair.after)await capture(c,prefix+'-failed').catch(()=>{});
        }
        matrix.pairs.push(pair);save();
        console.log(size,id,pair.renderPassed?'render OK':'FAIL',pair.vsReference?.exact?'exact':'pixels differ');
      }
      if(role==='guest'){
        // Verify both natural navigation from login and a fresh direct load.
        // The native district select can be sensitive to font readiness.
        for(const mode of ['link','direct']){
          if(mode==='link'){
            for(const p of [b,c]){
              await p.locator('#main-content a[href="#daftar"]').click();
              await p.locator('#auth-form [name=displayName]').waitFor();
              await p.evaluate(async()=>{
                window.scrollTo(0,0);await document.fonts.ready;
                await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
              });
            }
          }else{
            await load(b,before,'daftar','#auth-form');
            await load(c,live,'daftar','#auth-form');
          }
          const prefix=size+'-daftar-'+(mode==='link'?'link-':'');
          const first=await capture(b,prefix+'before'),last=await capture(c,prefix+'after');
          const vsBefore=pixels(first,last);
          matrix.checks.push({name:'registration',size,mode,before:first,after:last,vsBefore,ok:vsBefore.exact&&last.overflow===0});
          console.log(size,'registration',mode,vsBefore);
        }
      }
      await a.close();await b.close();await c.close();
    }
  }
}
async function extras(){
  const p=await page(live,'ponsel','no-preference');
  await p.goto(live+'/#landing');
  await p.locator('#intro:visible').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('#intro').waitFor({state:'hidden'});
  await p.locator('.drb-hero').waitFor();
  assert.equal(await p.locator('html.intro-lock').count(),0);
  await p.reload();
  await p.locator('.drb-hero').waitFor();
  assert.equal(await p.locator('#intro:visible').count(),0);
  await p.goto(live+'/#login');await p.locator('#auth-form').waitFor();
  await p.goto(live+'/#dashboard');await p.waitForURL(url=>url.hash==='#masuk');
  await p.locator('#auth-form').waitFor();
  assert.equal(await p.locator('.live-summary').count(),0);
  matrix.checks.push({name:'Landing, Escape, login alias and guest dashboard redirect',size:'ponsel',ok:true});
  await p.close();
  for(const who of ['dpu','admin']){
    const staff=await page(live,'ponsel');
    await signIn(staff,live,who);
    await load(staff,live,'dashboard','.ops-table [data-report-id]');
    const shot=await capture(staff,'ponsel-dasbor-'+who+'-after');
    const ok=shot.overflow===0&&!shot.errors.length&&!shot.broken.length;
    matrix.checks.push({name:'Staff dashboard '+who,size:'ponsel',after:shot,ok});
    console.log('Staff',who,'width',shot.width,'overflow',shot.overflow);
    await staff.close();
  }
}
async function run(){
  await start();
  const ids=await seed();save();
  await compare(ids);await extras();
  matrix.total=matrix.pairs.length;
  matrix.renderPassed=matrix.pairs.filter(p=>p.renderPassed).length;
  matrix.exactVsReference=matrix.pairs.filter(p=>p.vsReference?.exact).length;
  matrix.exactVsBefore=matrix.pairs.filter(p=>p.vsBefore?.exact).length;
  matrix.finishedAt=new Date().toISOString();
  matrix.passed=matrix.renderPassed===36&&matrix.checks.every(c=>c.ok)&&matrix.errors.length===0;
  save();console.log('Render checks:',matrix.renderPassed,'/36; exact vs HTML:',matrix.exactVsReference,'/36; errors:',matrix.errors.length);
  if(!matrix.passed||(args['strict-pixels']&&matrix.exactVsReference!==36))process.exitCode=1;
}
run().catch(e=>{console.error(e.message);matrix.passed=false;save();process.exitCode=1;}).finally(async()=>{
  if(browser)await browser.close();
  for(const app of [server,baseline])if(app&&app.exitCode===null&&app.signalCode===null){
    const exit=once(app,'exit');app.kill('SIGTERM');await exit;
  }
  reference.close();
});

