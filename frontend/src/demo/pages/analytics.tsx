import type { ReactNode } from "react";
import { renderMarkup } from "../renderMarkup";

interface AnalyticsProps {
  reports: PortalState["reports"];
  districts: Dataset["DISTRICTS"];
  statuses: Dataset["STATUS_META"];
  categories: Dataset["CATEGORIES"];
}

function showOnMap(filter: "district" | "category" | "status", value: string) {
  ui.mapFilters = {
    q: "", category: "all", status: "all", urgency: "all", district: "all", kelurahan: "all",
    [filter]: value,
  };
  window.location.hash = "#peta";
}

function DistrictTable({ reports, districts }: Pick<AnalyticsProps, "reports" | "districts">) {
  return (
    <div className="table-region" tabIndex={0} role="region" aria-label="Kecamatan mana yang memiliki laporan kritis tertinggi" style={{ marginBottom: 24 }}>
      <table className="civic-table is-stackable">
        <thead>
          <tr>
            <th>Kecamatan</th>
            <th>Total Laporan</th>
            <th>Masih Diproses</th>
            <th>Urgensi Kritis Aktif</th>
            <th>Tuntas</th>
          </tr>
        </thead>
        <tbody>
          {districts.map((district) => {
            const items = reports.filter((r) => r.district === district);
            const inProgress = items.filter((r) => !["tuntas", "ditolak", "digabung"].includes(r.status));
            const active = inProgress.length;
            const complete = items.filter((r) => r.status === "tuntas").length;
            const critical = inProgress.filter((r) => r.urgency === "kritis").length;
            return (
              <tr key={district}>
                <td data-label="Kecamatan">
                  <button type="button" className="prose-link" data-ana-dist={district}
                    style={{ background: "none", border: 0, padding: 0, fontWeight: 700 }}
                    onClick={() => showOnMap("district", district)}>{district}</button>{" "}
                  <span className="tag-subtle tabular">{`(${getKelurahanList(district).length} kel.)`}</span>
                </td>
                <td data-label="Total" className="tabular">{items.length}</td>
                <td data-label="Diproses" className="tabular">{active}</td>
                <td data-label="Kritis" className="tabular">
                  {critical > 0 ? <span className="escalate-flag">{`${critical} titik`}</span> : "0"}
                </td>
                <td data-label="Tuntas" className="tabular">{complete}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface FilterBarProps {
  filter: "status" | "category";
  value: string;
  count: number;
  total: number;
  color: string;
  children: ReactNode;
}

function FilterBar({ filter, value, count, total, color, children }: FilterBarProps) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  const isStatus = filter === "status";

  return (
    <button type="button" className="bar-row" data-ana-status={isStatus ? value : undefined}
      data-ana-cat={isStatus ? undefined : value} onClick={() => showOnMap(filter, value)}
      style={{ background: "none", border: 0, padding: "3px 0", textAlign: "left", width: "100%" }}>
      <div className="bar-row-head">
        {children}
        <span className="tabular">{`${count}${isStatus ? " laporan" : ""} (${pct}%)`}</span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </button>
  );
}

function AnalyticsView({ reports, districts, statuses, categories }: AnalyticsProps) {
  const total = reports.length;
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1>Sebaran Wilayah &amp; Beban Penanganan</h1>
          <p>{`Statistik demo dihitung dari ${total} laporan pada perangkat ini, bukan angka resmi Pemkot. Pilih baris status atau kategori untuk memfilter peta secara langsung.`}</p>
        </div>
        <a href="#peta" className="btn btn-outline btn-sm">Buka Peta</a>
      </div>
      <DistrictTable reports={reports} districts={districts} />
      <div className="grid-12">
        <section className="panel col-7">
          <div className="panel-head"><h2 className="panel-title">Sebaran Tahap Penanganan Laporan</h2></div>
          <div className="panel-pad bar-list">
            {Object.entries(statuses).map(([key, meta]) => (
              <FilterBar key={key} filter="status" value={meta.key}
                count={reports.filter((r) => r.status === key).length} total={total}
                color={meta.key === "tuntas" ? "var(--teal-700)" : meta.key === "ditolak" ? "var(--danger)" : "var(--navy-700)"}>
                <span>{`${meta.label} `}<span className="tag-subtle">{meta.group === "utama" ? "(Utama)" : "(Pengecualian)"}</span></span>
              </FilterBar>
            ))}
          </div>
        </section>
        <section className="panel col-5">
          <div className="panel-head"><h2 className="panel-title">Jenis masalah apa yang paling banyak dilaporkan?</h2></div>
          <div className="panel-pad bar-list">
            {categories.map((category) => (
              <FilterBar key={category.id} filter="category" value={category.id}
                count={reports.filter((r) => r.category === category.id).length} total={total} color={category.color}>
                <span className="cat-tag">
                  <span className="cat-dot" style={{ background: category.color }} aria-hidden="true" />
                  <span>{category.label}</span>
                </span>
              </FilterBar>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function renderAnalyticsView(_main: HTMLElement) {
  renderMarkup(
    <AnalyticsView reports={state.reports} districts={DATA.DISTRICTS}
      statuses={DATA.STATUS_META} categories={DATA.CATEGORIES} />
  );
}
