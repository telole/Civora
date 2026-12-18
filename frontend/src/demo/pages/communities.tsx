import { renderMarkup } from "../renderMarkup";

import { hasMembership, toggleParticipation } from "../participation";
import { CampaignSection } from "./campaigns";

interface Community {
  id: string;
  name: string;
  district: string;
  focus: string;
  members: number;
  verifiedReports: number;
  photo: string;
  description: string;
  waGroupUrl?: string;
}

function CommunityCard({ community, staff }: { community: Community; staff: boolean }) {
  const joined = hasMembership("communities", community.id);
  return (
    <article className="panel" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ aspectRatio: "16/9", background: "var(--surface-panel)", borderBottom: "1px solid var(--border-hairline)", overflow: "hidden" }}>
        <img src={community.photo} alt={community.name} width="400" height="225" loading="lazy"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </div>
      <div style={{ padding: "var(--s-4)", display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
        <div className="ledger-top">
          <span className="badge badge-tuntas">{community.district}</span>
          <span className="tag-subtle">{community.focus}</span>
        </div>
        <h3 style={{ fontSize: "var(--text-base)" }}>{community.name}</h3>
        <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-700)" }}>{community.description}</p>
        <div className="svc-foot" style={{ marginTop: "auto" }}>
          <span className="tag-subtle tabular"><strong>{community.members}</strong> anggota &middot; {community.verifiedReports} verifikasi</span>
          {staff ? (
            <span className="tag-subtle">Mode Pantau</span>
          ) : (
            <button type="button" className={`btn ${joined ? "btn-teal" : "btn-primary"} btn-sm`}
              data-join-com={community.id} onClick={() => toggleParticipation({ id: community.id, title: community.name, district: community.district, kind: "communities", count: community.members, update: delta => { community.members = Math.max(0, community.members + delta); } })}>
              {joined ? "✓ Sudah Gabung" : "+ Gabung"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Communities() {
  const { role } = getUser();
  const staff = role === "petugas" || role === "admin";
  const communities: Community[] = state.communities || DATA.COMMUNITIES;
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1>Komunitas Kota Semarang</h1>
          <p>Kenali komunitas wilayah dan pilih kampanye untuk menjadi relawan. Keanggotaan dan pendaftaran di sini hanya simulasi.</p>
        </div>
        <a href="#komunitas/kampanye" className="btn btn-outline btn-sm" onClick={() => document.getElementById("kampanye-relawan")?.scrollIntoView()}>Lihat Kampanye &amp; Relawan</a>
      </div>
      <div className="section-head"><h2>{`Komunitas Wilayah Terdaftar (${communities.length})`}</h2></div>
      <div className="grid-cards grid-cards-3" style={{ marginBottom: 28 }}>
        {communities.map((community) => <CommunityCard key={community.id} community={community} staff={staff} />)}
      </div>
      <CampaignSection staff={staff} />
    </div>
  );
}

export function renderCommunitiesView(_main: HTMLElement) {
  renderMarkup(<Communities />);
}
