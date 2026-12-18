import { visibleCommentCount } from "../moderation";
import { renderMarkup } from "../renderMarkup";
import type { Discussion } from "./discussion-detail";

function toggleSupport(topic: Discussion) {
  const id = topic.id;
  requireLoginOrRun("mendukung usulan Forum Warga", () => {
    state.supportedDiscussionIds = state.supportedDiscussionIds || [];
    const already = state.supportedDiscussionIds.includes(id);
    openConfirmModal({
      title: already ? "Batalkan dukungan usulan?" : "Dukung usulan warga ini?",
      subtitle: `${topic.id} · ${topic.district}`,
      detailLabel: "Topik Forum Warga",
      detailText: topic.title,
      confirmLabel: already ? "Ya, Batalkan Dukungan" : "Ya, Dukung Usulan",
      confirmClass: already ? "btn-outline" : "btn-teal",
      onConfirm: () => {
        if (already) {
          state.supportedDiscussionIds = state.supportedDiscussionIds.filter((x) => x !== id);
          topic.supportCount = Math.max(0, (topic.supportCount || 1) - 1);
          showToast(`Dukungan pada ${id} dibatalkan.`);
        } else {
          state.supportedDiscussionIds.push(id);
          topic.supportCount = (topic.supportCount || 0) + 1;
          showToast(`Anda mendukung usulan ${id}.`);
        }
        saveState();
        renderRoute();
      }
    });
  });
}

export function flagTopic(topic: Discussion) {
  if (topic.flagged) return;
  const id = topic.id;
  openFlagContentModal({
    title: "Laporkan Topik ke Moderasi",
    subtitle: `${topic.id} · ${topic.district}`,
    subjectLabel: "Topik yang dilaporkan",
    subjectText: topic.title,
    onConfirm: ({ reason, detail }) => {
      topic.flagged = true;
      topic.flagReason = reason;
      topic.flagDetail = detail;
      addAudit(`Topik ${id} dilaporkan (${reason})${detail ? `: ${detail}` : ""}.`);
      addNotification(`Topik ${id} perlu ditinjau.`, "#tugas", "musyawarah", "admin-1");
      saveState();
      updateChrome();
      showToast("Laporan beserta alasan dikirim ke antrean Moderasi Admin.");
      renderRoute();
    }
  });
}

function createTopic() {
  requireLoginOrRun("membuat topik musyawarah", () => {
    openModal(
      "Buat Topik Forum Baru",
      "Topik langsung tayang secara terbuka dan dimoderasi setelah tayang.",
      `
        <form id="topic-form" class="field" style="gap:12px;" novalidate>
          <div class="field">
            <label class="field-label" for="top-title">Judul Pembahasan (Wajib)</label>
            <input class="input" id="top-title" autofocus required maxlength="110" placeholder="Contoh: Usulan jadwal pembersihan saluran RW 02" />
          </div>
          <div class="field">
            <label class="field-label" for="top-dist">Kecamatan</label>
            <select class="select" id="top-dist">
              ${DATA.DISTRICTS.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join("")}
            </select>
          </div>
          <div class="msw-honeypot" aria-hidden="true">
            <label for="top-hp">Kosongkan kolom ini</label>
            <input type="text" id="top-hp" tabindex="-1" autocomplete="off" />
          </div>
          <div class="field">
            <label class="field-label" for="top-body">Pokok Bahasan (Wajib, min. 15 karakter)</label>
            <textarea class="textarea" id="top-body" required maxlength="500" placeholder="Contoh: Saluran di RW 02 tersumbat. Mari bersihkan bersama hari Minggu. Jangan cantumkan NIK atau nomor HP pribadi."></textarea>
            <span class="field-error" id="top-err" role="alert" hidden></span>
          </div>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button type="button" class="btn btn-outline" id="m-cancel">Batal</button>
            <button type="submit" class="btn btn-primary">Terbitkan Topik</button>
          </div>
        </form>
      `,
      (root: HTMLElement) => {
        root.querySelector("#m-cancel")!.addEventListener("click", closeModal);
        root.querySelector("#topic-form")!.addEventListener("submit", (e) => {
          e.preventDefault();
          const hp = (root.querySelector<HTMLInputElement>("#top-hp")!.value || "").trim();
          const title = root.querySelector<HTMLInputElement>("#top-title")!.value.trim();
          const district = root.querySelector<HTMLSelectElement>("#top-dist")!.value;
          const body = root.querySelector<HTMLTextAreaElement>("#top-body")!.value.trim();
          const err = root.querySelector<HTMLElement>("#top-err")!;
          if (hp) {
            err.textContent = "Pengiriman terdeteksi tidak wajar oleh sistem anti-spam.";
            err.hidden = false;
            return;
          }
          if (title.length < 10) {
            err.textContent = "Judul pembahasan minimal 10 karakter agar jelas dibaca warga lain.";
            err.hidden = false;
            return;
          }
          if (body.length < 15) {
            err.textContent = "Pokok bahasan minimal 15 karakter agar fokus pada solusi bersama.";
            err.hidden = false;
            return;
          }
          const combined = `${title} ${body}`;
          if (/\b\d{16}\b/.test(combined) || /(?:\+62|62|08)\d{8,12}\b/.test(combined.replace(/[\s-]/g, ""))) {
            err.textContent = "Demi privasi, jangan tuliskan NIK (16 digit) atau nomor HP pribadi di Forum Warga.";
            err.hidden = false;
            return;
          }
          const id = `MSW-${String(state.discussions.length + 1).padStart(2, "0")}`;
          state.discussions.unshift({
            id,
            title,
            district,
            linkedReportId: null,
            authorLabel: `${getUser().name} (${getUser().shortRole})`,
            createdAt: nowLabel(),
            body,
            supportCount: 1,
            flagged: false,
            hiddenByModerator: false,
            comments: []
          });
          addAudit(`Topik musyawarah baru ${id} diterbitkan.`);
          addNotification(`Topik Forum Warga ${id} "${title}" berhasil diterbitkan di ${district}.`, `#musyawarah/${id}`);
          saveState();
          updateChrome();
          closeModal();
          showToast("Topik Forum Warga diterbitkan.", "success");
          window.location.hash = `#musyawarah/${id}`;
        });
      }
    );
  });
}

function TopicCard({ topic, staff }: { topic: Discussion; staff: boolean }) {
  const linked = topic.linkedReportId ? findReport(topic.linkedReportId) : null;
  const thumb = linked && (linked.afterPhoto || linked.beforePhoto);
  const supported = (state.supportedDiscussionIds || []).includes(topic.id);
  const href = `#musyawarah/${topic.id}`;
  return (
    <article className="ledger-row forum-topic-card">
      <div className="forum-topic-top">
        <div className="ledger-top">
          <span className="dossier-code">{topic.id}</span>
          <span className="badge badge-diverifikasi">{topic.district}</span>
          {topic.linkedReportId && (
            <a href={`#laporan/${topic.linkedReportId}`} className="prose-link" style={{ fontSize: "var(--text-xs)" }}>
              Terkait {topic.linkedReportId}
            </a>
          )}
        </div>
        <span className="tag-subtle tabular">{topic.createdAt}</span>
      </div>
      <div className="forum-topic-body-row">
        <div className="forum-topic-copy">
          <h2 className="ledger-title"><a href={href}>{topic.title}</a></h2>
          <p className="forum-topic-desc">{topic.body}</p>
        </div>
        {thumb && (
          <div className="forum-topic-thumb"><img src={thumb} alt="" width="72" height="72" loading="lazy" /></div>
        )}
      </div>
      <div className="forum-topic-foot">
        <span className="tag-subtle">{topic.authorLabel} &middot; <strong className="tabular">{visibleCommentCount(topic.comments)}</strong> tanggapan</span>
        <div className="forum-topic-actions">
          {staff ? (
            <span className="tag-subtle tabular">{topic.supportCount || 0} dukungan warga</span>
          ) : (
            <button type="button" className={`btn ${supported ? "btn-teal" : "btn-outline"} btn-sm`}
              data-support-topic={topic.id} aria-pressed={supported} onClick={() => toggleSupport(topic)}>
              <span className="tabular">{supported ? "Didukung" : "Dukung"} ({topic.supportCount || 0})</span>
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" data-flag-topic={topic.id} onClick={() => flagTopic(topic)}>
            {topic.flagged ? "Dilaporkan" : "Laporkan"}
          </button>
          <a href={href} className="btn btn-primary btn-sm forum-open-btn">Buka Diskusi</a>
        </div>
      </div>
    </article>
  );
}

function selectDistrict(district: string) {
  ui.discussionDistrict = district;
  renderRoute();
}

function selectSort(sort: string) {
  ui.discussionSort = sort;
  renderRoute();
}

function Discussions() {
  const { role } = getUser();
  const staff = role === "petugas" || role === "admin";
  const sortMode = ui.discussionSort || "latest";
  const topics: Discussion[] = state.discussions.filter((topic) => !topic.hiddenByModerator);
  const visible = topics
    .filter((topic) => ui.discussionDistrict === "all" || topic.district === ui.discussionDistrict)
    .sort((a, b) => sortMode === "support"
      ? (b.supportCount || 0) - (a.supportCount || 0)
      : String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1>Forum Warga</h1>
          <p>Ruang musyawarah terbuka tingkat kecamatan untuk membahas usulan perbaikan lingkungan dan tanggapan resmi dinas.</p>
        </div>
        <button type="button" className="btn btn-primary" id="btn-new-topic" onClick={createTopic}>Buat Topik Forum</button>
      </div>
      <div className="forum-filter-bar">
        <div className="filter-select-row" style={{ marginBottom: 0, flex: 1, minWidth: 200 }}>
          <label className="filter-select-lbl" htmlFor="msw-dist-select">Kecamatan</label>
          <select className="select filter-select-ctrl" id="msw-dist-select" aria-label="Pilih kecamatan"
            defaultValue={ui.discussionDistrict} onChange={(event) => selectDistrict(event.currentTarget.value)}>
            <option value="all">Semua 16 Kecamatan ({topics.length})</option>{" "}
            {DATA.DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
          </select>
        </div>
        <div className="filter-select-row" style={{ marginBottom: 0, minWidth: 170 }}>
          <label className="filter-select-lbl" htmlFor="msw-sort-select">Urutkan</label>
          <select className="select filter-select-ctrl" id="msw-sort-select" aria-label="Urutkan topik"
            defaultValue={sortMode} onChange={(event) => selectSort(event.currentTarget.value)}>
            <option value="latest">Terbaru</option>{" "}
            <option value="support">Paling Didukung</option>
          </select>
        </div>
      </div>
      {visible.length === 0 ? (
        <div className="empty-state">
          <h2>Belum ada topik di wilayah ini</h2>
          <p>Mulai pembahasan baru untuk menyampaikan usulan perbaikan fasilitas bersama di kecamatan ini.</p>
          <button type="button" className="btn btn-outline btn-sm" id="msw-reset-dist" onClick={() => selectDistrict("all")}>Tampilkan Semua Wilayah</button>
        </div>
      ) : (
        <div className="ledger">
          {visible.map((topic) => <TopicCard key={topic.id} topic={topic} staff={staff} />)}
        </div>
      )}
    </div>
  );
}

export function renderDiscussionsView(_main: HTMLElement) {
  renderMarkup(<Discussions />);
}
