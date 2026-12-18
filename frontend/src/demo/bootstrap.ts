import { parseHash, renderRoute } from "./router";

export function bootPortal() {
  window.addEventListener("keydown", (e) => {
    const intro = document.getElementById("intro");
    if (e.key === "Escape" && intro && !intro.hidden) {
      finishIntro();
    }
  });

  document.querySelectorAll("[data-scroll-sec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-scroll-sec");
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const demoBtn = document.getElementById("open-demo-mode-btn");
  if (demoBtn) demoBtn.addEventListener("click", openDemoModeModal);

  // Senior-friendly readable text-size toggle (persists across sessions)
  const TEXT_SIZE_KEY = "civora_large_text";
  const applyTextSize = (large) => {
    document.documentElement.classList.toggle("text-lg-mode", large);
    const btn = document.getElementById("text-size-toggle");
    if (btn) {
      btn.setAttribute("aria-pressed", String(large));
      btn.textContent = large ? "A-" : "A+";
      btn.title = large ? "Kembalikan ukuran teks normal" : "Perbesar ukuran teks agar lebih mudah dibaca";
    }
  };
  try { applyTextSize(localStorage.getItem(TEXT_SIZE_KEY) === "1"); } catch (_) {}
  const textSizeBtn = document.getElementById("text-size-toggle");
  if (textSizeBtn) {
    textSizeBtn.addEventListener("click", () => {
      const next = !document.documentElement.classList.contains("text-lg-mode");
      applyTextSize(next);
      try { localStorage.setItem(TEXT_SIZE_KEY, next ? "1" : "0"); } catch (_) {}
      showToast(next ? "Ukuran teks diperbesar agar lebih nyaman dibaca." : "Ukuran teks dikembalikan ke normal.", "info");
    });
  }

  const syncTopbarScroll = () => {
    const tb = document.querySelector(".topbar");
    if (!tb) return;
    tb.classList.toggle("is-scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", syncTopbarScroll, { passive: true });
  window.addEventListener("hashchange", () => {
    renderRoute();
    syncTopbarScroll();
  });
  const start = () => {
    const hasHash = Boolean(window.location.hash && window.location.hash !== "#");
    if (!hasHash) window.location.hash = "#beranda";
    renderRoute();
    syncTopbarScroll();
    if (typeof bootSchemaResetToast !== "undefined" && bootSchemaResetToast) {
      bootSchemaResetToast = false;
      setTimeout(() => showToast("Data demo direset karena struktur diperbarui."), 250);
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      finishIntro();
      openDemoModeModal();
    } else if (parseHash().name === "beranda") {
      playIntroCurtain(false);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
