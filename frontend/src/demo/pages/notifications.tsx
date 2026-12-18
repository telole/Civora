import { parseMarkup, renderMarkup } from "../renderMarkup";

function Notifications({ list }: { list: PortalNotification[] }) {
  const unreadCount = list.filter((n) => !n.read).length;
  const summary = unreadCount > 0
    ? `${unreadCount} pemberitahuan belum dibaca.`
    : "Semua pemberitahuan sudah dibaca.";

  function markAllRead() {
    list.forEach((item) => { item.read = true; });
    saveState();
    updateChrome();
    showToast("Semua notifikasi ditandai sudah dibaca.");
    renderRoute();
  }

  function openNotification(item: PortalNotification) {
    if (!item.read) {
      item.read = true;
      saveState();
      updateChrome();
    }
    if (item.tab) ui.akunTab = item.tab;
  }

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1>Pusat Notifikasi</h1>
          <p>{`${summary} Riwayat pembaruan laporan, layanan harian, komunitas, dan Forum Warga.`}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-primary btn-sm" id="btn-mark-all-read" onClick={markAllRead}>
              Tandai Semua Dibaca
            </button>
          )}
          <a href="#dashboard" className="btn btn-outline btn-sm">Kembali ke Beranda</a>
        </div>
      </div>
      {list.length === 0 ? (
        <div className="empty-state">
          <h2>Belum ada notifikasi</h2>
          <p>Setiap perubahan status laporan, tiket layanan, atau pendaftaran kegiatan akan tercatat otomatis di sini.</p>
          <a href="#peta" className="btn btn-primary btn-sm">Pantau Laporan di Peta</a>
        </div>
      ) : (
        <div className="ledger">
          {list.map((item) => (
            <a
              key={item.id}
              href={item.link || "#dashboard"}
              className={`ledger-row notif-row ${item.read ? "is-read" : "is-unread"}`}
              data-notif-id={item.id}
              data-notif-tab={item.tab || undefined}
              onClick={() => openNotification(item)}
            >
              <div className="ledger-main">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {!item.read && <span className="notif-unread-dot" aria-label="Belum dibaca"></span>}
                  <span className="ledger-title" style={{ fontSize: "var(--text-sm)", fontWeight: item.read ? 500 : 700 }}>
                    {item.text}
                  </span>
                </div>
                <div className="ledger-sub">
                  {parseMarkup(renderRelativeTime(item.at))} &middot; <span className="tabular">{item.at}</span>
                </div>
              </div>
              <span className="ops-text-action">Buka</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function renderNotificationsView(_main: HTMLElement) {
  renderMarkup(<Notifications list={getUserNotifications()} />);
}
