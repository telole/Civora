import { activeServiceQueue, myServiceTickets } from "../service-workflow";
import { ServiceTickets } from "./service-tickets";
import { moderationQueue, type ModerationItem, type ModeratableTopic } from "../moderation";
import { isReportInWorkQueue, reportUnitRecipient } from "../report-transfers";
import { TransferDecision } from "./transfer-decision";
import { Fragment, useLayoutEffect, useReducer, type ReactNode } from "react";
import { parseMarkup } from "../renderMarkup";

export interface WorkspaceUser {
  id: string;
  role: "guest" | "warga" | "komunitas" | "petugas" | "admin";
  avatar: string;
  name: string;
  shortRole: string;
  email?: string;
  agency?: string;
  authMethod?: string;
}

interface WorkspaceProps {
  user: WorkspaceUser;
}
interface WorkspaceReport {
  id: string;
  reporterId: string;
  status: string;
  category: string;
  urgency: string;
  timeline: { at: string; status: string; actor: string; note: string; event?: string }[];
  title: string;
  description: string;
  address: string;
  district: string;
  updatedAt: string;
  assignedTo: string;
  pendingTransfer?: import("../report-transfers").ReportTransfer | null;
  transferCount?: number;
  isOverdue?: boolean;
  escalatedToAdmin?: boolean;
  appealStatus?: string;
  appealReason?: string;
  rejectReason?: string;
  mergedInto?: string;
  previousStatus?: string;
}
interface ReportDraft {
  title: string;
  address: string;
  description: string;
}



interface WorkspaceData {
  reports: WorkspaceReport[];
  discussions: ModeratableTopic[];
  auditLog: { actor: string; at: string; action: string }[];
}

// Keep the selected tab in the shared UI state. Other views can link directly to a tab.
function useWorkspaceTabs() {
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  function switchTab(tab: string) {
    ui.akunTab = tab;
    updateChrome();
    refresh();
  }
  useLayoutEffect(() => {
    const active = document.querySelector('#role-workspace .tab-btn[aria-selected="true"]');
    active?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [revision]);
  return { revision, refresh, switchTab };
}

export function RoleWorkspace({ user }: WorkspaceProps) {
  switch (user.role) {
    case "guest":
    case "warga":
      return <WargaWorkspace />;
    case "komunitas":
      return <KomunitasWorkspace user={user} />;
    case "petugas":
      return <PetugasWorkspace user={user} />;
    case "admin":
      return <AdminWorkspace user={user} />;
  }
}

function WargaWorkspace() {
  const { switchTab, refresh, revision } = useWorkspaceTabs();
  const store: WorkspaceData = state;
  const activeTab = ["laporan", "pantau", "layanan", "draf"].includes(ui.akunTab) ? ui.akunTab : "laporan";
  const userId = getUser().id;
  const followedIds = new Set(getFollowedReportIds(userId));
  const myReports = sortReportsByPriority(store.reports.filter(r => r.reporterId === userId));
  const followed = sortReportsByPriority(store.reports.filter(r => r.reporterId !== userId && followedIds.has(r.id)));
  const listed = activeTab === "pantau" ? followed : myReports;
  const draft: ReportDraft | null = loadDraft();
  function removeDraft() {
    if (!draft) return;
    openConfirmModal({
      title: "Hapus draf laporan?",
      subtitle: "Draf yang tersimpan di perangkat ini akan dihapus permanen.",
      detailLabel: "Draf tersimpan",
      detailText: draft.title || draft.description || "Laporan baru",
      confirmLabel: "Ya, Hapus Draf",
      confirmClass: "btn-danger-solid",
      onConfirm: () => {
        clearDraft();
        showToast("Draf offline dihapus.");
        refresh();
      },
    });
  }
  let panel: ReactNode;
  if (activeTab === "laporan" || activeTab === "pantau") {
    const watching = activeTab === "pantau";
    panel =
      listed.length === 0 ? (
        <div className="empty-state">
          <h2>{watching ? "Belum ada laporan yang dipantau" : "Belum ada laporan Anda"}</h2>
          <p>{watching ? "Pilih laporan warga lain di peta, lalu tekan Ikut Pantau." : "Laporan yang Anda kirim akan muncul di sini."}</p>
          <a href={watching ? "#peta" : "#lapor"} className="btn btn-primary btn-sm">
            {watching ? "Buka Peta Laporan" : "Buat Laporan"}
          </a>
        </div>
      ) : (
        <div className="ledger">
          {listed.map((r) => (
            <a key={r.id} href={`#laporan/${r.id}`} className="ledger-row" style={{ alignItems: "center" }}>
              <div className="ledger-main">
                <div className="ledger-top">
                  <span className="dossier-code">{r.id}</span>
                  {parseMarkup(renderStatusBadge(r.status))}
                  {parseMarkup(renderUrgencyBadge(r.urgency))}
                  {parseMarkup(renderCategoryTag(r.category))}
                </div>
                <h2 className="ledger-title">{r.title}</h2>
                <div className="ledger-sub">
                  {r.address} &middot; Pembaruan: {r.updatedAt}
                </div>
              </div>
              <span className="prose-link" style={{ fontSize: "var(--text-xs)" }}>
                Periksa
              </span>
            </a>
          ))}
        </div>
      );
  } else if (activeTab === "layanan") {
    panel = <ServiceTickets/>;
  } else {
    panel = draft ? (
      <div className="panel panel-pad">
        <h2 style={{ fontSize: "var(--text-base)", marginBottom: "6px" }}>{draft.title || "Draf Laporan Tersimpan"}</h2>
        <p style={{ fontSize: "var(--text-sm)", marginBottom: "12px" }}>
          {draft.address} &middot; {draft.description || "Belum ada deskripsi"}
        </p>
        <div style={{ display: "flex", gap: "8px" }}>
          <a href="#lapor" className="btn btn-action btn-sm">
            Lanjutkan Pengisian
          </a>
          <button type="button" className="btn btn-danger-outline btn-sm" id="btn-clear-draft" onClick={removeDraft}>
            Hapus Draf
          </button>
        </div>
      </div>
    ) : (
      <div className="empty-state">
        <h2>Tidak ada draf laporan tersimpan</h2>
        <p>Saat Anda mengisi formulir laporan pada koneksi lambat, isian otomatis diamankan di perangkat ini.</p>
        <a href="#lapor" className="btn btn-action btn-sm">
          Buat Laporan
        </a>
      </div>
    );
  }
  return (
    <Fragment key={revision}>
      <div className="tabs-wrap">
        <div className="tabs" role="tablist" aria-label="Aktivitas warga">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "laporan"}
            data-tab="laporan"
            onClick={() => switchTab("laporan")}
          >
            Laporan Saya ({myReports.length})
          </button>
          <button type="button" role="tab" className="tab-btn" aria-selected={activeTab === "pantau"}
            data-tab="pantau" onClick={() => switchTab("pantau")}>
            Saya Pantau ({followed.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "layanan"}
            data-tab="layanan"
            onClick={() => switchTab("layanan")}
          >
            Pengajuan saya ({myServiceTickets(getUser()).length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "draf"}
            data-tab="draf"
            onClick={() => switchTab("draf")}
          >
            Draf ({draft ? 1 : 0})
          </button>
        </div>
      </div>
      <div id="warga-tab-body" role="tabpanel">
        {panel}
      </div>
    </Fragment>
  );
}

function KomunitasWorkspace({ user: u }: WorkspaceProps) {
  const { switchTab, revision } = useWorkspaceTabs();
  const store: WorkspaceData = state;
  const activeTab = ["verifikasi", "tugas", "layanan"].includes(ui.akunTab) ? ui.akunTab : "verifikasi";
  const needVerify = sortReportsByPriority(store.reports.filter((r) => r.status === "diterima"));
  const assignedToKomunitas = sortReportsByPriority(
    store.reports.filter(
      (r) => isReportInWorkQueue(r, u),
    ),
  );

  let panel: ReactNode;
  if (activeTab === "layanan") {
    panel = <ServiceTickets/>;
  } else if (activeTab === "verifikasi") {
    panel =
      needVerify.length === 0 ? (
        <div className="empty-state">
          <h2>Antrean verifikasi kosong</h2>
          <p>Seluruh laporan berstatus Diterima telah selesai diperiksa.</p>
          <a href="#laporan" className="btn btn-outline btn-sm">
            Lihat Semua Laporan
          </a>
        </div>
      ) : (
        <div className="ledger">
          {needVerify.map((r) => (
            <div key={r.id} className="ledger-row">
              <div className="ledger-main">
                <div className="ledger-top">
                  <span className="dossier-code">{r.id}</span>
                  {parseMarkup(renderStatusBadge(r.status))}
                  {parseMarkup(renderUrgencyBadge(r.urgency))}
                  {parseMarkup(renderCategoryTag(r.category))}
                </div>
                <h2 className="ledger-title">{r.title}</h2>
                <div className="ledger-sub">{r.address}</div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-k-verify={r.id}
                    onClick={() => actionVerifyReport(r.id)}
                  >
                    Verifikasi
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-k-merge={r.id}
                    onClick={() => actionMergeReport(r.id)}
                  >
                    Gabungkan Duplikat
                  </button>
                  <a href={`#laporan/${r.id}`} className="btn btn-ghost btn-sm">
                    Buka Detail
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
  } else {
    panel =
      assignedToKomunitas.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada tugas aktif</h2>
          <p>Belum ada laporan berstatus Diverifikasi yang ditugaskan ke Komunitas Lapangan.</p>
        </div>
      ) : (
        <div className="ledger">
          {assignedToKomunitas.map((r) => {
            const check = canCloseReport(r, u);
            return (
              <div key={r.id} className="ledger-row">
                <div className="ledger-main">
                  <div className="ledger-top">
                    <span className="dossier-code">{r.id}</span>
                    {parseMarkup(renderStatusBadge(r.status))}
                    {parseMarkup(renderUrgencyBadge(r.urgency))}
                  </div>
                  <h2 className="ledger-title">{r.title}</h2>
                  <div className="ledger-sub">{r.address}</div>
                  <div style={{ marginTop: "8px" }}>
                    {r.status === "dialihkan" ? <TransferDecision id={r.id} /> : check.ok ? (
                      <button
                        type="button"
                        className="btn btn-teal btn-sm"
                        data-k-close={r.id}
                        onClick={() => actionCloseTuntas(r.id)}
                      >
                        Unggah Bukti &amp; Tuntas
                      </button>
                    ) : (
                      <div
                        className="banner banner-warning"
                        style={{ fontSize: "var(--text-xs)", padding: "8px 10px" }}
                      >
                        <span>{check.reason}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
  }
  return (
    <Fragment key={revision}>
      <div className="banner banner-info" style={{ marginBottom: "16px" }}>
        <span>
          <strong>Pemisahan Kewenangan Komunitas:</strong> Boleh memverifikasi laporan awal dan menutup Tuntas laporan
          yang ditugaskan ke Komunitas Lapangan, tetapi{" "}
          <strong>dilarang menutup laporan yang diverifikasi oleh akun yang sama</strong>.
        </span>
      </div>
      <div className="tabs-wrap">
        <div className="tabs" role="tablist" aria-label="Tugas komunitas lapangan">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "verifikasi"}
            data-ktab="verifikasi"
            onClick={() => switchTab("verifikasi")}
          >
            Verifikasi ({needVerify.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "tugas"}
            data-ktab="tugas"
            onClick={() => switchTab("tugas")}
          >
            Tugas ({assignedToKomunitas.length})
          </button>
          <button type="button" role="tab" className="tab-btn" aria-selected={activeTab === "layanan"} data-ktab="layanan" onClick={() => switchTab("layanan")}>
            Pengajuan saya ({myServiceTickets(u).length})
          </button>
        </div>
      </div>
      <div id="komunitas-tab-body" role="tabpanel">
        {panel}
      </div>
    </Fragment>
  );
}

function PetugasWorkspace({ user: u }: WorkspaceProps) {
  const { switchTab, refresh, revision } = useWorkspaceTabs();
  const store: WorkspaceData = state;
  const activeTab = ["laporan", "layanan"].includes(ui.akunTab) ? ui.akunTab : "laporan";
  const queue = sortReportsByPriority(
    store.reports.filter(
      (r) => isReportInWorkQueue(r, u),
    ),
  );
  const agencyTickets = activeServiceQueue(u);
  if (!ui.petugasSelectedId || !queue.some((r) => r.id === ui.petugasSelectedId)) {
    ui.petugasSelectedId = queue[0] ? queue[0].id : null;
  }
  const sel = queue.find((r) => r.id === ui.petugasSelectedId);
  function pick(id: string) {
    ui.petugasSelectedId = id;
    refresh();
  }

  let panel: ReactNode;
  if (activeTab === "layanan") {
    panel = <ServiceTickets operator/>;
  } else {
    panel =
      queue.length === 0 ? (
        <div className="empty-state">
          <h2>Antrean {u.agency} kosong</h2>
          <p>Seluruh laporan terverifikasi untuk dinas ini telah diselesaikan.</p>
        </div>
      ) : (
        <div className="grid-12">
          <div className="col-5">
            <div className="ledger">
              {queue.map((r) => (
                <div
                  key={r.id}
                  className={`ledger-row is-interactive ${sel && sel.id === r.id ? "is-selected" : ""}`}
                  data-p-sel={r.id}
                  onClick={() => pick(r.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      pick(r.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                >
                  <div className="ledger-main">
                    <div className="ledger-top">
                      <span className="dossier-code">{r.id}</span>
                      {parseMarkup(renderStatusBadge(r.status))}
                      {parseMarkup(renderUrgencyBadge(r.urgency))}
                      {r.isOverdue ? <span className="escalate-flag">Perlu tinjauan Admin</span> : ""}
                    </div>
                    <h2 className="ledger-title" style={{ fontSize: "var(--text-sm)" }}>
                      {r.title}
                    </h2>
                    <div className="ledger-sub">
                      {r.district} &middot; Pengalihan: {r.transferCount || 0}/2
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="col-7">
            {sel ? (
              <article className="panel panel-pad">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <div className="ledger-top">
                    <span className="dossier-code">{sel.id}</span>
                    {parseMarkup(renderStatusBadge(sel.status))}
                    {parseMarkup(renderUrgencyBadge(sel.urgency))}
                  </div>
                  <a href={`#laporan/${sel.id}`} className="prose-link" style={{ fontSize: "var(--text-xs)" }}>
                    Buka Halaman Detail
                  </a>
                </div>
                <h2 style={{ marginBottom: "8px" }}>{sel.title}</h2>
                <p style={{ fontSize: "var(--text-sm)", marginBottom: "10px" }}>{sel.description}</p>
                <p className="tag-subtle" style={{ marginBottom: "16px" }}>
                  Titik Lokasi: {sel.address} &middot; Riwayat alih dinas: {sel.transferCount || 0}/2
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                    borderTop: "1px solid var(--border-hairline)",
                    paddingTop: "14px",
                  }}
                >
                  {sel.status === "dialihkan" ? <TransferDecision id={sel.id} /> : <>
                  {sel.status === "diverifikasi" ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      id="p-followup"
                      onClick={() => actionStartFollowUp(sel.id)}
                    >
                      Mulai Tindaklanjuti
                    </button>
                  ) : (
                    ""
                  )}
                  {canCloseReport(sel, u).ok
                    ? <button type="button" className="btn btn-teal" id="p-close" onClick={() => actionCloseTuntas(sel.id)}>Unggah Bukti &amp; Tuntas</button>
                    : <span className="field-hint">{canCloseReport(sel, u).reason}</span>}
                  <button
                    type="button"
                    className="btn btn-outline"
                    id="p-transfer"
                    onClick={() => actionTransferReport(sel.id)}
                  >
                    Alihkan Dinas ({sel.transferCount || 0}/2)
                  </button>
                  </>}
                </div>
              </article>
            ) : (
              ""
            )}
          </div>
        </div>
      );
  }
  return (
    <Fragment key={revision}>
      <div className="tabs-wrap">
        <div className="tabs" role="tablist" aria-label="Ruang tugas petugas dinas">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "laporan"}
            data-ptab="laporan"
            onClick={() => switchTab("laporan")}
          >
            Laporan ({queue.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "layanan"}
            data-ptab="layanan"
            onClick={() => switchTab("layanan")}
          >
            Layanan ({agencyTickets.length})
          </button>
        </div>
      </div>
      <div id="petugas-tab-body" role="tabpanel">
        {panel}
      </div>
    </Fragment>
  );
}

function AdminWorkspace({ user: u }: WorkspaceProps) {
  const { switchTab, revision } = useWorkspaceTabs();
  const store: WorkspaceData = state;
  const activeTab = ["eskalasi", "banding", "duplikat", "musyawarah", "rbac", "audit"].includes(ui.akunTab)
    ? ui.akunTab
    : "eskalasi";
  const escalated = store.reports.filter((r) => r.isOverdue || r.escalatedToAdmin);
  const appeals = store.reports.filter((r) => r.status === "ditolak" && r.appealStatus === "pending");
  const merged = store.reports.filter((r) => r.status === "digabung");
  const flaggedItems = moderationQueue(store.discussions);
  function resolveEscalation(r: WorkspaceReport) {
    openConfirmModal({
      title: `Selesaikan Eskalasi ${r.id}?`,
      subtitle: "Penandaan eskalasi akan dihapus dari antrean Admin setelah Anda menuliskan catatan tindak lanjut.",
      detailLabel: `${r.id} · ${r.assignedTo}`,
      detailText: r.title,
      confirmLabel: "Ya, Selesaikan Eskalasi",
      confirmClass: "btn-primary",
      requireReason: true,
      reasonLabel: "Catatan Penyelesaian Eskalasi (Wajib)",
      reasonPlaceholder: "Contoh: Sudah dikonfirmasi ke kepala seksi dinas terkait, jadwal perbaikan disepakati.",
      onConfirm: (note) => {
        if (getUser().role !== "admin" || !(r.isOverdue || r.escalatedToAdmin) || !note?.trim()) return;
        r.isOverdue = false;
        r.escalatedToAdmin = false;
        r.updatedAt = nowLabel();
        r.timeline.push({
          at: r.updatedAt,
          status: r.status,
          actor: u.name,
          event: "escalation_resolved",
          note: `Eskalasi diselesaikan Admin: ${note}`,
        });
        addAudit(`Admin menyelesaikan eskalasi ${r.id}: ${note}`, { entityType: "report", entityId: r.id, note });
        const recipients = [...new Set([r.reporterId, reportUnitRecipient(r.assignedTo)].filter(Boolean))];
        if (recipients.length) addNotification(`Tinjauan eskalasi ${r.id} selesai. Status laporan: ${toCanonicalStatus(r.status)}.`, `#laporan/${r.id}`, null, recipients);
        saveState();
        showToast(`Eskalasi ${r.id} diselesaikan.`);
        renderRoute();
      },
    });
  }

  function moderate(item: ModerationItem, hide: boolean) {
    if (!canPerform(getUser(), "moderate_forum")) return;
    const contentType = item.kind.toLowerCase();
    openConfirmModal({
      title: `${hide ? "Sembunyikan" : "Pertahankan"} ${item.kind} ${item.target.id}?`,
      subtitle: hide ? `${item.kind} ini tidak akan tampil di Forum Warga publik.` :
        "Penandaan dilaporkan akan dicabut. Konten tetap ditampilkan.",
      detailLabel: `${item.kind} · ${item.key}`,
      detailText: item.kind === "Topik" ? item.title : item.body,
      confirmLabel: hide ? "Ya, Sembunyikan" : "Ya, Pertahankan",
      confirmClass: hide ? "btn-danger-solid" : "btn-primary",
      requireReason: hide,
      reasonLabel: "Alasan Penyembunyian (Wajib)",
      onConfirm: note => {
        const active = moderationQueue(state.discussions).find(x => x.key === item.key);
        if (!canPerform(getUser(), "moderate_forum") || !active) return;
        active.target.hiddenByModerator = hide;
        active.target.flagged = false;
        if (hide && active.kind === "Topik") {
          const topic = store.discussions.find(x => x.id === item.topicId);
          // Hiding the parent also removes all its comments from public access.
          for (const c of topic?.comments || []) if (c.flagged) {
            c.flagged = false;
            addAudit(`Laporan komentar ${topic.id}/${c.id} ditutup bersama topik yang disembunyikan.`,
              { entityType: "forum", entityId: topic.id + "/" + c.id });
          }
        }
        addAudit(`Moderator ${hide ? "menyembunyikan" : "mempertahankan"} ${contentType} ${item.key}${hide ? ": " + note : "."}`,
          { entityType: "forum", entityId: item.key });
        saveState();
        updateChrome();
        showToast(`${item.kind} ${hide ? "disembunyikan" : "dipertahankan"}.`);
        renderRoute();
      },
    });
  }
  let panel: ReactNode;
  if (activeTab === "eskalasi") {
    panel =
      escalated.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada eskalasi aktif</h2>
          <p>Belum ada laporan yang ditandai untuk ditinjau Admin.</p>
          <a href="#laporan" className="btn btn-outline btn-sm">
            Pantau Daftar Laporan
          </a>
        </div>
      ) : (
        <div className="ledger">
          {escalated.map((r) => (
            <div key={r.id} className="ledger-row">
              <div className="ledger-main">
                <div className="ledger-top">
                  <span className="dossier-code">{r.id}</span>
                  {parseMarkup(renderStatusBadge(r.status))}
                  {parseMarkup(renderUrgencyBadge(r.urgency))}
                  <span className="escalate-flag">Eskalasi Admin</span>
                </div>
                <h2 className="ledger-title">{r.title}</h2>
                <div className="ledger-sub">
                  Penanggung jawab: {r.assignedTo} &middot; Pengalihan: {r.transferCount || 0}/2
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                  {r.status === "diterima" ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      data-a-verify={r.id}
                      onClick={() => actionVerifyReport(r.id)}
                    >
                      Verifikasi Sekarang
                    </button>
                  ) : (
                    ""
                  )}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a-resolve-esc={r.id}
                    onClick={() => resolveEscalation(r)}
                  >
                    Tandai Eskalasi Selesai
                  </button>
                  <a href={`#laporan/${r.id}`} className="btn btn-ghost btn-sm">
                    Buka Detail
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
  } else if (activeTab === "banding") {
    panel =
      appeals.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada antrean banding</h2>
          <p>Banding 1x dari pelapor atas laporan berstatus Ditolak akan masuk ke antrean ini.</p>
          <a href="#laporan" className="btn btn-outline btn-sm">
            Periksa Daftar Laporan
          </a>
        </div>
      ) : (
        <div className="ledger">
          {appeals.map((r) => (
            <div key={r.id} className="ledger-row">
              <div className="ledger-main">
                <span className="dossier-code" style={{ width: "fit-content" }}>
                  {r.id}
                </span>
                <h2 className="ledger-title">{r.title}</h2>
                <p style={{ fontSize: "var(--text-xs)" }}>
                  <strong>Alasan Penolakan Awal:</strong> {r.rejectReason}
                </p>
                <p style={{ fontSize: "var(--text-xs)" }}>
                  <strong>Alasan Banding Pelapor:</strong> {r.appealReason}
                </p>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-teal btn-sm"
                    data-app-ok={r.id}
                    onClick={() => actionReviewAppeal(r.id, true)}
                  >
                    Terima Banding (Kembali ke Diterima)
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    data-app-no={r.id}
                    onClick={() => actionReviewAppeal(r.id, false)}
                  >
                    Tolak Banding (Final)
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
  } else if (activeTab === "duplikat") {
    panel =
      merged.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada laporan berstatus Digabung</h2>
          <p>Laporan duplikat yang digabungkan dapat dipisahkan kembali dari tab ini.</p>
          <a href="#laporan" className="btn btn-outline btn-sm">
            Buka Daftar Laporan
          </a>
        </div>
      ) : (
        <div className="ledger">
          {merged.map((r) => (
            <div key={r.id} className="ledger-row">
              <div className="ledger-main">
                <div className="ledger-top">
                  <span className="dossier-code">{r.id}</span>
                  {parseMarkup(renderStatusBadge(r.status))}
                  {parseMarkup(renderUrgencyBadge(r.urgency))}
                  <span className="tag-subtle">
                    Induk: <strong>{r.mergedInto}</strong>
                  </span>
                </div>
                <h2 className="ledger-title">{r.title}</h2>
                <div className="ledger-sub">Status sebelum digabung: {r.previousStatus || "diterima"}</div>
                <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a-unmerge={r.id}
                    onClick={() => actionUnmergeReport(r.id)}
                  >
                    Pisahkan Laporan
                  </button>
                  <a href={`#laporan/${r.id}`} className="btn btn-ghost btn-sm">
                    Buka Detail
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
  } else if (activeTab === "musyawarah") {
    panel =
      flaggedItems.length === 0 ? (
        <div className="empty-state">
          <h2>Tidak ada konten Forum Warga yang dilaporkan</h2>
          <p>Topik dan komentar yang dilaporkan warga akan diperiksa di sini.</p>
          <a href="#musyawarah" className="btn btn-outline btn-sm">
            Buka Forum Warga
          </a>
        </div>
      ) : (
        <div className="ledger">
          {flaggedItems.map((d) => (
            <div key={d.key} className="ledger-row">
              <div className="ledger-main">
                <span className="dossier-code" style={{ width: "fit-content" }}>
                  {d.kind} · {d.key}
                </span>
                <h2 className="ledger-title">{d.title}</h2>
                <p style={{ fontSize: "var(--text-sm)" }}>{d.body}</p>
                {d.target.flagReason ? (
                  <div
                    style={{
                      marginTop: "6px",
                      padding: "8px 10px",
                      background: "#FEF2F2",
                      border: "1px solid #FECACA",
                      borderRadius: "6px",
                      fontSize: "var(--text-xs)",
                      color: "#991B1B",
                    }}
                  >
                    <strong>Alasan Pelaporan:</strong> {d.target.flagReason}
                    {d.target.flagDetail ? <> &mdash; {d.target.flagDetail}</> : ""}
                  </div>
                ) : (
                  ""
                )}
                <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-mod-keep={d.key}
                    onClick={() => moderate(d, false)}
                  >
                    Pertahankan Tayang
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    data-mod-hide={d.key}
                    onClick={() => moderate(d, true)}
                  >
                    Sembunyikan {d.kind}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
  } else if (activeTab === "rbac") {
    panel = <PermissionMatrix />;
  } else {
    panel = (
      <div className="panel panel-pad">
        <ol className="timeline">
          {store.auditLog.map((item, index) => (
            <li key={index} className="timeline-item">
              <span className="timeline-dot" aria-hidden="true"></span>
              <div style={{ fontSize: "var(--text-xs)" }}>
                <strong>{item.actor}</strong> &middot; <span className="tag-subtle tabular">{item.at}</span>
              </div>
              <p style={{ fontSize: "var(--text-sm)" }}>{item.action}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  return (
    <Fragment key={revision}>
      <div className="tabs-wrap">
        <div className="tabs" role="tablist" aria-label="Moderasi dan tata kelola admin">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "eskalasi"}
            data-atab="eskalasi"
            onClick={() => switchTab("eskalasi")}
          >
            Eskalasi ({escalated.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "banding"}
            data-atab="banding"
            onClick={() => switchTab("banding")}
          >
            Banding ({appeals.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "duplikat"}
            data-atab="duplikat"
            onClick={() => switchTab("duplikat")}
          >
            Digabung ({merged.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "musyawarah"}
            data-atab="musyawarah"
            onClick={() => switchTab("musyawarah")}
          >
            Moderasi ({flaggedItems.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "rbac"}
            data-atab="rbac"
            onClick={() => switchTab("rbac")}
          >
            RBAC
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === "audit"}
            data-atab="audit"
            onClick={() => switchTab("audit")}
          >
            Audit ({store.auditLog.length})
          </button>
        </div>
      </div>
      <div id="admin-tab-body" role="tabpanel">
        {panel}
      </div>
    </Fragment>
  );
}

type MatrixRow = Dataset["RBAC_MATRIX"][number];
const roleLabels = { guest: "Tamu", warga: "Warga", komunitas: "Komunitas", petugas: "Petugas", admin: "Admin" };
const roleKeys = ["guest", "warga", "komunitas", "petugas", "admin"] as const;

function PermissionCell({ row, role }: { row: MatrixRow; role: RoleName }) {
  const val = row[role] || "Tidak";
  const isLocked = Array.isArray(row.lockedRoles) && row.lockedRoles.includes(role);
  const cls = val === "Ya" ? "is-yes" : val === "Tidak" ? "is-no" : "is-cond";
  const label = val === "OTP" ? "Perlu OTP" : val;
  const inner =
    val === "Ya" ? (
      <>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>Ya</span>
      </>
    ) : val === "Tidak" ? (
      <>
        <span aria-hidden="true">&mdash;</span>
        <span>Tidak</span>
      </>
    ) : (
      <>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4l2.5 1.5" />
        </svg>
        <span>{label}</span>
      </>
    );
  return isLocked ? (
    <span className={`rbac-cell ${cls} is-locked`} title="Terkunci sistem agar akses inti tidak rusak">
      {inner}
    </span>
  ) : (
    <button
      type="button"
      className={`rbac-cell rbac-edit-btn ${cls}`}
      data-rbac-key={row.key}
      data-rbac-role={role}
      title={`Klik untuk mengubah izin ${roleLabels[role]}`}
      onClick={() => editPermission(row.key, role)}
    >
      {inner}
    </button>
  );
}

function editPermission(capKey: string, rKey: RoleName) {
  const row = getRbacMatrix().find((x) => x.key === capKey);
  if (!row) return;
  const currentVal = row[rKey] || "Tidak";
  const options =
    rKey === "guest" && capKey === "create_report"
      ? ["OTP", "Tidak"]
      : capKey === "merge_duplicate" && rKey === "petugas"
        ? ["Terbatas*", "Ya", "Tidak"]
        : capKey === "close_tuntas" && rKey === "komunitas"
          ? ["Terbatas**", "Tidak"]
          : ["Ya", "Tidak"];

  openModal(
    `Ubah Izin RBAC: ${roleLabels[rKey]}`,
    row.capability,
    `
              <form id="rbac-edit-form" class="field" style="gap:12px;" novalidate>
                <div class="field">
                  <label class="field-label" for="rbac-new-val">Status Kewenangan untuk ${esc(roleLabels[rKey])}</label>
                  <select class="select" id="rbac-new-val">
                    ${options.map((o) => `<option value="${esc(o)}" ${o === currentVal ? "selected" : ""}>${esc(o === "OTP" ? "Perlu OTP" : o)}</option>`).join("")}
                  </select>
                </div>
                <div class="field">
                  <label class="field-label" for="rbac-reason">Alasan Perubahan Kewenangan (Wajib)</label>
                  <textarea class="textarea" id="rbac-reason" required maxlength="240" style="min-height:76px;" placeholder="Contoh: Penyesuaian kebijakan operasional triwulan ini."></textarea>
                  <span class="field-error" id="rbac-err" hidden></span>
                </div>
                <div style="display:flex; gap:8px; justify-content:flex-end; border-top:1px solid var(--border-hairline); padding-top:10px;">
                  <button type="button" class="btn btn-outline" id="rbac-cancel">Batal</button>
                  <button type="submit" class="btn btn-primary">Simpan Perubahan RBAC</button>
                </div>
              </form>
            `,
    (root) => {
      root.querySelector("#rbac-cancel").addEventListener("click", closeModal);
      root.querySelector("#rbac-edit-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const nextVal = root.querySelector<HTMLSelectElement>("#rbac-new-val").value;
        const reason = (root.querySelector<HTMLTextAreaElement>("#rbac-reason").value || "").trim();
        const err = root.querySelector<HTMLElement>("#rbac-err");
        if (reason.length < 5) {
          err.textContent = "Tuliskan alasan perubahan minimal 5 karakter.";
          err.hidden = false;
          return;
        }
        row[rKey] = nextVal;
        addAudit(
          `Admin mengubah RBAC [${roleLabels[rKey]}] "${row.capability}": ${currentVal} -> ${nextVal}. Alasan: ${reason}`,
        );
        saveState();
        closeModal();
        showToast(`RBAC ${roleLabels[rKey]} diperbarui menjadi ${nextVal}.`);
        renderRoute();
      });
    },
  );
}

function resetPermissions() {
  openConfirmModal({
    title: "Kembalikan Matriks RBAC ke Default?",
    subtitle: "Seluruh perubahan hak akses kustom akan dikembalikan ke standar awal CIVORA.",
    confirmLabel: "Ya, Reset Default",
    confirmClass: "btn-danger-solid",
    onConfirm: () => {
      state.rbacMatrix = JSON.parse(JSON.stringify(DATA.RBAC_MATRIX));
      addAudit("Admin mengembalikan Matriks RBAC ke konfigurasi default.");
      saveState();
      showToast("Matriks RBAC dikembalikan ke default.");
      renderRoute();
    },
  });
}

function PermissionMatrix() {
  const grouped: ReactNode[] = [];
  let lastGroup = "";
  for (const row of getRbacMatrix()) {
    if (row.group && row.group !== lastGroup) {
      grouped.push(
        <tr key={row.group} className="rbac-group-row">
          <td colSpan={6}>{row.group}</td>
        </tr>,
      );
      lastGroup = row.group;
    }
    grouped.push(
      <tr key={row.key}>
        <td className="rbac-cap">{row.capability}</td>
        {roleKeys.map((role) => (
          <td key={role} className="rbac-val">
            <PermissionCell row={row} role={role} />
          </td>
        ))}
      </tr>,
    );
  }
  return (
    <section className="rbac-panel">
      <div className="rbac-head">
        <div>
          <h2>Matriks Kewenangan Peran (RBAC)</h2>
          <p>
            Klik sel izin untuk mengubah hak akses peran secara langsung (selalu dengan konfirmasi &amp; tercatat di
            Jejak Audit).
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
          <div className="rbac-legend" aria-label="Legenda simbol">
            <span className="rbac-cell is-yes">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Diizinkan</span>
            </span>
            <span className="rbac-cell is-cond">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4l2.5 1.5" />
              </svg>
              <span>Bersyarat</span>
            </span>
            <span className="rbac-cell is-no">
              <span aria-hidden="true">&mdash;</span>
              <span>Tidak</span>
            </span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" id="btn-rbac-reset" onClick={resetPermissions}>
            Reset Default
          </button>
        </div>
      </div>

      <div className="ops-table-wrap" tabIndex={0} role="region" aria-label="Tabel matriks kewenangan peran CIVORA">
        <table className="ops-table rbac-table">
          <thead>
            <tr>
              <th className="rbac-col-cap">Kewenangan Operasi</th>
              <th className="rbac-col-role">Tamu</th>
              <th className="rbac-col-role">Warga</th>
              <th className="rbac-col-role">Komunitas</th>
              <th className="rbac-col-role">Petugas</th>
              <th className="rbac-col-role">Admin</th>
            </tr>
          </thead>
          <tbody>{grouped}</tbody>
        </table>
      </div>

      <div className="rbac-notes">
        <div>
          <strong>* Petugas Dinas (Opsi B):</strong> Hanya boleh menggabungkan duplikat apabila kedua laporan berada
          pada <em>dinas dan kecamatan yang sama</em> dengan alasan tertulis wajib. Aksi <em>Pisahkan (Unmerge)</em>{" "}
          tetap khusus Admin.
        </div>
        <div>
          <strong>** Komunitas Lapangan (SoD):</strong> Hanya boleh menutup <em>Tuntas</em> laporan yang ditugaskan
          kepadanya, dan <em>dilarang</em> menutup laporan yang diverifikasi oleh akun yang sama.
        </div>
      </div>
    </section>
  );
}

// These listeners belong to the persistent shell, not any individual account view.
export function bindPortalChrome() {
  const roleTrigger = document.getElementById("role-trigger-btn");
  if (roleTrigger)
    roleTrigger.addEventListener("click", () => {
      window.location.hash = "#akun";
    });

  const globalSearchBtn = document.getElementById("global-search-btn");
  const mobileSearchBtn = document.getElementById("mobile-search-btn");
  if (globalSearchBtn) globalSearchBtn.addEventListener("click", openGlobalSearchModal);
  if (mobileSearchBtn) mobileSearchBtn.addEventListener("click", openGlobalSearchModal);

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openGlobalSearchModal();
    }
  });

  const sidebarOpenBtn = document.getElementById("sidebar-open-btn");
  const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  if (sidebarOpenBtn) {
    sidebarOpenBtn.addEventListener("click", () => {
      const sb = document.getElementById("portal-sidebar");
      if (sb) sb.classList.add("is-open");
      if (sidebarBackdrop) sidebarBackdrop.hidden = false;
      sidebarOpenBtn.setAttribute("aria-expanded", "true");
    });
  }
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
  if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", closeMobileSidebar);
}
