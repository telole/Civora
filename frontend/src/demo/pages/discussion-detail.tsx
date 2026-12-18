import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { parseMarkup, renderMarkup } from "../renderMarkup";
import { flagTopic } from "./discussions";

interface Comment {
  id: string;
  authorLabel: string;
  roleBadge: string;
  at: string;
  text: string;
  topicId?: string;
  authorId?: string;
  authorRole?: string;
  isOfficial?: boolean;
  stance?: string;
  moderation?: string;
  hiddenByModerator?: boolean;
  replyToId?: string | null;
  replyToAuthor?: string | null;
  replyToExcerpt?: string | null;
  depth?: number;
  upvotes?: number;
  flagged?: boolean;
  flagReason?: string;
  flagDetail?: string;
}

export interface Discussion {
  id: string;
  title: string;
  district: string;
  linkedReportId: string | null;
  authorLabel: string;
  createdAt: string;
  body: string;
  supportCount: number;
  flagged: boolean;
  flagReason?: string;
  flagDetail?: string;
  hiddenByModerator: boolean;
  comments: Comment[];
}

interface ReplyTarget {
  id: string;
  authorLabel: string;
  excerpt: string;
}

interface ThreadNode {
  raw: Comment;
  stance: string;
  official: boolean;
  upvotes: number;
  children: ThreadNode[];
}

const MSW_COOLDOWN_MS = 3000;
const MSW_MIN_LEN = 10;
const MSW_MAX_LEN = 500;

const MSW_STANCES = [
  { id: "usulan", label: "Usulan Solusi", cls: "msw-stance-usulan" },
  { id: "bukti", label: "Bukti Lapangan", cls: "msw-stance-bukti" },
  { id: "setuju", label: "Setuju", cls: "msw-stance-setuju" },
  { id: "keberatan", label: "Keberatan", cls: "msw-stance-keberatan" },
  { id: "pertanyaan", label: "Pertanyaan", cls: "msw-stance-pertanyaan" }
];

const mswUi = {
  filter: "all",
  stance: "usulan",
  replyTo: null as ReplyTarget | null,
  collapsedThreads: {} as Record<string, boolean>,
  lastSentAt: 0,
  lastText: "",
  topicId: null as string | null
};

function mswInferStance(c: Comment) {
  if (c.stance) return c.stance;
  const txt = (c.text || "").toLowerCase();
  if (txt.includes("setuju") || txt.includes("mendukung")) return "setuju";
  if (txt.includes("usul") || txt.includes("titik kumpul") || txt.includes("jadwal")) return "usulan";
  if (txt.includes("?")) return "pertanyaan";
  if (c.roleBadge === "Komunitas Lapangan") return "bukti";
  return "usulan";
}

function mswGetStanceMeta(id: string) {
  return MSW_STANCES.find((s) => s.id === id) || MSW_STANCES[0];
}

function mswIsOfficialComment(c: Comment) {
  return c.roleBadge === "Tanggapan Resmi" || c.roleBadge === "Admin" || c.roleBadge === "Petugas Dinas";
}

function supportTopic(d: Discussion) {
  requireLoginOrRun("mendukung topik Forum Warga", () => {
    const already = state.supportedDiscussionIds.includes(d.id);
    openConfirmModal({
      title: already ? "Batalkan dukungan topik?" : "Dukung topik Forum Warga ini?",
      subtitle: `${d.id} · ${d.district}`,
      detailLabel: "Topik Forum Warga",
      detailText: d.title,
      confirmLabel: already ? "Ya, Batalkan Dukungan" : "Ya, Dukung Topik",
      confirmClass: already ? "btn-outline" : "btn-teal",
      onConfirm: () => {
        const idx = state.supportedDiscussionIds.indexOf(d.id);
        if (idx >= 0) {
          state.supportedDiscussionIds.splice(idx, 1);
          d.supportCount = Math.max(0, (d.supportCount || 1) - 1);
          showToast(`Dukungan pada ${d.id} dibatalkan.`);
        } else {
          state.supportedDiscussionIds.push(d.id);
          d.supportCount = (d.supportCount || 0) + 1;
          showToast(`Anda mendukung topik ${d.id}.`);
        }
        saveState();
        renderRoute();
      }
    });
  });
}

function upvote(target: Comment) {
  const cid = target.id;
  requireLoginOrRun("mendukung poin tanggapan", () => {
    const idx = state.supportedCommentIds.indexOf(cid);
    if (idx >= 0) {
      state.supportedCommentIds.splice(idx, 1);
      target.upvotes = Math.max(0, (target.upvotes || 1) - 1);
    } else {
      state.supportedCommentIds.push(cid);
      target.upvotes = (target.upvotes || 0) + 1;
    }
    saveState();
    renderRoute();
  });
}

function flagComment(d: Discussion, target: Comment) {
  const cid = target.id;
  if (target.flagged) return;
  openFlagContentModal({
    title: "Laporkan Tanggapan ke Moderasi",
    subtitle: `Tanggapan oleh ${target.authorLabel}`,
    subjectLabel: "Kutipan tanggapan",
    subjectText: target.text.length > 140 ? target.text.slice(0, 140) + "…" : target.text,
    onConfirm: ({ reason, detail }) => {
      target.flagged = true;
      target.flagReason = reason;
      target.flagDetail = detail;
      addAudit(`Tanggapan ${cid} pada ${d.id} dilaporkan (${reason}).`);
      addNotification(`Komentar pada ${d.id} perlu ditinjau.`, "#tugas", "musyawarah", "admin-1");
      saveState();
      updateChrome();
      showToast("Tanggapan dilaporkan ke antrean Moderasi Admin.");
      renderRoute();
    }
  });
}

function countDescendants(node: ThreadNode): number {
  return node.children.reduce((sum, ch) => sum + 1 + countDescendants(ch), 0);
}

function getCommentDepth(c: Comment, mapById: Map<string, Comment>, seen = new Set<string>()): number {
  if (typeof c.depth === "number") return Math.min(3, Math.max(0, c.depth));
  if (!c.replyToId || !mapById.has(c.replyToId) || seen.has(c.id)) return 0;
  seen.add(c.id);
  return Math.min(3, getCommentDepth(mapById.get(c.replyToId)!, mapById, seen) + 1);
}

function collectThreads(allComments: Comment[]) {
  const normalized = allComments.filter(c => !c.hiddenByModerator).map((c) => {
    const stance = mswInferStance(c);
    const official = mswIsOfficialComment(c);
    const upvotes = typeof c.upvotes === "number" ? c.upvotes : 0;
    return { raw: c, stance, official, upvotes };
  });

  const stats = {
    total: normalized.length,
    resmi: normalized.filter((x) => x.official).length,
    usulan: normalized.filter((x) => x.stance === "usulan").length,
    bukti: normalized.filter((x) => x.stance === "bukti").length,
    setuju: normalized.filter((x) => x.stance === "setuju").length,
    keberatan: normalized.filter((x) => x.stance === "keberatan").length,
    pertanyaan: normalized.filter((x) => x.stance === "pertanyaan").length,
    totalUpvotes: normalized.reduce((acc, x) => acc + x.upvotes, 0)
  };

  const filtered = normalized.filter((item) => {
    if (mswUi.filter === "all") return true;
    if (mswUi.filter === "resmi") return item.official;
    return item.stance === mswUi.filter;
  });

  // Build nested reply tree (parent -> children), promoting orphans if parent filtered out
  const nodeMap = new Map<string, ThreadNode>();
  filtered.forEach((item) => {
    nodeMap.set(item.raw.id, { ...item, children: [] });
  });
  const roots: ThreadNode[] = [];
  nodeMap.forEach((node) => {
    const pid = node.raw.replyToId;
    if (pid && nodeMap.has(pid) && pid !== node.raw.id) {
      nodeMap.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  // Sort roots so official responses stay visible near the top
  roots.sort((a, b) => Number(b.official) - Number(a.official));

  const filterChips = [
    { id: "all", label: `Semua (${stats.total})` },
    { id: "resmi", label: `Tanggapan Resmi (${stats.resmi})` },
    { id: "usulan", label: `Usulan Solusi (${stats.usulan})` },
    { id: "bukti", label: `Bukti Lapangan (${stats.bukti})` },
    { id: "setuju", label: `Setuju (${stats.setuju})` },
    { id: "keberatan", label: `Keberatan (${stats.keberatan})` },
    { id: "pertanyaan", label: `Pertanyaan (${stats.pertanyaan})` }
  ];

  return { stats, roots, filterChips, count: filtered.length };
}

function selectFilter(id: string) {
  mswUi.filter = id;
  renderRoute();
}

function toggleThread(id: string) {
  mswUi.collapsedThreads[id] = !mswUi.collapsedThreads[id];
  renderRoute();
}

interface ThreadProps {
  node: ThreadNode;
  depth: number;
  staff: boolean;
  topic: Discussion;
  replyingTo: string | undefined;
  onReply: (comment: Comment) => void;
}

function Thread({ node, depth, ...props }: ThreadProps) {
  const { raw: c, stance, official, upvotes, children } = node;
  const parent = props.topic.comments.find(x => x.id === c.replyToId && !x.hiddenByModerator);
  const sm = mswGetStanceMeta(stance);
  const upvoted = state.supportedCommentIds.includes(c.id);
  const descCount = countDescendants(node);
  const isCollapsed = Boolean(mswUi.collapsedThreads[c.id]);
  const isReplyTarget = props.replyingTo === c.id;
  return (
    <div className={`msw-thread-node depth-${Math.min(depth, 3)}`}>
      <article className={`msw-comment-card ${official ? "is-official" : ""} ${depth > 0 ? "is-reply" : ""} ${isReplyTarget ? "is-reply-target" : ""}`} data-comment-id={c.id}>
        <div className="msw-comment-head">
          <div className="msw-comment-author">
            <strong>{c.authorLabel}</strong>
            <span className={`badge ${official ? "badge-tuntas" : "badge-diterima"}`}>{official ? "Tanggapan Resmi" : c.roleBadge || "Warga"}</span>
            <span className={`msw-stance-pill ${sm.cls}`}>{sm.label}</span>
            {official && <span className="msw-pin-tag">Disematkan</span>}
          </div>
          <span className="tag-subtle">{parseMarkup(renderRelativeTime(c.at))}</span>
        </div>
        {parent && (depth === 0 ? (
          <div className="msw-quote-box"><strong>Membalas {parent.authorLabel}:</strong> {parent.text.slice(0, 90)}</div>
        ) : (
          <div className="msw-reply-tag">Membalas <strong>{parent.authorLabel}</strong></div>
        ))}
        <p className="msw-comment-body">{c.text}</p>
        <div className="msw-comment-actions">
          {props.staff ? (
            <span className="tag-subtle tabular">{upvotes} dukungan</span>
          ) : (
            <button type="button" className={`msw-act-btn ${upvoted ? "is-active" : ""}`} data-upvote-id={c.id} onClick={() => upvote(c)}>
              {upvoted ? "✓ Didukung" : "Dukung Poin"} (<span className="tabular">{upvotes}</span>)
            </button>
          )}
          <button type="button" className="msw-act-btn" data-reply-id={c.id} onClick={() => props.onReply(c)}>Balas</button>
          {descCount > 0 && (
            <button type="button" className="msw-act-btn msw-thread-toggle" data-toggle-thread={c.id}
              aria-expanded={!isCollapsed} onClick={() => toggleThread(c.id)}>
              {isCollapsed ? `+ Lihat ${descCount} balasan` : `− Sembunyikan ${descCount} balasan`}
            </button>
          )}
          <button type="button" className="msw-act-btn is-flag" data-flag-comment={c.id}
            disabled={!!c.flagged} onClick={() => flagComment(props.topic, c)}>
            {c.flagged ? "Dilaporkan" : "Laporkan"}
          </button>
        </div>
      </article>
      {children.length > 0 && !isCollapsed && (
        <div className="msw-thread-children" role="group" aria-label={`Balasan untuk ${c.authorLabel}`}>
          {children.map((child) => (
            <div key={child.raw.id} className="msw-thread-branch">
              <Thread {...props} node={child} depth={depth + 1} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function remainingSeconds() {
  return Math.max(0, Math.ceil((mswUi.lastSentAt + MSW_COOLDOWN_MS - Date.now()) / 1000));
}

function SubmitButton() {
  const [seconds, setSeconds] = useState(remainingSeconds);
  useEffect(() => {
    if (!remainingSeconds()) return;
    const id = window.setInterval(() => {
      const remaining = remainingSeconds();
      setSeconds(remaining);
      if (!remaining) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  return (
    <button type="submit" className="btn btn-primary btn-block" id="msw-submit-btn" disabled={seconds > 0}>
      {seconds > 0 ? `Jeda ${seconds} dtk...` : "Kirim Tanggapan"}
    </button>
  );
}

interface ComposerProps {
  topic: Discussion;
  replyTo: ReplyTarget | null;
  onCancel: () => void;
  textRef: RefObject<HTMLTextAreaElement | null>;
}

function Composer({ topic: d, replyTo, onCancel, textRef }: ComposerProps) {
  const example = "Saya usul kita mencatat masukan warga dan membahasnya bersama pada pertemuan hari Minggu.";
  const [length, setLength] = useState(example.length);
  const errorRef = useRef<HTMLSpanElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  function setCommentError(message: string) {
    setFieldError(textRef.current, errorRef.current, message);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ta = textRef.current!;
    const allComments = d.comments;
    setCommentError("");
    // 1. Honeypot anti-bot check
    const hpVal = (honeypot.current?.value || "").trim();
    if (hpVal) {
      setCommentError("Pengiriman terdeteksi tidak wajar oleh sistem anti-spam.");
      return;
    }

    // 2. 3-second cooldown guard
    const remain = mswUi.lastSentAt + MSW_COOLDOWN_MS - Date.now();
    if (remain > 0) {
      const secs = Math.ceil(remain / 1000);
      setCommentError(`Tunggu ${secs} detik lagi sebelum mengirim tanggapan berikutnya (jeda anti-spam).`);
      return;
    }

    const text = ta.value.trim();

    // 3. Min / max length validation
    if (text.length < MSW_MIN_LEN) {
      setCommentError(`Tanggapan terlalu singkat (minimal ${MSW_MIN_LEN} karakter). Jelaskan usulan atau fakta lapangan Anda.`);
      ta.focus();
      return;
    }
    if (text.length > MSW_MAX_LEN) {
      setCommentError(`Tanggapan melebihi batas maksimal ${MSW_MAX_LEN} karakter.`);
      ta.focus();
      return;
    }

    // 4. Duplicate consecutive message guard
    const normText = text.toLowerCase().replace(/\s+/g, " ");
    if (mswUi.lastText && normText === mswUi.lastText) {
      setCommentError("Pesan yang sama persis baru saja Anda kirim. Tambahkan detail baru agar diskusi produktif.");
      return;
    }

    // 5. Link spam guard (max 2 links)
    const linkMatches = text.match(/(https?:\/\/|www\.)\S+/gi) || [];
    if (linkMatches.length > 2) {
      setCommentError("Maksimal 2 tautan dalam satu tanggapan untuk mencegah spam.");
      return;
    }

    // 6. Privacy / PII guard (16-digit NIK or raw phone number)
    if (/\b\d{16}\b/.test(text) || /(?:\+62|62|08)\d{8,12}\b/.test(text.replace(/[\s-]/g, ""))) {
      setCommentError("Demi privasi, jangan tuliskan NIK (16 digit) atau nomor HP pribadi di ruang musyawarah publik.");
      return;
    }

    requireLoginOrRun("mengirim tanggapan musyawarah", () => {
      const u = getUser();
      const isOfficialRole = u.role === "petugas" || u.role === "admin" || u.role === "komunitas";
      // Lampiran A: cap nesting at depth 3; replies to depth-3 become siblings at depth 3
      const byId = new Map(allComments.map((x) => [x.id, x]));
      let targetReplyId = mswUi.replyTo ? mswUi.replyTo.id : null;
      let computedDepth = 0;
      if (targetReplyId && byId.has(targetReplyId)) {
        const parent = byId.get(targetReplyId)!;
        const parentDepth = getCommentDepth(parent, byId);
        if (parentDepth >= 3) {
          computedDepth = 3;
          targetReplyId = parent.replyToId || parent.id;
        } else {
          computedDepth = parentDepth + 1;
        }
      }
      d.comments.push({
        id: "c-" + Date.now(),
        topicId: d.id,
        authorId: u.id || "guest",
        authorRole: u.role,
        replyToId: targetReplyId,
        depth: computedDepth,
        isOfficial: isOfficialRole,
        moderation: "aktif",
        authorLabel: u.role === "warga" ? "Warga Terverifikasi" : u.name,
        roleBadge: (u.role === "petugas" || u.role === "admin") ? "Tanggapan Resmi" : u.shortRole,
        stance: mswUi.stance,
        upvotes: 0,
        flagged: false,
        replyToAuthor: mswUi.replyTo ? mswUi.replyTo.authorLabel : null,
        replyToExcerpt: mswUi.replyTo ? mswUi.replyTo.excerpt : null,
        at: nowLabel(),
        text
      });

      if (u.role === "petugas" || u.role === "admin") {
        addNotification(`Tanggapan Resmi diterbitkan pada topik ${d.id}: "${d.title}".`, `#musyawarah/${d.id}`, null, ["warga-1", "komunitas-1"]);
      }
      mswUi.lastSentAt = Date.now();
      mswUi.lastText = normText;
      mswUi.replyTo = null;
      saveState();
      updateChrome();
      showToast("Tanggapan terkirim. Jeda kirim 3 detik aktif.");
      renderRoute();
    });
  }

  return (
    <aside className="panel msw-composer-panel msw-composer-sticky" id="msw-composer-panel" aria-labelledby="msw-composer-heading">
      <div className="panel-head">
        <h2 className="panel-title" id="msw-composer-heading">Kirim Tanggapan</h2>
        <span className="tag-subtle">Anti-spam 3 dtk</span>
      </div>
      <div className="panel-pad">
        <form id="comment-form" className="msw-form" noValidate onSubmit={submit}>
          <div id="msw-reply-banner" className="msw-reply-banner" hidden={!replyTo}>
            <div>
              <strong>Membalas {replyTo?.authorLabel || ""}</strong>
              <span>{replyTo?.excerpt || ""}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" id="msw-cancel-reply" onClick={onCancel}>Batal</button>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="msw-stance-select">Jenis Tanggapan</label>
            <select className="select" id="msw-stance-select" aria-label="Pilih jenis tanggapan"
              defaultValue={mswUi.stance} onChange={(event) => { mswUi.stance = event.currentTarget.value; }}>
              {MSW_STANCES.map((stance) => <option key={stance.id} value={stance.id}>{stance.label}</option>)}
            </select>
          </div>
          <div className="msw-honeypot" aria-hidden="true">
            <label htmlFor="msw-hp-website">Kosongkan kolom ini</label>
            <input ref={honeypot} type="text" id="msw-hp-website" name="website_hp" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <label className="field-label" htmlFor="comment-text" style={{ margin: 0 }}>Isi Tanggapan</label>
              <span className={`msw-char-count tabular${length >= MSW_MAX_LEN - 40 ? " is-warn" : ""}`} id="msw-char-count">
                {length}/{MSW_MAX_LEN}
              </span>
            </div>
            <textarea ref={textRef} className="textarea msw-textarea" id="comment-text" rows={4} maxLength={MSW_MAX_LEN}
              defaultValue={example}
              placeholder="Contoh: Genangan muncul setiap hujan. Saya usul membersihkan saluran di depan taman."
              onInput={(event) => {
                setLength(event.currentTarget.value.length);
                if (!errorRef.current?.hidden) setCommentError("");
              }} />
            <span ref={errorRef} className="field-error" id="err-comment" hidden />
          </div>
          <SubmitButton />
        </form>
      </div>
    </aside>
  );
}

function DiscussionDetail({ topic }: { topic: Discussion }) {
  const { role } = getUser();
  const staff = role === "petugas" || role === "admin";
  const supported = state.supportedDiscussionIds.includes(topic.id);
  const { stats, roots, filterChips, count } = collectThreads(Array.isArray(topic.comments) ? topic.comments : []);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [reply, setReply] = useState(mswUi.replyTo);

  function replyTo(comment: Comment) {
    const excerpt = comment.text.length > 90 ? comment.text.slice(0, 90) + "…" : comment.text;
    const target = { id: comment.id, authorLabel: comment.authorLabel, excerpt };
    mswUi.replyTo = target;
    delete mswUi.collapsedThreads[comment.id];
    setReply(target);
    textRef.current?.focus();
    if (window.innerWidth < 1024) textRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelReply() {
    mswUi.replyTo = null;
    setReply(null);
  }

  function jumpToComposer() {
    textRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    textRef.current?.focus();
  }

  return (
    <div className="container">
      <nav aria-label="Breadcrumb" className="detail-breadcrumb">
        <div className="detail-crumb-links">
          <a href="#musyawarah" className="btn btn-secondary btn-sm">&larr; Semua Topik</a>
          <span className="dossier-code">{topic.id}</span>
          <span className="badge badge-diverifikasi">{topic.district}</span>
          {topic.linkedReportId && <a href={`#laporan/${topic.linkedReportId}`} className="dossier-code">Terkait {topic.linkedReportId}</a>}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {staff ? (
            <span className="tag-subtle tabular">{topic.supportCount || 0} dukungan warga</span>
          ) : (
            <button type="button" className={`btn ${supported ? "btn-primary" : "btn-secondary"} btn-sm`}
              id="btn-support-topic" onClick={() => supportTopic(topic)}>
              {supported ? "✓ Didukung" : "Dukung Topik"} ({topic.supportCount || 0})
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" id="btn-flag-detail" disabled={!!topic.flagged} onClick={() => flagTopic(topic)}>
            {topic.flagged ? "Dilaporkan ke Moderator" : "Laporkan Topik"}
          </button>
        </div>
      </nav>
      <article className="panel msw-topic-card msw-topic-compact">
        <div className="msw-topic-compact-body">
          <h1 className="msw-topic-title">{topic.title}</h1>
          <p className="msw-topic-body">{topic.body}</p>
          <div className="msw-topic-meta">
            <span>Dibuka oleh <strong>{topic.authorLabel}</strong></span>
            <span aria-hidden="true">&middot;</span>
            <span className="tabular">{topic.createdAt}</span>
            <span aria-hidden="true">&middot;</span>
            <span className="tabular"><strong>{stats.total}</strong> tanggapan ({stats.resmi} resmi &middot; {stats.usulan} usulan &middot; {stats.totalUpvotes} dukungan poin)</span>
          </div>
        </div>
        <div className="msw-topic-quick-bar">
          <details className="msw-rules-inline">
            <summary className="msw-rules-inline-sum">Aturan Forum &amp; Anti-Spam (Jeda 3 dtk &middot; Tanpa NIK/HP)</summary>
            <ul className="msw-rules-list" style={{ marginTop: 8 }}>
              <li><strong>Jeda kirim 3 detik:</strong> Tombol kirim otomatis terkunci 3 detik setelah mengirim untuk mencegah spam/bot.</li>
              <li><strong>Panjang 10–500 karakter:</strong> Fokus pada fakta, lokasi, atau usulan solusi terkait topik ini.</li>
              <li><strong>Tanpa spam &amp; data pribadi:</strong> Pesan berulang, &gt;2 tautan, NIK (16 digit), dan nomor HP pribadi ditolak otomatis.</li>
            </ul>
          </details>
          <button type="button" className="btn btn-primary btn-sm msw-jump-compose" id="msw-jump-compose" onClick={jumpToComposer}>
            Tulis Tanggapan
          </button>
        </div>
      </article>
      <div className="msw-room-grid">
        <section className="panel msw-chat-col" aria-labelledby="msw-list-heading">
          <div className="panel-head" style={{ flexWrap: "wrap", gap: 8 }}>
            <h2 className="panel-title" id="msw-list-heading">Diskusi Warga ({count}/{stats.total})</h2>
            <select className="select msw-inline-filter" id="msw-filter-select" aria-label="Filter tanggapan"
              defaultValue={mswUi.filter} onChange={(event) => selectFilter(event.currentTarget.value)}>
              {filterChips.map((filter) => <option key={filter.id} value={filter.id}>{filter.label}</option>)}
            </select>
          </div>
          <div className="msw-comment-list">
            {roots.length === 0 ? (
              <div className="msw-empty">
                <p style={{ marginBottom: 10 }}>Belum ada tanggapan pada filter ini.</p>
                <button type="button" className="btn btn-outline btn-sm" data-msw-filter="all" onClick={() => selectFilter("all")}>
                  Tampilkan Semua Tanggapan
                </button>
              </div>
            ) : roots.map((node) => (
              <Thread key={node.raw.id} node={node} depth={0} staff={staff} topic={topic} replyingTo={reply?.id} onReply={replyTo} />
            ))}
          </div>
        </section>
        <Composer topic={topic} replyTo={reply} onCancel={cancelReply} textRef={textRef} />
      </div>
    </div>
  );
}

export function renderDiscussionDetailView(_main: HTMLElement, topicId: string) {
  const topic: Discussion | undefined = state.discussions.find((item) => item.id === topicId);
  if (!topic || topic.hiddenByModerator) {
    window.location.hash = "#musyawarah";
    return;
  }
  if (mswUi.topicId !== topicId) {
    mswUi.topicId = topicId;
    mswUi.filter = "all";
    mswUi.replyTo = null;
  }
  if (mswUi.replyTo && !topic.comments.some(c => c.id === mswUi.replyTo.id && !c.hiddenByModerator)) mswUi.replyTo = null;
  if (!Array.isArray(state.supportedCommentIds)) state.supportedCommentIds = [];
  if (!Array.isArray(state.supportedDiscussionIds)) state.supportedDiscussionIds = [];
  renderMarkup(<DiscussionDetail topic={topic} />);
}
