import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { DISTRICT_CENTERS } from './regions';
import { CategoryIcon, type Report, type Unit } from './ReportVisuals';
import './ReportFlow.css';

export type ReportDetail = { report: Report; units: Unit[]; destinations: Unit[] };
export const urgencyLabels: Record<string, string> = { normal: 'Normal', tinggi: 'Tinggi', kritis: 'Kritis' };
export const refresh = () => window.dispatchEvent(new Event('civora:refresh'));

export function photoError(file: File) {
  return !file.size || file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)
    ? 'Pilih JPEG atau PNG berukuran maksimal 5 MiB.' : '';
}

type ModalProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  dismiss: () => void;
  busy?: boolean;
  lightbox?: boolean;
};

// Native modal focus management also prevents accidental clicks on controls
// behind the form. Do not allow Escape to interrupt an in-flight submission.
export function ReportModal({title, subtitle, children, dismiss, busy, lightbox}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className={'modal-dialog rf-modal' + (lightbox ? ' rf-lightbox' : '')} aria-labelledby="rf-modal-title"
    aria-describedby="rf-modal-subtitle" onCancel={e => {e.preventDefault(); if (!busy) dismiss();}}>
    <div className="modal-head">
      <div>
        <h2 className="modal-title" id="rf-modal-title">{title}</h2>
        <p className="modal-subtitle" id="rf-modal-subtitle">{subtitle}</p>
      </div>
      <button className="btn btn-ghost btn-sm" type="button" aria-label="Tutup" disabled={busy} onClick={dismiss}>✕</button>
    </div>
    <div className="modal-body">{children}</div>
  </dialog>;
}

type MapProps = {
  district: string;
  category: string;
  status?: string;
  urgency: string;
  picker?: boolean;
};

// Locations are deliberately limited to public district centers. No device
// position, free-text address, or report contents are sent to the tile provider.
export function DistrictPreview({district, category, status, urgency, picker}: MapProps) {
  const canvas = useRef<HTMLDivElement>(null);
  const [iconHost] = useState(() => document.createElement('div'));
  const [missing, setMissing] = useState(false);
  const center = DISTRICT_CENTERS[district] as L.LatLngTuple | undefined;
  const inactive = status === 'ditolak' || status === 'digabung';
  const done = status === 'tuntas';
  const critical = urgency === 'kritis' && !done && !inactive;

  useEffect(() => {
    if (!center) return;
    const map = L.map(canvas.current, {scrollWheelZoom: false}).setView(center, 13);
    setMissing(false);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    const missingTile = () => setMissing(true);
    tiles.on('tileerror', missingTile).addTo(map);
    L.marker(center, {
      title: 'Pusat ' + district,
      alt: 'Pusat ' + district, keyboard: false, interactive: false,
      icon: L.divIcon({ className: '', html: iconHost, iconSize: [32, 32], iconAnchor: [16, 30] }),
    }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(canvas.current);
    return () => { observer.disconnect(); tiles.off('tileerror', missingTile); map.remove(); };
  }, [center, iconHost, district]);

  return <div className={picker ? 'wiz-map-frame rf-map' : 'rf-location-map rf-map'}>
    {center ? <>
      <div id={picker ? 'picker-map' : 'detail-map'} ref={canvas} aria-label={'Peta pusat ' + district}/>
      {createPortal(<div className="civ-pin-wrap" aria-hidden="true">
        {critical && <span className="civ-pin-pulse"/>}
        <div className={'civ-pin civ-pin-' + (inactive ? 'muted' : category) + (critical ? ' civ-pin-critical' : '')}>
          <span className="civ-pin-inner"><CategoryIcon category={category} size={13}/></span>
        </div>
        {done ? <span className="civ-pin-done-mark">✓</span> : critical && <span className="civ-pin-crit-mark">!</span>}
      </div>, iconHost)}
      {missing && <span className="rf-map-unavailable">Sebagian peta tidak tersedia.</span>}
    </> : <p className="field-hint">Pilih kecamatan untuk melihat peta wilayah.</p>}
  </div>;
}
