import { canReceiveTransfer } from "../report-transfers";
import { TransferDecision, TransferLog } from "./transfer-decision";
import { useLayoutEffect, useState } from "react";
import { parseMarkup, renderMarkup } from "../renderMarkup";
import type { Report } from "./map";
import { publicReportTimeline } from "../report-visibility";
import { visibleCommentCount } from "../moderation";

import { EvidenceHistory, photoLabel } from "./report-evidence-history";

type ReportProps = { report: Report };
function RoleActions({ report: r, user: u }: ReportProps & { user: PortalUser }) {
  const closeCheck = canCloseReport(r, u);
  if (u.role === "guest") return (
    <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Ingin Ikut Menanggapi?</h2></div>
      <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <p className="field-hint">Masuk menggunakan nomor HP (OTP) untuk memantau, menyanggah bukti, atau ikut berdiskusi.</p>
        <a href="#masuk" className="btn btn-primary btn-block">Masuk Pakai Nomor HP</a>
      </div>
    </section>
  );
  if (u.role === "warga") return null;

  const canVerify = (u.role === "komunitas" || u.role === "admin") && r.status === "diterima";
  const canUnverify = u.role === "admin" && r.status === "diverifikasi";
  const inProgress = r.status === "diverifikasi" || r.status === "ditindaklanjuti";
  const canDecide = canReceiveTransfer(r, u);
  const canTransfer = inProgress && ((u.role === "petugas" && r.assignedTo === u.agency) || u.role === "admin");
  const showClose = inProgress && (u.role === "petugas" || u.role === "komunitas");
  const canReject = u.role === "admin" && r.status === "diterima";
  const canMerge = ["diterima", "diverifikasi"].includes(r.status) && canPerform(u, "merge_duplicate", { report: r }) &&
    (u.role !== "petugas" || u.agency === r.assignedTo) && getMergeCandidates(r, u).length > 0;
  if (!canMerge && !canDecide && !canVerify && !canUnverify && !canTransfer && !showClose && !canReject) return null;

  return (
    <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Tindakan {u.shortRole}</h2></div>
      <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {canDecide && <TransferDecision id={r.id} />}
        {canVerify && <>
          <button type="button" className="btn btn-primary btn-block" data-act="verify" onClick={() => actionVerifyReport(r.id)}>Verifikasi Lapangan</button>
        </>}
        {canUnverify && <button type="button" className="btn btn-outline btn-block" data-act="unverify" onClick={() => actionCancelVerify(r.id)}>Batalkan Verifikasi</button>}
        {canTransfer && r.status === "diverifikasi" && <button type="button" className="btn btn-primary btn-block" data-act="followup" onClick={() => actionStartFollowUp(r.id)}>Mulai Tindaklanjuti</button>}
        {canTransfer && <button type="button" className="btn btn-outline btn-block" data-act="transfer" onClick={() => actionTransferReport(r.id)}>Alihkan Dinas ({r.transferCount || 0}/2)</button>}
        {canMerge && <button type="button" className="btn btn-outline btn-block" data-act="merge" onClick={() => actionMergeReport(r.id)}>{u.role === "petugas" ? "Gabungkan Duplikat (Satu Dinas)" : "Gabungkan Duplikat"}</button>}
        {showClose && (closeCheck.ok
          ? <button type="button" className="btn btn-teal btn-block" data-act="close" onClick={() => actionCloseTuntas(r.id)}>Unggah Bukti &amp; Tuntas</button>
          : <>
              <button type="button" className="btn btn-outline btn-block" disabled>Tutup Tuntas (Terkunci)</button>
              <p className="field-hint">{closeCheck.reason}</p>
            </>)}
        {canReject && <button type="button" className="btn btn-danger-outline btn-block" data-act="reject" onClick={() => actionRejectReport(r.id)}>Tolak Laporan</button>}
      </div>
    </section>
  );
}

function StatusBanners({ report: r, user: u }: ReportProps & { user: PortalUser }) {
  const party = u.role === "admin" || (u.role !== "guest" && u.id === r.reporterId);
  return <>
    {r.escalatedToAdmin && (
      <div className="banner banner-danger" style={{ marginBottom: "var(--s-4)" }}>
        <div><strong>Eskalasi Admin Aktif:</strong> Laporan ditandai untuk ditinjau di Ruang Tugas Admin.</div>
      </div>
    )}
    {r.status === "digabung" && r.mergedInto && (
      <div className="banner banner-info" style={{ marginBottom: "var(--s-4)" }}>
        <div>
          <strong>Laporan Digabung ke Induk {r.mergedInto}:</strong>{" "}
          Seluruh pembaruan penanganan dan foto bukti dipusatkan pada laporan induk.
        </div>
        <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
          <a href={`#laporan/${r.mergedInto}`} className="btn btn-primary btn-sm">Buka {r.mergedInto}</a>
          {u.role === "admin" && <button type="button" className="btn btn-outline btn-sm" id="btn-unmerge" onClick={() => actionUnmergeReport(r.id)}>Pisahkan</button>}
        </div>
      </div>
    )}
    {r.status === "ditolak" && (
      <div className="banner banner-danger" style={{ marginBottom: "var(--s-4)" }}>
        <div>
          {party ? <><strong>Alasan Penolakan:</strong> {r.rejectReason || "Tidak memenuhi ketentuan layanan."}</> : <strong>Laporan ditolak setelah peninjauan.</strong>}
          {party && r.appealStatus === "pending" && <div style={{ marginTop: "var(--s-1)" }}>Status Banding: Menunggu keputusan Admin.</div>}
          {party && ["rejected", "exhausted"].includes(r.appealStatus) && <div style={{ marginTop: "var(--s-1)" }}>Hak banding satu kali telah digunakan. Keputusan final.</div>}
        </div>
        {u.role === "admin" && r.appealStatus === "pending" && <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-teal btn-sm" onClick={() => actionReviewAppeal(r.id, true)}>Terima Banding (Kembali ke Diterima)</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => actionReviewAppeal(r.id, false)}>Tolak Banding (Final)</button>
          <a href="#tugas" className="prose-link" onClick={() => { ui.akunTab = "banding"; }}>Lihat alasan banding di Ruang Tugas</a>
        </div>}
        {!r.appealUsed && r.appealStatus === "none" && u.role === "warga" && u.id === r.reporterId && canPerform(u, "appeal_rejected", { report: r }) && (
          <button type="button" className="btn btn-outline btn-sm" id="btn-appeal" onClick={() => actionSubmitAppeal(r.id)}>Ajukan Banding (1x)</button>
        )}
      </div>
    )}
  </>;
}

function showLightbox(r: Report) {
  const imgs: {src: string; cap: string}[] = [];
  if (r.beforePhoto) imgs.push({ src: r.beforePhoto, cap: photoLabel(r.beforePhoto, "Foto sebelum / laporan awal") });
  if (r.status === "tuntas" && r.afterPhoto) imgs.push({ src: r.afterPhoto, cap: photoLabel(r.afterPhoto, "Foto sesudah penanganan (Tuntas)") });
  openModal(
    `Dokumentasi ${r.id}`,
    "Metadata lokasi EXIF telah dihapus otomatis demi privasi pelapor.",
    `<div style="display:grid; gap:var(--s-4);">
      ${imgs.map((im) => `<figure style="margin:0;"><img src="${esc(im.src)}" alt="${esc(im.cap)}" style="width:100%; border-radius:var(--r-sm); display:block;" /><figcaption class="tag-subtle" style="margin-top:var(--s-1);">${esc(im.cap)}</figcaption></figure>`).join("")}
      <button type="button" class="btn btn-outline btn-block" id="lb-close">Tutup Pratinjau</button>
    </div>`,
    (root) => { root.querySelector("#lb-close").addEventListener("click", closeModal); }
  );
}

function confirmFollow(r: Report) {
  const already = getFollowedReportIds().includes(r.id);
  openModal(
    already ? "Berhenti memantau laporan?" : "Ikut pantau laporan ini?",
    `${r.id} · ${r.district}`,
    `
      <div class="field" style="gap:12px;">
        <p style="font-size:var(--text-sm); color:var(--ink-700); margin:0;">
          ${
            already
              ? "Anda tidak akan lagi menerima notifikasi perubahan status untuk laporan ini."
              : "Anda akan menerima notifikasi saat status laporan ini diperbarui atau ditandai Tuntas."
          }
        </p>
        <div style="background:var(--surface-panel); border:1px solid var(--border); border-radius:6px; padding:10px 12px; font-size:var(--text-xs);">
          <strong style="display:block; color:var(--ink-900); margin-bottom:2px;">${esc(r.id)}</strong>
          <span style="color:var(--ink-700);">${esc(r.title)}</span>
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; border-top:1px solid var(--border-hairline); padding-top:10px;">
          <button type="button" class="btn btn-outline" id="follow-cancel">Batal</button>
          <button type="button" class="btn ${already ? "btn-danger-solid" : "btn-primary"}" id="follow-confirm">
            ${already ? "Ya, Berhenti Pantau" : "Ya, Ikut Pantau"}
          </button>
        </div>
      </div>
    `,
    (root) => {
      root.querySelector("#follow-cancel").addEventListener("click", closeModal);
      root.querySelector("#follow-confirm").addEventListener("click", () => {
        if (setReportFollowed(r, !already))
          showToast(already ? `Berhenti memantau ${r.id}.` : `Memantau pembaruan ${r.id}.`);
        saveState();
        closeModal();
        renderRoute();
      });
    }
  );
}

function PhotoEvidence({ report: r }: ReportProps) {
  const [split, setSplit] = useState(50);
  const after = r.status === "tuntas" ? r.afterPhoto : null;
  return (
    <section className="panel" aria-label="Dokumentasi foto bukti">
      <div className="panel-head">
        <h2 className="panel-title">Dokumentasi &amp; Bukti Terbuka</h2>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--s-2)" }}>
          <span className="tag-subtle">EXIF dihapus otomatis</span>
          {(after || r.beforePhoto) && <button type="button" className="btn btn-outline btn-sm" id="btn-lightbox" onClick={() => showLightbox(r)}>Lihat Penuh</button>}
        </div>
      </div>
      <div className="panel-pad">
        {r.beforePhoto && after ? <>
          <div className="compare-box" id="compare-box">
            <img src={after} alt={`Kondisi sesudah penanganan ${r.id}`} width="760" height="475" fetchPriority="high" />
            <div className="compare-before" id="compare-before" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              <img src={r.beforePhoto} alt={`Kondisi sebelum penanganan ${r.id}`} width="760" height="475" />
            </div>
            <div className="compare-divider" id="compare-divider" style={{ left: `${split}%` }}>
              <div className="compare-knob" aria-hidden="true">&harr;</div>
            </div>
            <span className="compare-label compare-label-left">{photoLabel(r.beforePhoto, "Sebelum")}</span>
            <span className="compare-label compare-label-right">{photoLabel(after, "Sesudah (Tuntas)")}</span>
            <input type="range" min="5" max="95" defaultValue="50" className="compare-range" id="compare-range"
              aria-label="Geser perbandingan foto sebelum dan sesudah" onInput={e => setSplit(Number(e.currentTarget.value))} />
          </div>
          <p className="field-hint" style={{ marginTop: "var(--s-2)" }}>Geser pembatas tengah dengan kursor, sentuhan, atau tombol panah keyboard.</p>
        </> : (r.beforePhoto || after) ? (
          <figure className="dossier-single-photo" style={{ margin: 0 }}>
            <img src={after || r.beforePhoto} alt={`Foto kondisi laporan ${r.id}`} width="760" height="475" fetchPriority="high" />
            <figcaption className="field-hint">{photoLabel(after || r.beforePhoto, after ? "Sesudah penanganan (Tuntas)" : "Sebelum / laporan awal")}</figcaption>
          </figure>
        ) : <div className="empty-state"><p>Belum ada foto kondisi aktif yang dilampirkan.</p></div>}
        <EvidenceHistory report={r} />
      </div>
    </section>
  );
}

function ReportProgress({ report: r }: ReportProps) {
  const statusMeta = DATA.STATUS_META[r.status] || DATA.STATUS_META.diterima;
  const stepIdx = ["diverifikasi", "dialihkan", "dibuka_kembali"].includes(r.status) ? 2 : r.status === "ditindaklanjuti" ? 3 : r.status === "tuntas" ? 4 : 1;
  const isExc = ["ditolak", "digabung", "dialihkan", "dibuka_kembali"].includes(r.status);
  const steps = ["Diterima", "Diverifikasi", "Ditindaklanjuti", "Tuntas"];
  return (
    <section className="panel dossier-stepper-card" aria-label="Tahap penanganan laporan">
      <div className="dossier-stepper-grid">
        {steps.map((label, index) => {
          const n = index + 1;
          const cls = n < stepIdx ? "is-done" : n === stepIdx ? (r.status === "tuntas" ? "is-tuntas" : isExc ? "is-warn" : "is-now") : "";
          return <div key={label} className={`dossier-step ${cls}`}>
            <span className="dossier-step-dot tabular">{n < stepIdx || r.status === "tuntas" ? "✓" : n}</span>
            <span className="dossier-step-lbl">{label}</span>
          </div>;
        })}
      </div>
      <p className="dossier-step-hint"><strong>{statusMeta.label}:</strong> {statusMeta.hint || "Pembaruan tercatat terbuka."}</p>
    </section>
  );
}

function RelatedRecords({ report: r }: ReportProps) {
  const merged = state.reports.filter(x => x.mergedInto === r.id && x.status === "digabung");
  const topic = state.discussions.find(d => d.linkedReportId === r.id && !d.hiddenByModerator);
  if (!merged.length && !topic) return null;
  return (
    <section className="panel" aria-label="Laporan dan diskusi terkait">
      <div className="panel-head"><h2 className="panel-title">Tautan Terkait</h2></div>
      <div className="ledger ledger-inside">
        {merged.map(ch => (
          <a key={ch.id} href={`#laporan/${ch.id}`} className="ledger-row">
            <div className="ledger-main">
              <div className="ledger-top"><span className="dossier-code">{ch.id}</span><span className="badge badge-digabung">Duplikat Digabung</span></div>{" "}
              <div className="ledger-title" style={{ fontSize: "var(--text-sm)" }}>{ch.title}</div>
            </div>
          </a>
        ))}
        {topic && (
          <a href={`#musyawarah/${topic.id}`} className="ledger-row">
            <div className="ledger-main">
              <div className="ledger-top"><span className="badge badge-diverifikasi">Forum Warga</span><span className="tag-subtle tabular">{visibleCommentCount(topic.comments)} tanggapan</span></div>{" "}
              <div className="ledger-title" style={{ fontSize: "var(--text-sm)" }}>{topic.title}</div>
            </div>
          </a>
        )}
      </div>
    </section>
  );
}

function StatusTimeline({ report: r }: ReportProps) {
  const records = publicReportTimeline(r.timeline);
  return (
    <section className="panel" aria-label="Linimasa penanganan">
      <div className="panel-head">
        <h2 className="panel-title">Riwayat Status Publik ({records.length})</h2>
      </div>
      <div className="panel-pad">
        <ol className="timeline">
          {records.map((ev, i) => {
            const meta = DATA.STATUS_META[ev.status] || DATA.STATUS_META.diterima;
            return (
              <li key={i} className="timeline-item">
                <span className={`timeline-dot ${meta.dotClass}`} aria-hidden="true" />
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--s-2)", marginBottom: "var(--s-1)" }}>
                  <strong style={{ fontSize: "var(--text-sm)" }}>{meta.label}</strong>
                  <span className="tag-subtle tabular">{ev.at}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function ReportLocation({ report: r, user: u }: ReportProps & { user: PortalUser }) {
  const isFollowed = getFollowedReportIds(u.id).includes(r.id);
  const relatedTopic = state.discussions.find((d: DiscussionRecord) => d.linkedReportId === r.id && !d.hiddenByModerator);
  useLayoutEffect(() => {
    const map = createLeafletMap("detail-map", [r.lat, r.lng], 15, "standard");
    if (map) window.L.marker([r.lat, r.lng], { icon: createPinIcon(r) }).addTo(map);
  }, [r]);

  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Lokasi Laporan</h2>
        <span className="tag-subtle">{r.kelurahan ? `Kel. ${r.kelurahan}, ` : ""}{r.district}</span>
      </div>
      <div style={{ height: 200, borderBottom: "1px solid var(--border)" }}>
        <div id="detail-map" />
      </div>
      <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-700)", marginBottom: "var(--s-1)" }}>{r.address}</p>
        <a href="#peta" className="btn btn-outline btn-block">Buka di Peta Penuh</a>
        {(u.role === "warga" && r.reporterId !== u.id) || u.role === "guest" ? (
          <button type="button" className={`btn ${isFollowed ? "btn-teal" : "btn-outline"} btn-block`} id="btn-follow" onClick={() => requireLoginOrRun("memantau laporan", () => confirmFollow(r))}>
            {isFollowed ? `✓ Dipantau (${r.followers} warga)` : `Ikut Pantau (${r.followers} warga)`}
          </button>
        ) : <div className="tag-subtle" style={{ textAlign: "center", padding: "6px 8px", background: "var(--surface-panel)", borderRadius: 6 }}>{r.followers} warga memantau laporan ini</div>}
        {r.status === "tuntas" && (u.role === "warga" || u.role === "guest") && <>
          <button type="button" className="btn btn-danger-outline btn-block" id="btn-dispute" onClick={() => actionDisputeTuntas(r.id)}>Belum Selesai? Sanggah</button>
          {r.disputeWindowLabel && !r.disputeWindowLabel.startsWith("[") && <span className="field-hint" style={{ textAlign: "center" }}>Batas sanggah: {r.disputeWindowLabel}</span>}
        </>}
        {relatedTopic
          ? <a href={`#musyawarah/${relatedTopic.id}`} className="btn btn-ghost btn-block">Diskusi Forum Warga ({visibleCommentCount(relatedTopic.comments)})</a>
          : <a href="#musyawarah" className="btn btn-ghost btn-block">Bahas di Forum Warga</a>}
      </div>
    </section>
  );
}

export function ReportDetail({ reportId }: { reportId: string }) {
  const r: Report | undefined = findReport(reportId);
  if (!r) return (
    <div className="container">
      <div className="empty-state">
        <h1>Laporan tidak ditemukan</h1>
        <p>Kode laporan yang diminta tidak tercatat pada sesi aktif.</p>
        <a href="#peta" className="btn btn-primary">Kembali ke Peta</a>
      </div>
    </div>
  );

  const u = getUser();
  return (
    <div className="container">
      <nav aria-label="Breadcrumb" className="detail-breadcrumb">
        <div className="detail-crumb-links">
          <a href={u.role === "guest" ? "#peta" : "#dashboard"} className="btn btn-outline btn-sm">&larr; Kembali</a>
          <a href="#peta" className="prose-link">Peta</a>
          <span aria-hidden="true">/</span>
          <a href="#laporan" className="prose-link">Daftar Laporan</a>
          <span aria-hidden="true">/</span>
          <span className="dossier-code">{r.id}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--s-2)", flexWrap: "wrap" }}>
          <span className="tag-subtle tabular">Pembaruan: {r.updatedAt}</span>
          <button type="button" className="btn btn-outline btn-sm" id="btn-copy-code" onClick={() => {
            try { void navigator.clipboard.writeText(r.id); } catch (_) {}
            showToast(`Kode ${r.id} disalin.`, "success");
          }}>Salin Kode</button>
        </div>
      </nav>
      <StatusBanners report={r} user={u} />
      <ReportProgress report={r} />
      <div className="grid-12">
        <div className="col-8" style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)" }}>
          <article className="panel panel-pad">
            <div className="ledger-top" style={{ marginBottom: "var(--s-3)" }}>
              {parseMarkup(renderStatusBadge(r.status))}
              {r.urgency === "kritis" && <span className="escalate-flag">Urgensi: Kritis</span>}
              {r.urgency === "tinggi" && <span className="badge badge-ditindaklanjuti">Urgensi: Tinggi</span>}
              {r.urgency !== "kritis" && r.urgency !== "tinggi" && <span className="tag-subtle">Urgensi: Normal</span>}
              {parseMarkup(renderCategoryTag(r.category))}
            </div>
            <h1 style={{ marginBottom: "var(--s-3)" }}>{r.title}</h1>
            <p style={{ marginBottom: "var(--s-4)", color: "var(--ink-700)" }}>{r.description}</p>
            <dl className="dossier-meta-grid">
              <div><dt>Penanggung Jawab</dt><dd>{r.assignedTo}</dd></div>
              {r.pendingTransfer && <div><dt>Menunggu Penerimaan</dt><dd>{r.pendingTransfer.to}</dd></div>}
              <div><dt>Identitas Pelapor</dt><dd>{r.reporterPublicLabel}</dd></div>
              <div><dt>Tanggal Masuk</dt><dd className="tabular">{r.createdAt || r.updatedAt}</dd></div>
              <div><dt>Riwayat Pengalihan</dt><dd className="tabular">{r.transferCount || 0} dari maks. 2 kali</dd></div>

              <div><dt>Pemantau Warga</dt><dd className="tabular">{r.followers} warga</dd></div>
            </dl>
          </article>
          <PhotoEvidence report={r} />
          <RelatedRecords report={r} />
          <StatusTimeline report={r} />
          <TransferLog entries={r.transferHistory} user={u} />
        </div>
        <aside className="col-4 sticky-col" style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)" }}>
          <ReportLocation report={r} user={u} />
          <RoleActions report={r} user={u} />
        </aside>
      </div>
    </div>
  );
}

export function renderReportDetailView(_main: HTMLElement, reportId: string) {
  renderMarkup(<ReportDetail reportId={reportId} />);
}
