// Domain regression for the branches a happy-path UI test cannot exercise.
// No server/network needed: run from the repository with node tests/transfer-domain.cjs.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = join(__dirname,'..');
const read = name => readFileSync(join(root,name),'utf8');
const mem = new Map();
const c = vm.createContext({CivoraStorage:{
  getItem:key=>mem.get(key)??null, setItem:(k,v)=>mem.set(k,v), removeItem:k=>mem.delete(k)
}});
c.window = c;
const run = (source,filename) => vm.runInContext(source,c,{filename});
function loadModule(path){
  const source = ts.transpileModule(read(path),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  return run('(function(){const exports={};'+source+';return exports;})()',path);
}
c.CIVORA_DATA = loadModule('src/demo/data.ts').default;
Object.assign(c,loadModule('src/demo/report-transfers.ts'));
run(read('public/assets/app/state.js'),'state.js');
run(read('public/assets/app/report-workflow.js'),'report-workflow.js');
const A='[NAMA DINAS A]', B='[NAMA DINAS B]', C='[NAMA DINAS C]', K='Komunitas Lapangan';
const role=(name,id)=>{c.setActiveRole(name,id);return c.getUser();};
const report=c.findReport('CVR-003');
const next=(event,user,payload={})=>c.transitionReport(report,event,user,payload).ok;
const initial=report.status;
const a=role('petugas','petugas-1'), b=role('petugas','petugas-2'), d=role('petugas','petugas-3'), k=role('komunitas');
role('petugas','petugas-1');
assert.equal(next('transferred',b,{target:C,reason:'Salah unit'}),false);
assert.equal(next('transferred',a,{target:A,reason:'Unit sendiri'}),false);
assert.equal(next('transferred',a,{target:'Dinas fiktif',reason:'Tidak tersedia'}),false);
assert.equal(next('transferred',a,{target:B,reason:'Kewenangan B'}),true);
assert.equal(report.assignedTo,A); assert.equal(report.pendingTransfer.to,B);
assert.equal(c.isReportInWorkQueue(report,b),true); assert.equal(c.isReportInWorkQueue(report,a),false);
assert.equal(next('transfer_accepted',d,{reason:'Unit bukan tujuan'}),false);
assert.equal(next('in_progress',a),false); assert.equal(next('in_progress',b),false);
assert.equal(next('transferred',a,{target:C,reason:'Tumpuk permintaan'}),false);
assert.ok(c.getUserNotifications('petugas-2').some(n=>n.link==='#laporan/CVR-003'));
role('petugas','petugas-2');
assert.equal(next('transfer_returned',b,{transferId:'permintaan lama',reason:'Salah versi'}),false);
assert.equal(next('transfer_returned',b,{reason:' '}),false);
assert.equal(next('transfer_returned',b,{reason:'Masih wewenang A'}),true);
assert.equal(report.assignedTo,A); assert.equal(report.status,initial);
assert.equal(report.transferHistory.at(-1).resolutionNote,'Masih wewenang A');
assert.equal(c.isReportInWorkQueue(report,a),true); assert.equal(c.isReportInWorkQueue(report,b),false);
role('petugas','petugas-1');
assert.equal(next('transferred',a,{target:C,reason:'Wewenang unit C'}),true);
role('petugas','petugas-3');
assert.equal(next('transfer_accepted',d,{reason:'Siap menangani C'}),true);
assert.equal(report.status,'ditindaklanjuti'); assert.equal(report.assignedTo,C);
assert.equal(next('transfer_accepted',d,{reason:'Keputusan ganda'}),false);
assert.equal(next('transferred',d,{target:K,reason:'Verifikasi lingkup komunitas'}),true);
assert.ok(report.escalatedToAdmin); assert.ok(c.getUserNotifications('admin-1').some(n=>n.tab==='eskalasi'));
role('komunitas');
assert.ok(c.isReportInWorkQueue(report,k));
assert.ok(next('transfer_returned',k,{reason:'Tetap pada unit teknis'}));
assert.equal(report.status,'ditindaklanjuti'); assert.equal(report.assignedTo,C);
assert.ok(c.getUserNotifications('petugas-3').some(n=>n.text.includes('dikembalikan')));
console.log('PASS: kewenangan A/B/C dan Komunitas, antrean, alasan, batas pengalihan, notifikasi, keputusan ganda.');
