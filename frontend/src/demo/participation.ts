/** Volunteer registrations belong to the active demo account, not the entire browser. */
type Memberships = { communities: string[]; campaigns: string[] };
type MembershipKind = keyof Memberships;
export function membershipsFor(userId: string): Memberships {
  state.participationByUser ??= {
    "warga-1": { communities: [...(state.joinedCommunityIds || [])], campaigns: [...(state.joinedCampaignIds || [])] },
  };
  return state.participationByUser[userId] ??= { communities: [], campaigns: [] };
}

export function hasMembership(kind: MembershipKind, id: string) {
  const u = getUser();
  return Boolean(u.id && u.role !== "guest" && membershipsFor(u.id)[kind].includes(id));
}

type Participation = { id: string; title: string; district: string; kind: MembershipKind; count: number; quota?: number; update: (delta: number) => void };

export function toggleParticipation({ id, title, district, kind, count, quota, update }: Participation) {
  const campaign = kind === "campaigns";
  requireLoginOrRun(campaign ? "mendaftar sebagai relawan" : "bergabung ke komunitas", () => {
    const u = getUser();
    if (!(u.id && ["warga", "komunitas"].includes(u.role))) {
      showToast("Pendaftaran hanya untuk akun Warga atau Komunitas.");
      return;
    }
    const ids = membershipsFor(u.id)[kind];
    const joined = ids.includes(id);
    if (!joined && quota !== undefined && count >= quota) {
      showToast("Kuota relawan sudah penuh.", "warning");
      return;
    }
    const action = campaign
      ? (joined ? "Batalkan pendaftaran relawan" : "Daftar sebagai relawan")
      : (joined ? "Keluar dari komunitas" : "Gabung komunitas");
    openConfirmModal({
      title: action + "?", subtitle: title, detailLabel: district,
      detailText: "Ini simulasi lokal. Tidak ada informasi yang dikirim kepada penyelenggara.",
      confirmLabel: action, confirmClass: joined ? "btn-danger-solid" : "btn-primary",
      onConfirm: () => {
        if (getUser().id !== u.id || ids.includes(id) !== joined) return;
        if (joined) ids.splice(ids.indexOf(id), 1); else ids.push(id);
        update(joined ? -1 : 1);
        const message = campaign
          ? (joined ? "Pendaftaran relawan dibatalkan" : "Terdaftar sebagai relawan")
          : (joined ? "Keluar dari komunitas" : "Bergabung dengan komunitas");
        addAudit(message + ": " + title, { entityType: campaign ? "campaign" : "community", entityId: id });
        addNotification(message + ": " + title + " (demo).", campaign ? "#komunitas/kampanye" : "#komunitas", null, u.id);
        saveState(); updateChrome(); renderRoute(); showToast(message + ".");
      },
    });
  });
}
