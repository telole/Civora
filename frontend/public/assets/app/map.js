"use strict";
  function destroyMaps() {
    activeMaps.forEach((m) => {
      try { m.remove(); } catch (_) {}
    });
    activeMaps = [];
  }

  function createLeafletMap(containerId, center, zoom, layerMode) {
    if (typeof window.L === "undefined") return null;
    const el = document.getElementById(containerId);
    if (!el) return null;
    const map = window.L.map(el, { zoomControl: true }).setView(center, zoom);
    const tileUrl =
      layerMode === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    const tileAttr = layerMode === "satellite" ? "&copy; Esri" : "&copy; OpenStreetMap";
    window.L.tileLayer(tileUrl, { attribution: tileAttr, maxZoom: 19 }).addTo(map);
    activeMaps.push(map);
    setTimeout(() => {
      try { map.invalidateSize(); } catch (_) {}
    }, 100);
    return map;
  }

  function categoryPinIconSvg(catId) {
    const c = 'width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    switch (catId) {
      case "jalan":
        return `<svg ${c}><path d="M4 19 8 5"/><path d="M20 19 16 5"/><path d="M12 6v3"/><path d="M12 13v4"/></svg>`;
      case "drainase":
        return `<svg ${c}><path d="M12 2.7 6.3 10.6a7 7 0 1 0 11.4 0L12 2.7z"/></svg>`;
      case "lampu":
        return `<svg ${c}><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>`;
      case "lingkungan":
        return `<svg ${c}><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
      default:
        return `<svg ${c}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 21v-5h6v5"/></svg>`;
    }
  }

  function createPinIcon(reportOrOpts, isReferenceOnly) {
    const opts = typeof reportOrOpts === "string"
      ? { category: "fasilitas", status: reportOrOpts, urgency: "normal" }
      : (reportOrOpts || { category: "fasilitas", status: "diterima", urgency: "normal" });

    const catObj = getCategory(opts.category);
    const isInactive = opts.status === "ditolak" || opts.status === "digabung";
    const isTuntas = opts.status === "tuntas";
    const isCriticalActive = !isReferenceOnly && opts.urgency === "kritis" && !isTuntas && !isInactive;
    const pinClass = isInactive ? "civ-pin-muted" : catObj.pinClass;
    const refClass = isReferenceOnly ? " civ-pin-ref" : "";
    const critClass = isCriticalActive ? " civ-pin-critical" : "";

    const doneHtml = isTuntas
      ? `<span class="civ-pin-done-mark" aria-hidden="true"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>`
      : isCriticalActive
      ? `<span class="civ-pin-crit-mark" aria-hidden="true">!</span>`
      : "";
    const pulseHtml = isCriticalActive ? `<span class="civ-pin-pulse" aria-hidden="true"></span>` : "";

    return window.L.divIcon({
      className: "",
      html: `<div class="civ-pin-wrap">${pulseHtml}<div class="civ-pin ${pinClass}${refClass}${critClass}"><span class="civ-pin-inner">${categoryPinIconSvg(opts.category)}</span></div>${doneHtml}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 30],
      popupAnchor: [0, -30]
    });
  }

  /* ---------- Dynamic Urgency + Density Thermal Heatmap Layer ---------- */
  function getReportHeatWeight(r) {
    if (!r || r.status === "ditolak" || r.status === "digabung") return 0;
    if (r.status === "tuntas") return 0.18;
    const base = r.urgency === "kritis" ? 1.0 : r.urgency === "tinggi" ? 0.62 : 0.34;
    const boost = (r.isOverdue || r.escalatedToAdmin) ? 0.16 : 0;
    return Math.min(1.0, base + boost);
  }

  let heatPaletteCache = null;
  function getHeatPalette() {
    if (heatPaletteCache) return heatPaletteCache;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 1;
    const ctx = c.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, "rgba(34, 197, 94, 0)");
    grad.addColorStop(0.22, "rgba(34, 197, 94, 0.72)");
    grad.addColorStop(0.45, "rgba(163, 230, 53, 0.84)");
    grad.addColorStop(0.65, "rgba(250, 204, 21, 0.90)");
    grad.addColorStop(0.82, "rgba(249, 115, 22, 0.94)");
    grad.addColorStop(1.0, "rgba(220, 38, 38, 0.98)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 1);
    heatPaletteCache = ctx.getImageData(0, 0, 256, 1).data;
    return heatPaletteCache;
  }

  function addReportHeatmapLayer(map, reports) {
    if (!map || !window.L) return null;
    const palette = getHeatPalette();
    const HeatLayer = window.L.Layer.extend({
      onAdd(m) {
        this._map = m;
        this._canvas = window.L.DomUtil.create("canvas", "civ-heat-canvas leaflet-zoom-animated");
        this._canvas.style.pointerEvents = "none";
        m.getPanes().overlayPane.appendChild(this._canvas);
        m.on("moveend zoomend resize viewreset", this._draw, this);
        this._draw();
      },
      onRemove(m) {
        m.off("moveend zoomend resize viewreset", this._draw, this);
        if (this._canvas && this._canvas.parentNode) this._canvas.parentNode.removeChild(this._canvas);
      },
      _draw() {
        const m = this._map;
        const size = m.getSize();
        if (!size.x || !size.y) return;
        const topLeft = m.containerPointToLayerPoint([0, 0]);
        window.L.DomUtil.setPosition(this._canvas, topLeft);
        this._canvas.width = size.x;
        this._canvas.height = size.y;

        const ctx = this._canvas.getContext("2d", { willReadFrequently: true });
        ctx.clearRect(0, 0, size.x, size.y);

        const zoom = m.getZoom();
        const radius = Math.max(30, Math.min(78, Math.round((zoom - 8) * 12)));

        // Additive radial intensity per report (scales with urgency & cluster count)
        reports.forEach((r) => {
          const w = getReportHeatWeight(r);
          if (w <= 0) return;
          const pt = m.latLngToContainerPoint([r.lat, r.lng]);
          if (pt.x < -radius || pt.y < -radius || pt.x > size.x + radius || pt.y > size.y + radius) return;
          const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius);
          g.addColorStop(0, `rgba(0, 0, 0, ${Math.min(0.95, w * 0.82)})`);
          g.addColorStop(0.45, `rgba(0, 0, 0, ${Math.min(0.75, w * 0.45)})`);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
          ctx.fill();
        });

        const img = ctx.getImageData(0, 0, size.x, size.y);
        const px = img.data;
        for (let i = 0; i < px.length; i += 4) {
          const a = px[i + 3];
          if (a > 6) {
            const idx = Math.min(255, a) * 4;
            px[i] = palette[idx];
            px[i + 1] = palette[idx + 1];
            px[i + 2] = palette[idx + 2];
            px[i + 3] = Math.round((palette[idx + 3] * Math.min(255, a * 1.15)) / 255);
          } else {
            px[i + 3] = 0;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
    });
    const layer = new HeatLayer();
    layer.addTo(map);
    return layer;
  }

