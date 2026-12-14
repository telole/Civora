import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const INTRO_MARK = 'assets/img/civora-cpin-3d.jpg';
const SEEN = 'civora_live_intro_seen';

// The original curtain and C-pin hand-off, limited to the presentation
// layer. This component does not import any demo script, account or data.
export function Intro({ active }: { active: boolean }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const from = useRef<HTMLDivElement>(null);
  const cleanup = useRef<(() => void) | undefined>(undefined);

  const finish = useCallback(() => {
    cleanup.current?.();
    setShow(false);
  }, []);

  useLayoutEffect(() => {
    if (!active) {
      setShow(false);
      return;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    try {
      if (sessionStorage.getItem(SEEN) === '1') return;
      sessionStorage.setItem(SEEN, '1');
    } catch {
      // The animation remains skippable if storage is blocked.
    }

    const timers: number[] = [];
    const hero = document.querySelector<HTMLElement>('.drb-hero-visual');
    let flyer: HTMLDivElement | undefined;
    let flight: Animation | undefined;
    const releaseHero = () => {
      flight?.cancel();
      flyer?.remove();
      flyer = undefined;
      hero?.classList.remove('is-awaiting-intro');
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    const onMotion = () => { if (motion.matches) finish(); };
    const release = () => {
      timers.forEach(timer => window.clearTimeout(timer));
      window.removeEventListener('keydown', onKey);
      motion.removeEventListener('change', onMotion);
      document.documentElement.classList.remove('intro-lock');
      releaseHero();
      cleanup.current = undefined;
    };

    cleanup.current = release;
    document.documentElement.classList.add('intro-lock');
    hero?.classList.add('is-awaiting-intro');
    window.addEventListener('keydown', onKey);
    motion.addEventListener('change', onMotion);
    setOpen(false);
    setShow(true);

    timers.push(window.setTimeout(() => {
      const start = from.current?.getBoundingClientRect();
      const end = hero?.querySelector('.drb-cpin-3d-img')?.getBoundingClientRect();
      setOpen(true);
      if (!start || !end || !start.width || !end.width || !end.height) {
        releaseHero();
        return;
      }
      flyer = document.createElement('div');
      flyer.className = 'cpin-flyer';
      flyer.setAttribute('aria-hidden', 'true');
      Object.assign(flyer.style, {left: end.left + 'px', top: end.top + 'px', width: end.width + 'px', height: end.height + 'px'});
      const pin = document.createElement('img');
      pin.className = 'cpin-single-img';
      pin.alt = '';
      pin.src = INTRO_MARK;
      flyer.append(pin);
      document.body.append(flyer);
      const dx = start.x + start.width / 2 - end.x - end.width / 2;
      const dy = start.y + start.height / 2 - end.y - end.height / 2;
      flight = flyer.animate([
        {transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + start.width / end.width + ')'},
        {transform: 'translate3d(0,0,0) scale(1)'},
      ], {duration: 1050, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both'});
      timers.push(window.setTimeout(releaseHero, 1090));
    }, 2050));
    timers.push(window.setTimeout(finish, 3450));
    return release;
  }, [active, finish]);

  return <div id="intro" className={'intro-overlay' + (open ? ' is-open is-handoff' : '')} aria-label="Animasi pembuka CIVORA" hidden={!show}>
    <button type="button" className="skip-link intro-skip-btn" onClick={finish}>Lewati animasi pembuka</button>
    <div className="curtain l" aria-hidden="true" />
    <div className="curtain r" aria-hidden="true" />
    <div className="intro-stage">
      <div className="intro-brand">
        <div ref={from} className="intro-mark intro-mark-3d" aria-hidden="true"><img src={INTRO_MARK} alt="" className="intro-cpin-3d" decoding="sync" /></div>
        <p className="intro-word" aria-hidden="true">{Array.from('civora', letter => <span key={letter}>{letter}</span>)}</p>
      </div>
      <p className="intro-tag">Layanan Publik · Peta Laporan · Musyawarah Warga</p>
    </div>
    <div className="intro-bar" aria-hidden="true"><i /></div>
  </div>;
}
