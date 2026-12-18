import { hasMembership, toggleParticipation } from "../participation";

interface Campaign {
  id: string;
  title: string;
  district: string;
  photo: string;
  summary: string;
  organizer: string;
  waGroupUrl?: string;
  status: string;
  targetLabel: string;
  progress: number;
  volunteers: number;
  quota: number;
}

function CampaignCard({ campaign, staff }: { campaign: Campaign; staff: boolean }) {
  const joined = hasMembership("campaigns", campaign.id);
  const isFull = !joined && campaign.volunteers >= campaign.quota;
  return (
    <article className="svc-digital-card">
      <div className="svc-digital-media">
        <img src={campaign.photo} alt={campaign.title} width="380" height="240" loading="lazy" />
      </div>
      <div className="svc-digital-body">
        <div>
          <div className="ledger-top" style={{ marginBottom: 6 }}>
            <span className="badge badge-tuntas">{campaign.status}</span>
            <span className="tag-subtle">{campaign.district}</span>
            {isFull && <span className="badge badge-ditolak">Kuota Penuh</span>}
          </div>
          <h3 style={{ marginBottom: 6 }}>{campaign.title}</h3>
          <p style={{ fontSize: "var(--text-xs)", marginBottom: 10 }}>{campaign.summary}</p>
          <span className="tag-subtle">{campaign.organizer} · Target kegiatan: {campaign.targetLabel}</span>
        </div>
        <div className="svc-foot">
          <span className="tag-subtle tabular"><strong>{campaign.volunteers}</strong>/{campaign.quota} relawan warga</span>
          {staff ? (
            <span className="tag-subtle">Mode Pantau</span>
          ) : isFull ? (
            <button type="button" className="btn btn-outline btn-sm" disabled>Kuota Penuh</button>
          ) : (
            <button type="button" className={`btn ${joined ? "btn-teal" : "btn-primary"} btn-sm`}
              data-join-cmp={campaign.id} onClick={() => toggleParticipation({ id: campaign.id, title: campaign.title, district: campaign.district, kind: "campaigns", count: campaign.volunteers, quota: campaign.quota, update: delta => { campaign.volunteers = Math.max(0, campaign.volunteers + delta); } })}>
              {joined ? "Terdaftar Relawan" : "Daftar Relawan"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function CampaignSection({staff}: {staff: boolean}) {
  const campaigns = state.campaigns || [];
  return (
    <section id="kampanye-relawan" aria-labelledby="kampanye-heading">
      <div className="section-head"><h2 id="kampanye-heading">Kampanye &amp; Relawan ({campaigns.length})</h2></div>
      <div className="grid-cards">{campaigns.map(c => <CampaignCard key={c.id} campaign={c} staff={staff} />)}</div>
    </section>
  );
}
