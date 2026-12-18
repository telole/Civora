// Local preview only. Provision the four demo accounts first.
const origin='http://127.0.0.1:8080';
async function client(role){
let cookie='';
async function send(path,body){
let r=await fetch(origin+'/api/v1/'+path,{redirect:'error',method:body?'POST':'GET',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:body?JSON.stringify(body):undefined});
let json=await r.json();if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(!r.ok)throw Error(path+' '+r.status+' '+json.error);
return json}
if(role)await send('auth/login',{username:role+'.demo',password:'CivoraDemo2026!'});return send}
(async()=>{
const w=await client('warga'),k=await client('komunitas'),admin=await client('admin');
const seen = (await w('reports?scope=mine')).items;
const topics=(await w('community/topics')).items;
const programs=(await admin('community/programs')).items;
const tickets=(await w('service-tickets')).items;
const entries=[
['Banyumanik','Ngesrep','fasilitas','Bangku halte longgar','Baut penyangga bangku perlu dikencangkan agar penumpang bisa duduk dengan aman.','Sahabat halte Ngesrep','Saya bisa mencatat bangku lain yang perlu perbaikan.'],
['Semarang Barat','Tawangsari','lingkungan','Sampah kemasan di jalan masuk taman','Tempat sampah di pintu masuk taman penuh sejak acara akhir pekan.','Pilah sampah akhir pekan','Kami bisa membantu menyediakan dua wadah terpisah.'],
['Semarang Selatan','Pleburan','jalan','Ubin dekat penyeberangan terlepas','Ubin pemandu terlepas di ujung trotoar dekat penyeberangan.','Jalur aman menuju sekolah','Ayo ajak perwakilan sekolah untuk ikut meninjau.'],
['Semarang Tengah','Pekunden','jalan','Jalur pejalan kaki di Pandanaran','Ubin di depan halte terangkat dan menyulitkan pengguna kursi roda.','Relawan jalur ramah pejalan kaki','Bisa kita mulai dari sisi utara halte pada Minggu pagi?'],
['Tembalang','Bulusan','drainase','Saluran taman tertutup daun','Air meluap saat hujan karena kisi saluran di taman tertutup daun.','Kerja bakti taman Bulusan','Saya bisa membawa penggaruk dan kantong sampah.'],
['Pedurungan','Tlogosari Kulon','lampu','Lampu di depan balai warga padam','Dua titik penerangan padam sejak Jumat malam di jalur menuju balai warga.','Pendataan lampu jalan Pedurungan','Saya akan membantu mencatat nomor tiang lampu.']];
for(const [district,kelurahan,category,title,description,program,text] of entries){
const existing=seen.find(x=>x.title===title);const r=existing?{report:existing}:await w('reports',{district,kelurahan,category,title,description,address:'Area umum '+kelurahan,urgency:'normal'});
const p=programs.some(x=>x.title===program)||await admin('community/programs',{district,title:program,description,kind:category==='jalan'?'group':'campaign',quota:25});
if(topics.some(x=>x.title==='Usulan warga untuk '+kelurahan))continue;
const t=await w('community/topics',{district,title:'Usulan warga untuk '+kelurahan,body:description+' Mari bahas tindak lanjut bersama.',reportId:r.report?.id||''});
if(t.topic)await k('community/topics/'+t.topic.id+'/comments',{text,parentId:''});
console.log(district,!!r.report,!!p,!!t.topic)}
for(const serviceSlug of ['sidnok-adminduk','epuskesmas-pustaka','bapenda-lakone-pbb','dpmptsp-perizinan']){
if(tickets.some(x=>x.serviceSlug===serviceSlug))continue;
const t=await w('service-tickets',{serviceSlug,note:'Mohon informasi jadwal pelayanan hari Jumat.',requestId:crypto.randomUUID().replaceAll('-','')});console.log(serviceSlug,!!t.ticket)}
})()
