import {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import {lookup, addressOf, type Place} from '../shared/geocode';
import {DISTRICT_CENTERS, SEMARANG_WILAYAH} from './regions';

type Point = [number, number];
export type LocationFields = {district:string; kelurahan:string; address:string; point?:Point; rt?:string; rw?:string};
export function privateAddress(f: LocationFields) {
  return [f.address.trim(), f.rt && 'RT '+f.rt, f.rw && 'RW '+f.rw,
    f.point && 'Kota Semarang (' + f.point.map(v=>v.toFixed(6)).join(', ')+')'].filter(Boolean).join(', ');
}

export function LocationPicker({fields, update}: {fields:LocationFields; update:(v:Partial<LocationFields>)=>void}) {
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const marker = useRef<L.Marker>(null);
  const current = useRef<AbortController>(null);
  const [query,setQuery] = useState('');
  const [results,setResults] = useState<Place[]>([]);
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef(false);
  const [missing,setMissing] = useState(false);
  function cancel() {
    pending.current=false;
    current.current?.abort();
    setResults([]); setBusy(false); setStatus('');
  }
  function select(place:Place, point:Point = [+place.lat,+place.lon]) {
    cancel();
    update({...addressOf(place,SEMARANG_WILAYAH),point});
    setStatus('Alamat terdekat. Periksa wilayah dan lengkapi data yang kosong.');
  }
  async function search(target:string|Point) {
    cancel();
    if (typeof target !== 'string') {
      const [lat,lng] = target;
      if (lat < -7.12 || lat > -6.93 || lng < 110.26 || lng > 110.52) {
        if (fields.point) marker.current?.setLatLng(fields.point);
        setStatus('Titik di luar cakupan Kota Semarang. Pilih titik lain.');
        return;
      }
      update({point:target,address:'',district:'',kelurahan:'',rt:'',rw:''});
    }
    const req = current.current = new AbortController();
    pending.current = true;
    setBusy(true); setStatus('Mencari alamat…');
    try {
      const list = await lookup(target,req.signal);
      if (req.signal.aborted) return;
      if (!list.length) setStatus('Alamat tidak ditemukan. Periksa pin atau lengkapi alamat manual.');
      else if (typeof target !== 'string') select(list[0],target);
      else {setResults(list); setStatus('Pilih tujuan yang sesuai.');}
    } catch {
      if (!req.signal.aborted) setStatus('Pencarian tidak tersedia. Isi alamat secara manual.');
    } finally {if (!req.signal.aborted) {pending.current=false; setBusy(false);}}
  }
  function find() {
    const text=query.trim();
    const m=text.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (text) void search(m ? [+m[1],+m[2]] : text);
  }
  function gps() {
    cancel();
    if (!navigator.geolocation) return setStatus('GPS tidak tersedia.');
    const req = current.current = new AbortController();
    pending.current=true;
    setStatus('Menunggu izin lokasi…');
    navigator.geolocation.getCurrentPosition(p=>{
      if (!req.signal.aborted) void search([p.coords.latitude,p.coords.longitude]);
    },()=>{if (!req.signal.aborted) {cancel(); setStatus('GPS tidak tersedia atau izin ditolak. Pin tidak berubah.');}},
    {enableHighAccuracy:true,timeout:10000});
  }
  const latest = useRef(search);
  latest.current = search;
  useEffect(()=>{
    const form=canvas.current.closest('form');
    const manual=(event:Event)=>{
      if (pending.current && (event.target as Element).matches('#rep-address,#rep-kelurahan,#rep-district')) cancel();
    };
    form?.addEventListener('input',manual,true);
    const m = map.current = L.map(canvas.current,{scrollWheelZoom:false}).setView([-6.99,110.42],13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'})
      .on('tileerror',()=>setMissing(true)).addTo(m);
    const pin = marker.current = L.marker(m.getCenter(),{draggable:true,icon:L.divIcon({
      className:'', iconSize:[30,38],iconAnchor:[15,38],
      html:'<svg width="30" height="38" viewBox="0 0 30 38"><path fill="#12355b" stroke="white" stroke-width="2" d="M15 37Q1 23 1 15a14 14 0 0 1 28 0Q29 23 15 37Z"/><circle cx="15" cy="15" r="6" fill="#f2994a"/></svg>'
    })});
    const choose = (p:L.LatLng)=>void latest.current([p.lat,p.lng]);
    m.on('click',e=>choose(e.latlng));
    pin.on('dragend',()=>choose(pin.getLatLng()));
    return ()=>{form?.removeEventListener('input',manual,true); current.current?.abort(); m.remove();};
  },[]);
  useEffect(()=>{
    const m=map.current;
    if (fields.point) {
      marker.current.setLatLng(fields.point).addTo(m);
      m.setView(fields.point,Math.max(16,m.getZoom()));
    } else {
      cancel();
      marker.current.remove();
      m.setView((DISTRICT_CENTERS[fields.district] || [-6.99,110.42]) as Point,13);
    }
  },[fields.point,fields.district]);
  return <>
    <div style={{display:'flex',gap:8}}>
      <input id="destination" aria-label="Cari tujuan" className="input" style={{minWidth:0}} value={query}
        placeholder="Simpang Lima atau -6.9904, 110.4229"
        onChange={e=>{cancel();setQuery(e.target.value);}}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find();}}}/>
      <button type="button" className="btn btn-primary" disabled={!query.trim()} onClick={find}>Cari</button>
    </div>
    <span className="field-hint">Ketuk peta atau geser pin. Pencarian dan titik pilihan dikirim ke Nominatim untuk mencari alamat. Gunakan lokasi publik. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></span>
    <span role="status" className="field-hint">{status}</span>
    {results.map(p=><button type="button" className="btn btn-outline btn-sm" key={p.display_name+p.lat+p.lon}
      style={{whiteSpace:'normal',textAlign:'left',height:'auto',padding:10}} onClick={()=>select(p)}>{p.display_name}</button>)}
    <div className="wiz-map-frame rf-map"><div ref={canvas} id="picker-map" aria-label="Lokasi laporan"/></div>
    {missing && <span className="field-hint">Sebagian peta gagal dimuat. Periksa koneksi.</span>}
    <div className="wiz-map-head">
      <span id="pin-coordinates" className="field-hint">{fields.point?.map(v=>v.toFixed(6)).join(', ') || 'Belum ada pin'} · Kota Semarang</span>
      <button type="button" className="btn btn-outline btn-sm" onClick={gps}>Gunakan GPS</button>
    </div>
    <div className="wilayah-pair-grid">
      {(['rt','rw'] as const).map(k=><label className="field" key={k}><span className="field-label">{k.toUpperCase()} (opsional)</span>
        <input id={'rep-'+k} className="input" inputMode="numeric" maxLength={3} disabled={busy} value={fields[k]||''}
          placeholder="Belum tersedia" onChange={e=>update({[k]:e.target.value.replace(/\D/g,'')})}/></label>)}
    </div>
  </>;
}
