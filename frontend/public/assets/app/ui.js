"use strict";
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCategory(catId) {
    return DATA.CATEGORIES.find((c) => c.id === catId) || DATA.CATEGORIES[0];
  }

  function getCategoryLabel(catId) {
    return getCategory(catId).label;
  }

  function getCategoryColor(catId) {
    return getCategory(catId).color || "#12355B";
  }

  function getCategoryIcon(catId, size = 16) {
    const s = Number(size) || 16;
    const base = `width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"`;
    if (catId === "jalan") return `<svg ${base}><path d="M5 20 8 4M19 20l-3-16M12 6v3M12 13v4"/></svg>`;
    if (catId === "drainase") return `<svg ${base}><path d="M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z"/></svg>`;
    if (catId === "lampu" || catId === "pju") return `<svg ${base}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11.2V16h6v-1.8A6 6 0 0 0 12 3Z"/></svg>`;
    if (catId === "lingkungan") return `<svg ${base}><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
    return `<svg ${base}><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>`;
  }

  function renderCategoryTag(catId) {
    const c = getCategory(catId);
    return `<span class="cat-tag"><span class="cat-dot" style="background:${c.color};" aria-hidden="true"></span><span>${esc(c.label)}</span></span>`;
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function statusIconSvg(key) {
    const common = 'width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    switch (key) {
      case "diterima":
        return `<svg ${common}><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`;
      case "diverifikasi":
        return `<svg ${common}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`;
      case "ditindaklanjuti":
        return `<svg ${common}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
      case "tuntas":
        return `<svg ${common}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
      case "digabung":
        return `<svg ${common}><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/></svg>`;
      case "dialihkan":
        return `<svg ${common}><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>`;
      case "ditolak":
        return `<svg ${common}><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
      case "dibuka_kembali":
        return `<svg ${common}><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`;
      default:
        return `<svg ${common}><circle cx="12" cy="12" r="8"/></svg>`;
    }
  }

  function renderStatusBadge(statusKey) {
    const meta = DATA.STATUS_META[statusKey] || DATA.STATUS_META.diterima;
    return `<span class="badge ${meta.badgeClass}">${statusIconSvg(meta.key)}<span>${esc(meta.label)}</span></span>`;
  }

  const URG_WARN_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;

  function sortReportsByPriority(list) {
    const urgRank = (u) => {
      const k = String(u || "normal").toLowerCase();
      return k === "kritis" ? 3 : k === "tinggi" ? 2 : 1;
    };
    const isActive = (r) => !["tuntas", "ditolak", "digabung"].includes(String(r.status || "").toLowerCase());
    return (list || []).slice().sort((a, b) => {
      const aAct = isActive(a) ? 1 : 0;
      const bAct = isActive(b) ? 1 : 0;
      if (aAct !== bAct) return bAct - aAct;
      if (aAct === 1) {
        const diff = urgRank(b.urgency) - urgRank(a.urgency);
        if (diff !== 0) return diff;
      }
      return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
    });
  }

  function renderUrgencyBadge(urgency) {
    const u = String(urgency || "normal").toLowerCase();
    const lvl = u === "kritis" ? 3 : u === "tinggi" ? 2 : 1;
    const lbl = u === "kritis" ? "Kritis" : u === "tinggi" ? "Tinggi" : "Normal";
    const cls = u === "kritis" ? "is-kritis" : u === "tinggi" ? "is-tinggi" : "";
    const icon = u === "kritis" ? URG_WARN_SVG : "";
    return `<span class="urg-meter ${cls}" aria-label="Tingkat urgensi ${lbl}">${icon}<span>${lbl}</span><span class="urg-bars" aria-hidden="true"><i class="${lvl >= 1 ? "is-on" : ""}"></i><i class="${lvl >= 2 ? "is-on" : ""}"></i><i class="${lvl >= 3 ? "is-on" : ""}"></i></span></span>`;
  }

  function renderDraftRecoveryStrip() {
    const draft = loadDraft();
    if (!draft) return "";
    return `
      <div class="banner banner-warning" style="margin-bottom:16px;">
        <div>
          <strong>Anda memiliki draf laporan yang belum dikirim:</strong>
          "${esc((draft.title || draft.description || "Laporan baru").slice(0, 64))}" (${esc(draft.district || "Kota Semarang")})
        </div>
        <div style="display:flex; gap:8px;">
          <a href="#lapor" class="btn btn-primary btn-sm">Lanjutkan Draf</a>
        </div>
      </div>
    `;
  }

  function showToast(message) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    while (region.children.length >= 2) {
      region.firstElementChild.remove();
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ---------- Accessible Field Error & Live Relative Time ---------- */
  function setFieldError(inputEl, errEl, message) {
    if (errEl) {
      errEl.setAttribute("role", "alert");
      errEl.textContent = message || "";
      errEl.hidden = !message;
    }
    if (inputEl) {
      if (message) {
        inputEl.setAttribute("aria-invalid", "true");
        if (errEl && errEl.id) inputEl.setAttribute("aria-describedby", errEl.id);
      } else {
        inputEl.removeAttribute("aria-invalid");
      }
    }
  }

  function formatRelativeTime(dateStr) {
    if (!dateStr) return "";
    const parsed = new Date(String(dateStr).replace(" ", "T"));
    if (Number.isNaN(parsed.getTime())) return String(dateStr);
    const diffSec = Math.floor((Date.now() - parsed.getTime()) / 1000);
    if (diffSec < 45) return "Baru saja";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return `${diffDay} hari lalu`;
    return String(dateStr).split(" ")[0];
  }

  function renderRelativeTime(dateStr) {
    const rel = formatRelativeTime(dateStr);
    return `<time class="rel-time tabular" datetime="${esc(dateStr)}" title="${esc(dateStr)}">${esc(rel)}</time>`;
  }

  function refreshRelativeTimes() {
    document.querySelectorAll("time.rel-time[datetime]").forEach((el) => {
      el.textContent = formatRelativeTime(el.getAttribute("datetime"));
    });
  }

  setInterval(refreshRelativeTimes, 30000);

  // Offline / online edge-state indicator
  function syncOfflineBar() {
    let bar = document.getElementById("civ-offline-bar");
    if (navigator.onLine === false) {
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "civ-offline-bar";
        bar.className = "civ-offline-bar";
        bar.setAttribute("role", "status");
        bar.textContent = "Koneksi terputus — Anda tetap dapat membaca halaman ini, dan draf laporan otomatis tersimpan di perangkat.";
        document.body.prepend(bar);
      }
    } else if (bar) {
      bar.remove();
    }
  }
  window.addEventListener("offline", syncOfflineBar);
  window.addEventListener("online", syncOfflineBar);

  /* ---------- Shared Accessible Confirmation Modal ---------- */
  function openConfirmModal(opts) {
    const {
      title = "Konfirmasi Tindakan",
      subtitle = "Pastikan tindakan ini sudah sesuai sebelum dilanjutkan.",
      message = "",
      detailLabel = "",
      detailText = "",
      confirmLabel = "Ya, Lanjutkan",
      confirmClass = "btn-primary",
      requireReason = false,
      reasonLabel = "Catatan / Alasan (Wajib)",
      reasonPlaceholder = "Contoh: Data sudah diperiksa ulang oleh petugas.",
      onConfirm
    } = opts || {};

    openModal(
      title,
      subtitle,
      `
        <form id="civora-confirm-form" class="field" style="gap:12px;" novalidate>
          ${message ? `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0;">${esc(message)}</p>` : ""}
          ${
            detailText
              ? `<div style="background:var(--surface-panel); border:1px solid var(--border); border-radius:6px; padding:10px 12px; font-size:var(--text-xs);">
                   ${detailLabel ? `<strong style="display:block; color:var(--ink-900); margin-bottom:2px;">${esc(detailLabel)}</strong>` : ""}
                   <span style="color:var(--ink-700);">${esc(detailText)}</span>
                 </div>`
              : ""
          }
          ${
            requireReason
              ? `<div class="field">
                   <label class="field-label" for="confirm-reason">${esc(reasonLabel)}</label>
                   <textarea class="textarea" id="confirm-reason" required maxlength="300" style="min-height:80px;" placeholder="${esc(reasonPlaceholder)}"></textarea>
                   <span class="field-error" id="confirm-err" hidden></span>
                 </div>`
              : ""
          }
          <div style="display:flex; gap:8px; justify-content:flex-end; border-top:1px solid var(--border-hairline); padding-top:10px;">
            <button type="button" class="btn btn-outline" id="confirm-cancel">Batal</button>
            <button type="submit" class="btn ${esc(confirmClass)}" id="confirm-ok">${esc(confirmLabel)}</button>
          </div>
        </form>
      `,
      (root) => {
        root.querySelector("#confirm-cancel").addEventListener("click", closeModal);
        root.querySelector("#civora-confirm-form").addEventListener("submit", (e) => {
          e.preventDefault();
          let reason = "";
          if (requireReason) {
            const ta = root.querySelector("#confirm-reason");
            const err = root.querySelector("#confirm-err");
            reason = (ta.value || "").trim();
            if (reason.length < 5) {
              setFieldError(ta, err, "Tuliskan alasan minimal 5 karakter sebelum melanjutkan.");
              ta.focus();
              return;
            }
            setFieldError(ta, err, "");
          }
          closeModal();
          if (typeof onConfirm === "function") onConfirm(reason);
        });
      }
    );
  }

  /* ---------- 2-Step WhatsApp Group Onboarding Modal (Shared) ---------- */
  function openWaGroupJoinModal(opts) {
    const {
      already = false,
      entityLabel = "kegiatan",
      title = "",
      subtitle = "",
      description = "",
      photo = "",
      waUrl = "https://chat.whatsapp.com/CivoraSemarangKoordinasi",
      groupName = "Grup Koordinasi Warga",
      statsText = "",
      onJoin,
      onLeave
    } = opts || {};

    if (already) {
      openModal(
        `Status Keikutsertaan ${entityLabel}`,
        subtitle,
        `
          <div class="field" style="gap:12px;">
            ${photo ? `<img src="${esc(photo)}" alt="${esc(title)}" style="width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:8px;" />` : ""}
            <div>
              <strong style="display:block; font-size:var(--text-base); color:var(--ink-900); margin-bottom:4px;">${esc(title)}</strong>
              ${description ? `<p style="font-size:var(--text-sm); color:var(--ink-700); margin:0;">${esc(description)}</p>` : ""}
            </div>
            <div class="wa-step-box is-done">
              <strong style="display:block; font-size:var(--text-xs); color:#0E5C57; margin-bottom:6px;">&#10003; Anda sudah terdaftar pada ${esc(entityLabel.toLowerCase())} ini</strong>
              <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn wa-btn btn-sm">Buka Kembali Grup WhatsApp &#8599;</a>
            </div>
            <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; border-top:1px solid var(--border-hairline); padding-top:10px;">
              <button type="button" class="btn btn-outline" id="wa-close">Tutup</button>
              <button type="button" class="btn btn-danger-solid" id="wa-leave">Batalkan / Keluar</button>
            </div>
          </div>
        `,
        (root) => {
          root.querySelector("#wa-close").addEventListener("click", closeModal);
          root.querySelector("#wa-leave").addEventListener("click", () => {
            closeModal();
            if (typeof onLeave === "function") onLeave();
          });
        }
      );
      return;
    }

    let openedWa = false;
    openModal(
      `Gabung ${entityLabel} via Grup WhatsApp`,
      "Untuk mencegah pendaftaran acak, warga wajib masuk grup WhatsApp koordinasi terlebih dahulu sebelum konfirmasi bergabung.",
      `
        <form id="wa-join-form" class="field" style="gap:12px;" novalidate>
          ${photo ? `<img src="${esc(photo)}" alt="${esc(title)}" style="width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:8px;" />` : ""}
          <div>
            <strong style="display:block; font-size:var(--text-base); color:var(--ink-900); margin-bottom:2px;">${esc(title)}</strong>
            ${subtitle ? `<div class="tag-subtle" style="margin-bottom:4px;">${esc(subtitle)}</div>` : ""}
            ${description ? `<p style="font-size:var(--text-xs); color:var(--ink-700); margin:0;">${esc(description)}</p>` : ""}
            ${statsText ? `<div class="tag-subtle" style="margin-top:4px;">${esc(statsText)}</div>` : ""}
          </div>

          <div class="wa-step-box">
            <span class="wa-step-kicker">Langkah 1 &middot; Wajib</span>
            <strong>Masuk Grup WhatsApp Koordinasi</strong>
            <p>Buka tautan grup di bawah ini untuk perkenalan singkat, cek titik kumpul, dan konfirmasi ke koordinator.</p>
            <div class="wa-link-preview">${esc(waUrl)}</div>
            <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn wa-btn" id="wa-open-link">
              Buka Grup WhatsApp (${esc(groupName)}) &#8599;
            </a>
            <span class="wa-opened-pill" id="wa-opened-status" hidden>&#10003; Tautan Grup WhatsApp sudah dibuka</span>
          </div>

          <div class="wa-step-box">
            <span class="wa-step-kicker">Langkah 2 &middot; Konfirmasi</span>
            <label style="display:flex; align-items:flex-start; gap:8px; font-size:var(--text-xs); color:var(--ink-900); cursor:pointer;">
              <input type="checkbox" id="wa-joined-check" style="margin-top:2px;" />
              <span>Saya sudah masuk ke grup WhatsApp koordinasi di atas dan siap mengikuti jadwal kegiatan.</span>
            </label>
            <span class="field-error" id="wa-err" hidden></span>
          </div>

          <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; border-top:1px solid var(--border-hairline); padding-top:10px;">
            <button type="button" class="btn btn-outline" id="wa-cancel">Batal</button>
            <button type="submit" class="btn btn-primary" id="wa-confirm-btn" disabled>Konfirmasi Gabung</button>
          </div>
        </form>
      `,
      (root) => {
        const waLink = root.querySelector("#wa-open-link");
        const statusPill = root.querySelector("#wa-opened-status");
        const chk = root.querySelector("#wa-joined-check");
        const submitBtn = root.querySelector("#wa-confirm-btn");
        const err = root.querySelector("#wa-err");

        const syncBtn = () => {
          submitBtn.disabled = !(openedWa && chk.checked);
        };

        waLink.addEventListener("click", () => {
          openedWa = true;
          statusPill.hidden = false;
          setFieldError(chk, err, "");
          syncBtn();
        });

        chk.addEventListener("change", () => {
          if (chk.checked && !openedWa) {
            setFieldError(chk, err, "Buka tautan Grup WhatsApp pada Langkah 1 terlebih dahulu sebelum mencentang konfirmasi.");
            chk.checked = false;
          } else {
            setFieldError(chk, err, "");
          }
          syncBtn();
        });

        root.querySelector("#wa-cancel").addEventListener("click", closeModal);
        root.querySelector("#wa-join-form").addEventListener("submit", (e) => {
          e.preventDefault();
          if (!openedWa) {
            setFieldError(chk, err, "Silakan klik Buka Grup WhatsApp pada Langkah 1 terlebih dahulu.");
            return;
          }
          if (!chk.checked) {
            setFieldError(chk, err, "Centang konfirmasi bahwa Anda sudah masuk grup WhatsApp.");
            return;
          }
          closeModal();
          if (typeof onJoin === "function") onJoin();
        });
      }
    );
  }

  /* ---------- Anti-Spam Content Flagging Modal (Shared) ---------- */
  const FLAG_COOLDOWN_MS = 5000;
  let lastFlagSentAt = 0;

  const FLAG_REASONS = [
    "Spam, promosi, atau aktivitas bot",
    "Informasi palsu atau menyesatkan",
    "Ujaran kebencian, SARA, atau serangan pribadi",
    "Memuat data pribadi (NIK, nomor HP, alamat rumah)",
    "Di luar konteks layanan publik & wilayah",
    "Lainnya (wajib jelaskan)"
  ];

  function openFlagContentModal(opts) {
    const {
      title = "Laporkan Konten ke Moderator",
      subtitle = "Pilih alasan yang jelas agar laporan tidak dianggap spam.",
      subjectLabel = "Konten",
      subjectText = "",
      onConfirm
    } = opts || {};

    const remain = lastFlagSentAt + FLAG_COOLDOWN_MS - Date.now();
    if (remain > 0) {
      showToast(`Tunggu ${Math.ceil(remain / 1000)} detik sebelum mengirim laporan konten berikutnya.`);
      return;
    }

    requireLoginOrRun("melaporkan konten untuk moderasi", () => {
      openModal(
        title,
        subtitle,
        `
          <form id="flag-anti-spam-form" class="field" style="gap:12px;" novalidate>
            <div style="background:var(--surface-panel); border:1px solid var(--border); padding:10px 12px; border-radius:3px; font-size:var(--text-xs);">
              <strong style="display:block; color:var(--ink-900); margin-bottom:2px;">${esc(subjectLabel)}</strong>
              <span style="color:var(--ink-700);">${esc(subjectText)}</span>
            </div>

            <div class="field">
              <span class="field-label">Alasan Pelaporan (Wajib)</span>
              <div style="display:grid; gap:6px;">
                ${FLAG_REASONS.map(
                  (reason, idx) => `
                  <label style="display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border:1px solid var(--border); border-radius:3px; cursor:pointer; font-size:var(--text-xs); color:var(--ink-900); background:#fff;">
                    <input type="radio" name="flag-reason" value="${esc(reason)}" ${idx === 0 ? "" : ""} style="margin-top:2px;" />
                    <span>${esc(reason)}</span>
                  </label>`
                ).join("")}
              </div>
            </div>

            <div class="field">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <label class="field-label" for="flag-detail">Penjelasan Tambahan</label>
                <span class="tag-subtle tabular" id="flag-detail-count">0/300</span>
              </div>
              <textarea class="textarea" id="flag-detail" maxlength="300" style="min-height:80px;" placeholder="Contoh: Komentar mencantumkan nomor pribadi warga. (wajib min. 12 karakter jika memilih 'Lainnya')."></textarea>
            </div>

            <div class="msw-honeypot" aria-hidden="true">
              <label for="flag-hp">Kosongkan kolom ini</label>
              <input type="text" id="flag-hp" name="flag_hp" tabindex="-1" autocomplete="off" />
            </div>

            <label style="display:flex; align-items:flex-start; gap:8px; font-size:var(--text-xs); color:var(--ink-700); cursor:pointer;">
              <input type="checkbox" id="flag-pledge" style="margin-top:2px;" />
              <span>Saya melaporkan dengan itikad baik. Laporan palsu berulang dapat ditindak oleh Moderator.</span>
            </label>

            <span class="field-error" id="flag-err" hidden></span>

            <div style="display:flex; gap:8px; justify-content:flex-end; border-top:1px solid var(--border-hairline); padding-top:10px;">
              <button type="button" class="btn btn-outline" id="flag-cancel">Batal</button>
              <button type="submit" class="btn btn-danger-solid" id="flag-submit">Kirim ke Moderasi</button>
            </div>
          </form>
        `,
        (root) => {
          const err = root.querySelector("#flag-err");
          const detailEl = root.querySelector("#flag-detail");
          const countEl = root.querySelector("#flag-detail-count");
          const showErr = (m) => { err.textContent = m; err.hidden = !m; };

          detailEl.addEventListener("input", () => {
            countEl.textContent = `${detailEl.value.length}/300`;
            if (!err.hidden) showErr("");
          });
          root.querySelector("#flag-cancel").addEventListener("click", closeModal);
          root.querySelector("#flag-anti-spam-form").addEventListener("submit", (e) => {
            e.preventDefault();
            showErr("");
            if ((root.querySelector("#flag-hp").value || "").trim()) {
              showErr("Pengiriman ditolak oleh perlindungan anti-spam.");
              return;
            }
            const waitLeft = lastFlagSentAt + FLAG_COOLDOWN_MS - Date.now();
            if (waitLeft > 0) {
              showErr(`Tunggu ${Math.ceil(waitLeft / 1000)} detik sebelum mengirim laporan lagi.`);
              return;
            }
            const picked = root.querySelector('input[name="flag-reason"]:checked');
            if (!picked) {
              showErr("Pilih satu alasan pelaporan terlebih dahulu.");
              return;
            }
            const reason = picked.value;
            const detail = detailEl.value.trim();
            if (reason.startsWith("Lainnya") && detail.length < 12) {
              showErr("Untuk alasan 'Lainnya', wajib tulis penjelasan minimal 12 karakter.");
              detailEl.focus();
              return;
            }
            if (!root.querySelector("#flag-pledge").checked) {
              showErr("Centang pernyataan itikad baik sebelum mengirim ke Moderator.");
              return;
            }
            lastFlagSentAt = Date.now();
            if (typeof onConfirm === "function") onConfirm({ reason, detail });
            closeModal();
          });
        }
      );
    });
  }

  /* ---------- Accessible Native Modal (<dialog closedby="any"> + Fallback) ---------- */
  const modalEl = document.getElementById("civora-modal");
  const modalTitleEl = document.getElementById("modal-title");
  const modalSubtitleEl = document.getElementById("modal-subtitle");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  function openModal(title, subtitle, htmlContent, onBind) {
    modalTitleEl.textContent = title;
    modalSubtitleEl.textContent = subtitle || "";
    modalBodyEl.innerHTML = htmlContent;
    // Only initialize a newly mounted demo dialog. A cleared field stays empty.
    const examples = {
      "top-title": "Usulan jadwal kerja bakti saluran RW 02",
      "top-body": "Daun kering menutup saluran dekat taman. Bagaimana kalau kita membersihkannya bersama pada Minggu pagi?",
      "pw-old": "civora2026", "pw-new": "ContohDemo2027", "sec-otp": "123456",
      "flag-detail": "Komentar memuat nomor pribadi warga."
    };
    for (const field of modalBodyEl.querySelectorAll("textarea, input[id]")) {
      if (!field.value && Object.hasOwn(examples, field.id)) field.value = examples[field.id];
      if (!field.value && field.tagName === "TEXTAREA" && field.placeholder.startsWith("Contoh: "))
        field.value = field.placeholder.slice(8);
    }
    if (!modalEl.open) modalEl.showModal();
    if (typeof onBind === "function") onBind(modalBodyEl);
  }

  function closeModal() {
    if (modalEl && modalEl.open) {
      modalEl.returnValue = "";
      modalEl.close();
    }
    if (modalBodyEl) modalBodyEl.innerHTML = "";
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalEl && !("closedBy" in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = modalEl.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    modalEl.addEventListener("pointerdown", (e) => { pressedOutside = isOutside(e); });
    modalEl.addEventListener("pointerup", (e) => { if (pressedOutside && isOutside(e)) closeModal(); });
  }

  /* ---------- EXIF Strip & Client-Side Photo Compression (max 1600px JPEG 0.8) ---------- */
  async function stripExifAndCompress(file) {
    if (!file || !/^image\//i.test(file.type || "")) {
      throw new Error("Format file tidak didukung. Gunakan foto JPG atau PNG.");
    }
    const maxDim = 1600;
    const drawToDataUrl = (source, srcW, srcH) =>
      new Promise((resolve, reject) => {
        let w = srcW;
        let h = srcH;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(source, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(canvas.toDataURL("image/jpeg", 0.8));
              return;
            }
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(new Error("Gagal memproses hasil kompresi foto."));
            r.readAsDataURL(blob);
          },
          "image/jpeg",
          0.8
        );
      });

    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        const url = await drawToDataUrl(bitmap, bitmap.width, bitmap.height);
        if (bitmap.close) bitmap.close();
        return url;
      } catch (_) {
        // fallback to FileReader + Image below
      }
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar. Pilih file JPG atau PNG lain."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Format file tidak didukung. Gunakan foto JPG atau PNG."));
        img.onload = () => {
          drawToDataUrl(img, img.width, img.height).then(resolve, reject);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Lightweight OTP Login ---------- */
  function requireLoginOrRun(actionLabel, callback) {
    if (state.currentRole !== "guest") {
      callback();
      return;
    }
    ui.pendingActionAfterOtp = callback;
    openModal(
      "Verifikasi Nomor HP (OTP)",
      `Diperlukan akun warga ringan untuk ${actionLabel}. Nama dan nomor HP tidak ditampilkan ke publik.`,
      `
        <form id="otp-form" class="field" style="gap: 14px;" novalidate>
          <div class="field">
            <label class="field-label" for="otp-phone">Nomor HP Aktif (SMS / WhatsApp)</label>
            <input class="input" id="otp-phone" type="tel" value="0812-3456-4410" autocomplete="tel" autofocus required />
            <span class="field-hint">Dipakai untuk pemberitahuan status laporan dan mencegah laporan spam.</span>
          </div>
          <div class="field">
            <label class="field-label" for="otp-code">Kode OTP 6 Digit (Simulasi: 123456)</label>
            <input class="input tabular" id="otp-code" type="text" inputmode="numeric" value="123456" maxlength="6" required />
            <span class="field-error" id="otp-err" hidden></span>
          </div>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button type="button" class="btn btn-outline" id="otp-cancel">Batal</button>
            <button type="submit" class="btn btn-primary">Verifikasi &amp; Lanjutkan</button>
          </div>
        </form>
      `,
      (root) => {
        root.querySelector("#otp-cancel").addEventListener("click", () => {
          ui.pendingActionAfterOtp = null;
          closeModal();
        });
        root.querySelector("#otp-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const code = root.querySelector("#otp-code").value.trim();
          const errEl = root.querySelector("#otp-err");
          if (code.length < 4) {
            errEl.textContent = "Masukkan minimal 4 digit kode OTP untuk melanjutkan.";
            errEl.hidden = false;
            return;
          }
          state.currentRole = "warga";
          saveState();
          updateChrome();
          closeModal();
          showToast("Verifikasi berhasil. Sesi aktif sebagai Warga Semarang.");
          const cb = ui.pendingActionAfterOtp;
          ui.pendingActionAfterOtp = null;
          if (typeof cb === "function") cb();
        });
      }
    );
  }

  /* ---------- 8-Status Workflow & Role SoD Engine ---------- */
