"use strict";
/* ==========================================================================
   CIVORA Portal Application — State, schemaVersion 9, RBAC Invariants
   8->7 Status Canonical Model ("reopened" = timeline event + reopenCount)
   Mockup client-side only: RBAC/OTP/moderation are simulation, not security.
   ========================================================================== */

  const DATA = window.CIVORA_DATA;
  const SCHEMA_VERSION = 9;
  const DRAFT_VERSION = 9;
  const STATE_KEY = "civora_mockup_state_v9";
  const DRAFT_KEY = "civora_report_draft_v9";
  const LEGACY_STATE_KEYS = ["civora_mockup_state_v6", "civora_mockup_state_v7", "civora_mockup_state_v8"];
  const LEGACY_DRAFT_KEYS = ["civora_report_draft_v6", "civora_report_draft_v7", "civora_report_draft_v8"];
  const SEMARANG_CENTER = [-7.0051, 110.4381];

  const LANDMARKS = [
    { label: "Simpang Lima", lat: -6.9904, lng: 110.4229, district: "Kec. Semarang Tengah", kelurahan: "Karangkidul", address: "Kawasan Simpang Lima, Kel. Karangkidul, Kec. Semarang Tengah" },
    { label: "Jl. Pandanaran", lat: -6.9862, lng: 110.4158, district: "Kec. Semarang Tengah", kelurahan: "Pekunden", address: "Koridor Jl. Pandanaran, Kel. Pekunden, Kec. Semarang Tengah" },
    { label: "Tembalang", lat: -7.0548, lng: 110.4392, district: "Kec. Tembalang", kelurahan: "Tembalang", address: "Kawasan Kampus & Permukiman, Kel. Tembalang, Kec. Tembalang" },
    { label: "Pedurungan", lat: -6.9938, lng: 110.4615, district: "Kec. Pedurungan", kelurahan: "Tlogosari Kulon", address: "Tlogosari Kulon, Kec. Pedurungan" }
  ];

  /* ---------- Exact Haversine Distance (meters) ---------- */
  function distM(a, b) {
    const R = 6371000;
    const rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* ---------- Canonical 7-Status Helpers ---------- */
  const CANONICAL_STATUSES = [
    "Diterima",
    "Diverifikasi",
    "Ditindaklanjuti",
    "Tuntas",
    "Digabung",
    "Dialihkan",
    "Ditolak"
  ];

  const STATUS_KEY_TO_CANONICAL = {
    diterima: "Diterima",
    diverifikasi: "Diverifikasi",
    ditindaklanjuti: "Ditindaklanjuti",
    tuntas: "Tuntas",
    digabung: "Digabung",
    dialihkan: "Dialihkan",
    ditolak: "Ditolak",
    dibuka_kembali: "Diverifikasi"
  };

  function toCanonicalStatus(raw) {
    if (!raw) return "Diterima";
    if (CANONICAL_STATUSES.includes(raw)) return raw;
    return STATUS_KEY_TO_CANONICAL[String(raw).toLowerCase()] || "Diterima";
  }

  function toStatusKey(raw) {
    const c = String(raw || "diterima").toLowerCase().replace(/\s+/g, "_");
    return DATA.STATUS_META[c] ? c : "diterima";
  }

  function getKelurahanList(district) {
    if (!district || district === "all") return [];
    return (DATA.SEMARANG_WILAYAH && DATA.SEMARANG_WILAYAH[district]) ? DATA.SEMARANG_WILAYAH[district] : [];
  }

  function roleToUserId(role) {
    if (!role || role === "guest") return null;
    return DATA.ROLES[role]?.id || null;
  }

  // Demo role is not an identity. Keep the selected principal on ordinary saves/reloads.
  function resolveSession(role, candidate) {
    const known = DATA.ROLES[role] ? role : "guest";
    const id = candidate?.role === known ? candidate.userId : null;
    if (known === "guest") return { role: known, userId: null };
    if (known === "petugas") {
      return { role: known, userId: DATA.PETUGAS_DEMO.find(p => p.id === id)?.id || DATA.ROLES.petugas.id };
    }
    return { role: known, userId: typeof id === "string" && id ? id : roleToUserId(known) };
  }

  let bootSchemaResetToast = false;
  let activeMaps = [];
  let state = loadState();

  const ui = {
    sheetExpanded: false,
    selectedReportId: null,
    motionPaused: false,
    mapLayer: "standard",
    mapDisplayMode: "pins",
    mapShowPins: true,
    mapShowHeat: false,
    mapLayersOpen: false,
    directoryMode: "table",
    mapFilters: { q: "", category: "all", status: "all", urgency: "all", district: "all", kelurahan: "all" },
    serviceFilters: { q: "", type: "all" },
    discussionDistrict: "all",
    akunTab: "default",
    petugasSelectedId: null,
    pendingActionAfterOtp: null,
    returnHash: null,
    sidebarMoreOpen: true
  };

  function seedNotifications() {
    const nowIso = new Date().toISOString();
    return [
      {
        id: "n-w1",
        userId: "warga-1",
        at: nowIso,
        text: "Laporan CVR-001 ditandai Tuntas disertai foto bukti terbuka.",
        link: "#laporan/CVR-001",
        tab: null,
        read: false
      },
      {
        id: "n-w2",
        userId: "warga-1",
        at: nowIso,
        text: "Laporan CVR-007 digabung ke laporan induk CVR-003.",
        link: "#laporan/CVR-007",
        tab: null,
        read: false
      },
      {
        id: "n-k1",
        userId: "komunitas-1",
        at: nowIso,
        text: "Laporan baru CVR-004 menunggu verifikasi awal wilayah Kec. Tembalang.",
        link: "#laporan/CVR-004",
        tab: "verifikasi",
        read: false
      },
      {
        id: "n-p1",
        userId: "petugas-1",
        at: nowIso,
        text: "Tiket CVR-003 (Kritis) masuk antrean [NAMA DINAS A] di Simpang Lima.",
        link: "#laporan/CVR-003",
        tab: "laporan",
        read: false
      },
      {
        id: "n-a1",
        userId: "admin-1",
        at: nowIso,
        text: "Eskalasi: CVR-002 dan CVR-004 memerlukan tinjauan Admin.",
        link: "#tugas",
        tab: "eskalasi",
        read: false
      }
    ];
  }

  /* ---------- State & Draft Persistence (schemaVersion 9) ---------- */
  function addDemoExamples(model) {
    if (model.examplesVersion >= 1) return model;
    // Allocate after existing records, including reports and topics created by the visitor.
    const examples = [
      ["CVR-005", "fasilitas", "Bangku taman mulai goyah", "Dua baut bangku dekat balai warga longgar. Sandarannya bergeser saat digunakan.", "Penataan tempat duduk di taman", "Mari catat bangku yang perlu diperbaiki dan pilih lokasi teduh untuk lansia.", "Saya bisa membantu mendata bangku di sisi timur.", "Pendataan fasilitas taman"],
      ["CVR-006", "drainase", "Genangan di jalur pejalan kaki", "Daun menutup kisi saluran dekat persimpangan. Air menggenangi trotoar setelah hujan.", "Jadwal pemeriksaan saluran Banjarsari", "Bagaimana jika setiap RT memeriksa satu ruas saluran sebelum musim hujan?", "Kami siap membawa penggaruk dan kantong daun.", "Banjarsari bebas genangan"],
      ["CVR-002", "lingkungan", "Sampah kemasan di sekitar halte", "Tempat sampah di sisi halte sudah penuh dan kemasan minuman berserakan.", "Pemilahan sampah di halte Pandanaran", "Kami mengusulkan dua wadah terpisah untuk kemasan dan sampah organik.", "Sebaiknya wadah diberi label yang mudah dibaca dari jauh.", "Jumat bersih di halte Pandanaran"]
    ];
    examples.forEach(([source, category, title, description, topic, body, text, campaign], i) => {
      const {district, kelurahan, address, lat, lng} = DATA.REPORTS.find(r => r.id === source);
      const id = "CVR-" + String(model.reports.length + 1).padStart(3, "0");
      const day = "2026-12-" + (10 + i);
      const at = day + " 08:00";
      const photo = ["prop-community.webp", "prop-green.webp", "svc-waste.webp"][i];
      model.reports.push({
        id, category, title, description, district, kelurahan, address, lat, lng,
        urgency: "normal", status: "diterima", createdAt: at, updatedAt: at,
        reporterId: "warga-" + (i + 2), reporterPublicLabel: "Warga Demo",
        assignedTo: i === 1 ? "[NAMA DINAS B]" : "[NAMA DINAS A]",
        followers: 8 + i, beforePhoto: "assets/img/" + photo, afterPhoto: null,
        transferCount: 0, reopenCount: 0, appealStatus: "none", appealUsed: false,
        verifierId: null, verifiedBy: null, closerId: null, isOverdue: false, escalatedToAdmin: false,
        timeline: [{at, status: "diterima", actor: "Sistem CIVORA", note: "Laporan simulasi menunggu verifikasi lapangan."}]
      });
      const topicId = "MSW-" + String(model.discussions.length + 1).padStart(2, "0");
      model.discussions.push({
        id: topicId, title: topic, body, district, linkedReportId: id, authorLabel: "Warga Demo · " + kelurahan,
        createdAt: day + " 09:00", supportCount: 14 + i, flagged: false, hiddenByModerator: false,
        comments: [text, "Saya akan merangkum usulan ini untuk rapat warga " + kelurahan + "."].map((message, j) => ({
          id: topicId + "-demo-" + j, authorLabel: j ? "Forum Warga " + kelurahan : "Relawan " + kelurahan,
          roleBadge: j ? "Warga" : "Komunitas Lapangan", at: day + " 1" + j + ":00", text: message
        }))
      });
      model.campaigns.push({
        id: "CMP-" + String(model.campaigns.length + 1).padStart(2, "0"), title: campaign, district,
        organizer: "Forum Warga " + kelurahan, status: "Terbuka Relawan", targetLabel: "10 titik",
        progress: 20 + 10 * i, volunteers: 6 + i, quota: 20, linkedReportId: id, photo: "assets/img/" + photo, summary: body
      });
      const service = DATA.SERVICES.find(s => s.slug === ["epuskesmas-pustaka", "bapenda-lakone-pbb", "dpmptsp-perizinan"][i]);
      model.serviceTickets.push({
        id: "DEMO-LYN-SAMPLE-" + (i + 1), serviceSlug: service.slug, serviceTitle: service.title,
        agency: service.agency, agencyId: service.agencyId, applicantId: "warga-1", district, kelurahan,
        status: ["Diterima", "Diproses", "Selesai"][i], createdAt: day + " 13:00",
        note: ["Mohon informasi jadwal pendaftaran hari Jumat.", "Bagaimana cara melihat tagihan PBB tahun berjalan?", "Mohon panduan pendaftaran izin usaha mikro."][i]
      });
    });
    model.examplesVersion = 1;
    return model;
  }

  function createInitialState() {
    return addDemoExamples({
      schemaVersion: SCHEMA_VERSION,
      session: { userId: null, role: "guest" },
      currentRole: "guest", // kept synced with session.role for legacy readers
      reports: JSON.parse(JSON.stringify(DATA.REPORTS)).map((r) => ({
        ...r,
        reopenCount: Number(r.reopenCount || 0),
        verifiedBy: r.verifiedBy || r.verifierId || null,
        appealUsed: Boolean(r.appealUsed || r.appealStatus === "pending" || r.appealStatus === "rejected" || r.appealStatus === "approved")
      })),
      discussions: JSON.parse(JSON.stringify(DATA.DISCUSSIONS)),
      events: JSON.parse(JSON.stringify(DATA.COMMUNITY_EVENTS || [])),
      communities: JSON.parse(JSON.stringify(DATA.COMMUNITIES)),
      campaigns: JSON.parse(JSON.stringify(DATA.CAMPAIGNS)),
      serviceTickets: JSON.parse(JSON.stringify(DATA.INITIAL_SERVICE_TICKETS)),
      auditLog: JSON.parse(JSON.stringify(DATA.INITIAL_AUDIT_LOG)),
      rbacMatrix: JSON.parse(JSON.stringify(DATA.RBAC_MATRIX)),
      followedByUser: {},
      supportedDiscussionIds: ["MSW-01"],
      supportedCommentIds: [],
      joinedEventIds: [],
      joinedCommunityIds: ["COM-01"],
      joinedCampaignIds: [],
      notifications: seedNotifications()
    });
  }

  // Version 9 used one shared list for every visitor. Only its seeded demo citizen
  // can inherit that list; always exclude authored reports (owners already get updates).
  function followRegistry() {
    if (!state.followedByUser || typeof state.followedByUser !== "object" || Array.isArray(state.followedByUser)) {
      state.followedByUser = {};
      if (Array.isArray(state.followedIds)) {
        state.followedByUser["warga-1"] = [...new Set(state.followedIds)].filter(id =>
          state.reports.some(r => r.id === id && r.reporterId !== "warga-1"));
      }
    }
    delete state.followedIds;
    return state.followedByUser;
  }

  function getFollowedReportIds(userId = getUser().id) {
    if (!userId || userId === "guest") return [];
    const ids = followRegistry()[userId];
    return Array.isArray(ids) ? ids : [];
  }

  function setReportFollowed(report, follow) {
    const u = getUser();
    if (!report || !u.id || u.role !== "warga" || report.reporterId === u.id) return false;
    const ids = getFollowedReportIds(u.id);
    if (ids.includes(report.id) === follow) return false;
    followRegistry()[u.id] = follow ? [...ids, report.id] : ids.filter(id => id !== report.id);
    report.followers = Math.max(0, Number(report.followers || 0) + (follow ? 1 : -1));
    return true;
  }

  function getReportFollowerIds(reportId) {
    return Object.entries(followRegistry()).filter(([id, ids]) =>
      id !== "guest" && Array.isArray(ids) && ids.includes(reportId)).map(([id]) => id);
  }

  function cleanupLegacyStorage() {
    let foundOld = false;
    try {
      LEGACY_STATE_KEYS.forEach((k) => {
        if (CivoraStorage.getItem(k) !== null) {
          foundOld = true;
          CivoraStorage.removeItem(k);
        }
      });
      LEGACY_DRAFT_KEYS.forEach((k) => {
        if (CivoraStorage.getItem(k) !== null) {
          CivoraStorage.removeItem(k);
        }
      });
    } catch (_) {}
    return foundOld;
  }

  function loadState() {
    const hadLegacy = cleanupLegacyStorage();
    try {
      const raw = CivoraStorage.getItem(STATE_KEY);
      if (!raw) {
        if (hadLegacy) bootSchemaResetToast = true;
        const fresh = createInitialState();
        try { CivoraStorage.setItem(STATE_KEY, JSON.stringify(fresh)); } catch (_) {}
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.reports)) {
        bootSchemaResetToast = true;
        const fresh = createInitialState();
        try { CivoraStorage.setItem(STATE_KEY, JSON.stringify(fresh)); } catch (_) {}
        return fresh;
      }
      if (!Array.isArray(parsed.rbacMatrix) || parsed.rbacMatrix.length !== DATA.RBAC_MATRIX.length || !parsed.rbacMatrix[0]?.key) {
        parsed.rbacMatrix = JSON.parse(JSON.stringify(DATA.RBAC_MATRIX));
      }
      // Older v9 data sometimes left a previous closure in the live photo slot.
      // Archive only evidence actually present; lost legacy dispute photos cannot be reconstructed.
      for (const r of parsed.reports) {
        if (!DATA.REPORTS.some(seed => seed.id === r.id) && r.beforePhoto === "assets/img/prop-mobility.webp") r.beforePhoto = null;
        if (r.reopenCount > 0 && r.status !== "tuntas" && r.afterPhoto && !r.evidenceHistory?.length) {
          const last = [...(r.timeline || [])].reverse();
          const closure = last.find(ev => ev.status === "tuntas");
          const dispute = last.find(ev => ev.status === "dibuka_kembali");
          r.evidenceHistory = [{
            cycle: r.reopenCount, closedAt: r.closedAt || closure?.at || null,
            closedBy: r.closedBy || r.closerId || null, closeNote: r.closeNote || null, afterPhoto: r.afterPhoto,
            disputeAt: dispute?.at || null, disputeBy: dispute?.actorId || null, disputePhoto: null, disputeReason: null
          }];
          r.afterPhoto = r.closedAt = r.closedBy = r.closerId = r.closeNote = null;
        }
      }
      // Keep session & currentRole strictly synced
      const role = (parsed.session && parsed.session.role) || parsed.currentRole || "guest";
      parsed.currentRole = role;
      parsed.session = resolveSession(role, parsed.session);
      parsed.currentRole = parsed.session.role;
      // Upgrade v9 tickets in place; keep old references/links, never infer an applicant.
      parsed.serviceTickets = (Array.isArray(parsed.serviceTickets) ? parsed.serviceTickets : []).map(t => ({
        ...t, agencyId: DATA.SERVICES.find(s => s.slug === t.serviceSlug)?.agencyId || null
      }));
      if (!Array.isArray(parsed.notifications)) parsed.notifications = seedNotifications();
      const oldEscalationNotice = parsed.notifications.find(n => n.id === "n-a1" && n.text?.startsWith("Eskalasi [BATAS WAKTU]:"));
      if (oldEscalationNotice) oldEscalationNotice.text = "Eskalasi: CVR-002 dan CVR-004 memerlukan tinjauan Admin.";
      return addDemoExamples(parsed);
    } catch (_) {
      bootSchemaResetToast = true;
      return createInitialState();
    }
  }

  function saveState() {
    try {
      state.schemaVersion = SCHEMA_VERSION;
      state.session = resolveSession(state.currentRole, state.session);
      CivoraStorage.setItem(STATE_KEY, JSON.stringify(state));
      return true;
    } catch (_) { return false; }
  }

  function setActiveRole(role, principalId) {
    const nextRole = DATA.ROLES[role] ? role : "guest";
    state.currentRole = nextRole;
    state.session = resolveSession(nextRole, { role: nextRole, userId: principalId });
    saveState();
  }

  function loadDraft() {
    try {
      const raw = CivoraStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || (parsed.draftVersion && parsed.draftVersion !== DRAFT_VERSION)) {
        CivoraStorage.removeItem(DRAFT_KEY);
        return null;
      }
      return (parsed.description || parsed.title || parsed.address) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveDraft(draft) {
    try {
      CivoraStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, draftVersion: DRAFT_VERSION }));
    } catch (_) {}
  }

  function clearDraft() {
    try {
      CivoraStorage.removeItem(DRAFT_KEY);
    } catch (_) {}
  }

  function getUser() {
    const base = DATA.ROLES[state.currentRole] || DATA.ROLES.guest;
    if (base.role === "guest") return base;
    const session = resolveSession(base.role, state.session);
    if (base.role === "petugas") return { ...base, ...DATA.PETUGAS_DEMO.find(p => p.id === session.userId) };
    return { ...base, id: session.userId };
  }

  /* ---------- RBAC Matrix + HARDCODED Code Invariants ---------- */
  const LEGACY_PERM_MAP = {
    close_tuntas: "close_report",
    admin_governance: "decide_appeal",
    followup_transfer: "transfer_report",
    dispute_appeal: "dispute_closed",
    public_view: "public_view"
  };

  function getRbacMatrix() {
    if (!Array.isArray(state.rbacMatrix) || !state.rbacMatrix.length) {
      state.rbacMatrix = JSON.parse(JSON.stringify(DATA.RBAC_MATRIX));
    }
    return state.rbacMatrix;
  }

  function getRbacValue(role, key) {
    // Hardcoded invariants override matrix display
    if (key === "edit_rbac" || key === "view_audit" || key === "admin_governance") {
      return role === "admin" ? "Ya" : "Tidak";
    }
    if (role === "admin" && (key === "close_report" || key === "close_tuntas" || key === "create_report" || key === "upvote")) {
      return "Tidak";
    }
    const row = getRbacMatrix().find((r) => r.key === key);
    return row ? (row[role] || "Tidak") : "Tidak";
  }

  /**
   * Central permission check combining HARDCODED code invariants
   * (cannot be bypassed via state.rbacMatrix) + live editable matrix.
   */
  function canPerform(actor, permission, context = {}) {
    const role = (actor && actor.role) ? actor.role : "guest";
    const actorId = (actor && actor.id) ? actor.id : null;
    const perm = LEGACY_PERM_MAP[permission] || permission;

    // 1. HARDCODED INVARIANTS (cannot be overridden by rbacMatrix)
    if (perm === "edit_rbac" || perm === "view_audit" || perm === "moderate_forum" || perm === "decide_appeal" || perm === "unmerge_duplicate") {
      return role === "admin";
    }
    if (role === "admin" && (perm === "close_report" || perm === "create_report" || perm === "upvote")) {
      return false;
    }
    if (role === "petugas" && (perm === "create_report" || perm === "upvote")) {
      return false;
    }
    if (perm === "official_response") {
      return role === "petugas" || role === "admin" || role === "komunitas";
    }
    // Separation of Duties (SoD): verifier can NEVER close the same report
    if (perm === "close_report" && context && context.report) {
      const verifier = context.report.verifiedBy || context.report.verifierId || null;
      if (actorId && verifier && verifier === actorId) {
        return false;
      }
      if (role === "petugas" && context.report.assignedTo && actor.agency && context.report.assignedTo !== actor.agency) {
        return false;
      }
      if (role === "komunitas" && context.report.assignedTo !== "Komunitas Lapangan") {
        return false;
      }
    }

    // 2. Consult editable rbacMatrix for remaining permissions
    const matrixKeyMap = {
      close_report: "close_tuntas",
      transfer_report: "followup_transfer",
      dispute_closed: "dispute_appeal",
      appeal_rejected: "dispute_appeal"
    };
    const lookupKey = matrixKeyMap[perm] || perm;
    const row = getRbacMatrix().find((r) => r.key === lookupKey);
    if (!row) {
      // Safe defaults for explicit permissions not listed in table rows
      if (perm === "submit_service") return role === "warga" || role === "komunitas";
      if (perm === "process_ticket") return role === "petugas";
      if (perm === "comment") return role !== "guest";
      if (perm === "upvote") return role === "warga" || role === "komunitas";
      return false;
    }
    const val = row[role] || "Tidak";
    return val !== "Tidak" && val !== "OTP";
  }

  function canRoleByRbac(role, key, context) {
    const actor = DATA.ROLES[role] || { id: null, role: role || "guest" };
    return canPerform(actor, key, context);
  }

  /* ---------- Date / Time Helpers (ISO UTC in audit/notif, readable UI) ---------- */
  function nowIsoUtc() {
    return new Date().toISOString();
  }

  function nowLabel() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* ---------- Append-Only Audit Log ---------- */
  function addAudit(action, meta = {}) {
    const u = getUser();
    state.auditLog = state.auditLog || [];
    state.auditLog.unshift({
      id: "aud-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      at: nowLabel(),
      atIso: nowIsoUtc(),
      actorId: u.id || "guest",
      actorRole: u.role,
      actor: `${u.name} (${u.shortRole})`,
      action,
      entityType: meta.entityType || "report",
      entityId: meta.entityId || null,
      before: meta.before !== undefined ? meta.before : null,
      after: meta.after !== undefined ? meta.after : null,
      note: meta.note || action
    });
  }

  /* ---------- Per-User Scoped Notifications (userId REQUIRED) ---------- */
  function addNotification(text, link, tab, targetUserId) {
    state.notifications = state.notifications || [];
    const activeUid = state.session?.userId || roleToUserId(state.currentRole);
    const targets = Array.isArray(targetUserId)
      ? targetUserId.filter(Boolean)
      : [targetUserId || activeUid || "warga-1"];

    targets.forEach((uid) => {
      state.notifications.unshift({
        id: "n-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        userId: uid,
        at: nowLabel(),
        atIso: nowIsoUtc(),
        text,
        link: link || "#dashboard",
        tab: tab || null,
        read: false
      });
    });
  }

  function getUserNotifications(userId) {
    const uid = userId !== undefined ? userId : (state.session?.userId || roleToUserId(state.currentRole));
    if (!uid) return [];
    return (state.notifications || []).filter((n) => n.userId === uid);
  }

  function getUnreadNotificationCount(userId) {
    return getUserNotifications(userId).filter((n) => !n.read).length;
  }

  /* ---------- Formatting & Accessible UI Helpers ---------- */
