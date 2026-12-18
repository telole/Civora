"use strict";
/* ==========================================================================
   CIVORA — Intro Curtain with Single-Asset 3D C-Pin FLIP Handoff
   Uses the EXACT SAME civora-cpin-3d.webp in both the flyer and the hero,
   swapping on the exact landing frame so there is ZERO doubling/ghosting,
   ZERO spin, and ZERO wobble.
   ========================================================================== */

  const CPIN_HERO_SRC = "assets/img/civora-cpin-3d.webp";

  (function preloadHeroCpin() {
    const im = new Image();
    im.src = CPIN_HERO_SRC;
    if (im.decode) im.decode().catch(() => {});
  })();

  let introTimers = [];
  let activeFlyer = null;

  function clearIntroFlyer() {
    if (activeFlyer && activeFlyer.parentNode) {
      activeFlyer.parentNode.removeChild(activeFlyer);
    }
    activeFlyer = null;
    const heroVis = document.querySelector(".drb-hero-visual");
    if (heroVis) {
      heroVis.classList.remove("is-awaiting-intro");
    }
  }

  function finishIntro() {
    introTimers.forEach((t) => clearTimeout(t));
    introTimers = [];
    clearIntroFlyer();
    const intro = document.getElementById("intro");
    document.documentElement.classList.remove("intro-lock");
    if (intro) {
      intro.classList.remove("is-open", "is-handoff");
      intro.hidden = true;
    }
    try { sessionStorage.setItem("civora_intro_seen", "1"); } catch (_) {}
  }

  function playIntroCurtain(force) {
    const intro = document.getElementById("intro");
    if (!intro) return;
    if (!force) {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finishIntro();
        return;
      }
      try {
        if (sessionStorage.getItem("civora_intro_seen") === "1") {
          finishIntro();
          return;
        }
      } catch (_) {}
    }

    introTimers.forEach((t) => clearTimeout(t));
    introTimers = [];
    clearIntroFlyer();

    intro.classList.remove("is-open", "is-handoff");
    intro.hidden = false;
    document.documentElement.classList.add("intro-lock");
    const clone = intro.cloneNode(true);
    intro.parentNode.replaceChild(clone, intro);
    const skip = clone.querySelector("#intro-skip-btn");
    if (skip) skip.addEventListener("click", finishIntro);

    // Keep real hero C-Pin completely hidden & still until the exact landing frame
    const heroVis = document.querySelector(".drb-hero-visual");
    if (heroVis) heroVis.classList.add("is-awaiting-intro");

    // 2050ms: Fade wordmark/tagline/bar, instant 1:1 3D C-Pin takeover, open curtains & glide smoothly to hero
    introTimers.push(setTimeout(() => {
      const markEl = clone.querySelector(".intro-mark-3d") || clone.querySelector(".intro-mark");
      const targetImg = document.querySelector(".drb-cpin-3d-img");
      const fromRect = markEl ? markEl.getBoundingClientRect() : null;
      const toRect = targetImg ? targetImg.getBoundingClientRect() : null;

      if (markEl && fromRect && toRect && fromRect.width > 0 && toRect.width > 0 && toRect.height > 0) {
        const flyer = document.createElement("div");
        flyer.className = "cpin-flyer";
        flyer.setAttribute("aria-hidden", "true");
        flyer.style.left = `${toRect.left}px`;
        flyer.style.top = `${toRect.top}px`;
        flyer.style.width = `${toRect.width}px`;
        flyer.style.height = `${toRect.height}px`;
        flyer.innerHTML = `<img src="${CPIN_HERO_SRC}" alt="" class="cpin-single-img" decoding="sync" />`;

        const fromCx = fromRect.left + fromRect.width / 2;
        const fromCy = fromRect.top + fromRect.height / 2;
        const toCx = toRect.left + toRect.width / 2;
        const toCy = toRect.top + toRect.height / 2;
        const startDx = fromCx - toCx;
        const startDy = fromCy - toCy;
        const startScale = fromRect.width / Math.max(1, toRect.width);

        flyer.style.transition = "none";
        flyer.style.transform = `translate3d(${startDx}px, ${startDy}px, 0) scale(${startScale})`;
        flyer.style.opacity = "1";
        document.body.appendChild(flyer);
        activeFlyer = flyer;

        // Instant same-frame swap from intro 3D C-Pin to flyer (zero crossfade, zero size jump)
        clone.classList.add("is-handoff");
        void flyer.offsetWidth;

        // Glide smoothly into exact hero pixel box while curtains part
        requestAnimationFrame(() => {
          clone.classList.add("is-open");
          flyer.style.transition = "transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)";
          flyer.style.transform = "translate3d(0px, 0px, 0) scale(1)";
        });

        // 1090ms: Exact same-frame instant handoff to real hero 3D C-Pin (zero overlap, zero ghosting!)
        introTimers.push(setTimeout(() => {
          requestAnimationFrame(() => {
            const hv = document.querySelector(".drb-hero-visual");
            if (hv) hv.classList.remove("is-awaiting-intro");
            if (activeFlyer === flyer && flyer.parentNode) {
              flyer.parentNode.removeChild(flyer);
            }
            if (activeFlyer === flyer) activeFlyer = null;
          });
        }, 1090));
      } else {
        clone.classList.add("is-handoff");
        clone.classList.add("is-open");
        if (heroVis) heroVis.classList.remove("is-awaiting-intro");
      }
    }, 2050));

    introTimers.push(setTimeout(finishIntro, 3450));
  }
