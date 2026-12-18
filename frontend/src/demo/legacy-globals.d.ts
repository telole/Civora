/** Runtime contract for the unchanged classic-script interaction adapters. */
type Dataset = typeof import('./data').default;
type RoleName = keyof Dataset["ROLES"];
type CategoryRecord = Dataset["CATEGORIES"][number];
interface EvidenceCycle {
  cycle: number; closedAt: string | null; closedBy: string | null; closeNote: string | null;
  afterPhoto: string | null; disputeAt: string | null; disputeBy: string | null;
  disputeReason: string | null; disputePhoto: string | null;
}
type ReportRecord = Dataset["REPORTS"][number] & { appealUsed?: boolean; evidenceHistory?: EvidenceCycle[]; escalationReason?: string;  pendingTransfer?: import("./report-transfers").ReportTransfer | null; transferHistory?: import("./report-transfers").ReportTransferLog[] };
type DiscussionRecord = Dataset["DISCUSSIONS"][number];
type DemoAccount = { role: string; name: string; id: string; email?: string; phone?: string; phoneMasked?: string; password?: string; avatar?: string; desc?: string; roleTag?: string };
type LegacyAccount = Partial<DemoAccount> & { role: string; name?: string; id?: string };
type PortalUser = Omit<Dataset["ROLES"][RoleName], "role"> & {
  role: RoleName; email?: string; authMethod?: string; phoneMasked?: string; agency?: string; wilayah?: string;
};
interface PortalAuthDraft {
  tab?: string; step?: 1 | 2; email?: string; password?: string; name?: string;
  phone?: string; otpCode?: string; otpAccount?: LegacyAccount; otpMethod?: string;
  [key: string]: any;
}
interface PortalUI {
  sheetExpanded: boolean; selectedReportId: string | null; motionPaused: boolean;
  mapLayer: string; directoryMode: string; mapDisplayMode: string; mapShowPins: boolean; mapShowHeat: boolean; mapLayersOpen: boolean;
  mapFilters: { q: string; category: string; status: string; urgency: string; district: string; kelurahan: string };
  serviceFilters: { q: string; type: "all" | "formulir_digital" | "katalog_loket" };
  discussionTab?: string; discussionSort?: string; discussionDistrict: string; akunTab: string;
  detailTimelineFilter?: string; petugasSelectedId: string | null; returnHash: string | null; authNotice: string;
  auth: PortalAuthDraft | null; pendingActionAfterOtp: (() => void) | null; sidebarMoreOpen: boolean;
}
interface PortalState {
  schemaVersion: number; currentRole: string; session: (LegacyAccount & { userId?: string; verifiedAt?: string; authMethod?: string }) | null;
  registeredUsers?: LegacyAccount[]; rbacMatrix: Dataset["RBAC_MATRIX"]; reports: ReportRecord[]; discussions: DiscussionRecord[];
  events: Dataset["COMMUNITY_EVENTS"]; communities: Dataset["COMMUNITIES"]; campaigns: Dataset["CAMPAIGNS"];
  serviceTickets: import("./service-workflow").ServiceTicket[]; auditLog: Dataset["INITIAL_AUDIT_LOG"];
  followedByUser?: Record<string, string[]>; followedIds?: string[]; supportedDiscussionIds: string[]; supportedCommentIds: string[]; joinedEventIds: string[];
  joinedCommunityIds: string[]; joinedCampaignIds: string[];
  participationByUser?: Record<string, { communities: string[]; campaigns: string[] }>;
  notifications: PortalNotification[];
  accountPrefs?: { displayName?: string; district: string; defaultAnonymous?: boolean; statusNotif: boolean };
  preferences?: { largeText?: boolean; reducedMotion?: boolean; [key: string]: boolean | undefined };
}
declare const DATA: Dataset;
declare let state: PortalState;
declare const ui: PortalUI;
declare const STATE_KEY: string;
declare const DRAFT_KEY: string;
declare let bootSchemaResetToast: boolean;
declare const SEMARANG_CENTER: import('leaflet').LatLngTuple;
declare const LANDMARKS: { label: string; lat: number; lng: number; district: string; address: string }[];
interface Window { L: typeof import('leaflet'); CIVORA_DATA: Dataset }
declare function esc(input: unknown): string;
declare function getCategory(id: string): CategoryRecord;
declare function getCategoryLabel(id: string): string;
declare function getCategoryColor(id: string): string;
declare function getCategoryIcon(id: string, size?: number): string;
declare function renderCategoryTag(id: string): string;
declare function renderStatusBadge(id: string): string;
declare function statusIconSvg(id: string): string;
declare function renderDraftRecoveryStrip(): string;
declare function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number;
declare function showToast(text: string, variant?: string): void;
declare function openModal(title: string, subtitle: string, markup: string, bind?: (root: HTMLElement) => void): void;
declare function closeModal(): void;
declare function requireLoginOrRun(label: string, run: () => void, capability?: string): void;
declare function requireCapOrRun(label: string, capability: string, run: () => void): void;
declare function canRole(role: string, capability: string): boolean;
declare function isAuthenticated(): boolean;
declare function getUser(): PortalUser;
declare function getFollowedReportIds(userId?: string): string[];
declare function setReportFollowed(report: ReportRecord, follow: boolean): boolean;
declare function getAllAccounts(): LegacyAccount[];
declare function authenticateCredentials(email: string, password: string): { ok: boolean; account?: LegacyAccount; error?: string };
declare function registerCitizenAccount(input: { name: string; email: string; phone: string; password: string }): { ok: boolean; error?: string; account?: LegacyAccount };
declare function persistRegisteredAccount(account: LegacyAccount): void;
declare function generateOtpCode(): string;
declare function completeLoginSession(account: LegacyAccount, method?: string): void;
declare function logoutSession(): void;
declare function maskPhoneDisplay(text: string): string;
declare function saveState(): boolean;
declare function loadDraft(): any;
declare function saveDraft(draft: object): void;
declare function clearDraft(): void;
declare function nowLabel(): string;
declare function addAudit(text: string, meta?: { entityType?: string; entityId?: string; before?: unknown; after?: unknown; note?: string }): void;
declare function addNotification(text: string, link?: string, tab?: string, targetUserId?: string | string[]): void;
declare function stripExifAndCompress(file: File): Promise<string>;
declare function destroyMaps(): void;
declare function createLeafletMap(id: string, center: import('leaflet').LatLngExpression, zoom: number, layer?: string): import('leaflet').Map | null;
declare function createPinIcon(opts: string | { category: string; status: string; urgency?: string }, reference?: boolean): import('leaflet').DivIcon;
declare function findReport(id: string): ReportRecord | undefined;
declare function canCloseReport(report: { verifierId?: string; assignedTo: string; status?: string; verifiedBy?: string }, user: { role: string; id?: string; agency?: string }): { ok: boolean; reason?: string };
declare function actionVerifyReport(id: string): void;
declare function actionCancelVerify(id: string): void;
declare function actionStartFollowUp(id: string): void;
declare function actionDecideTransfer(id: string, accept: boolean): void;
declare function actionTransferReport(id: string): void;
declare function actionCloseTuntas(id: string): void;
declare function actionDisputeTuntas(id: string): void;
declare function actionRejectReport(id: string): void;
declare function actionSubmitAppeal(id: string): void;
declare function actionReviewAppeal(id: string, approve: boolean): void;
declare function getMergeCandidates(report: { id: string; district: string }, actor: { role: string; agency?: string }): ReportRecord[];
declare function actionMergeReport(id: string): void;
declare function actionUnmergeReport(id: string): void;
declare function finishIntro(): void;
declare function playIntroCurtain(force?: boolean): void;
declare function openDemoModeModal(): void;
declare function navigate(hash: string): void;
declare function updateChrome(): void;
declare function renderRoute(): void;
declare function closeMobileSidebar(): void;
declare function openGlobalSearchModal(): void;
declare function toggleMotionPause(): void;

interface PortalNotification { id: string; userId: string; at: string; atIso?: string; text: string; link: string; tab?: string; read: boolean }
type QueueCounts = { komVerify: number; komTasks: number; petQueue: number; petSvc: number; admEsc: number; admAppeal: number; admMerged: number; admMod: number };
declare function getRoleQueueCounts(): QueueCounts;
declare function canPerform(actor: { role: string; id?: string; agency?: string }, perm: string, context?: object): boolean;
declare function canRoleByRbac(role: string, perm: string, context?: object): boolean;
declare function getRbacMatrix(): Dataset["RBAC_MATRIX"];
declare function getRbacValue(role: string, key: string): string;
declare function getUserNotifications(userId?: string | null): PortalNotification[];
declare function getUnreadNotificationCount(userId?: string | null): number;
declare function setActiveRole(role: string, principalId?: string): void;
declare function roleToUserId(role: string): string | null;
declare function toCanonicalStatus(raw: string): string;
declare function toStatusKey(raw: string): string;
declare function getKelurahanList(district: string): string[];
declare function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number;
declare function nowIsoUtc(): string;
declare function renderUrgencyBadge(urgency: string): string;
declare function sortReportsByPriority<T extends { urgency?: string; createdAt?: string; updatedAt?: string }>(list: T[]): T[];
declare function setFieldError(input: HTMLElement | null, error: HTMLElement | null, message: string): void;
declare function formatRelativeTime(value: string): string;
declare function renderRelativeTime(value: string): string;
declare function refreshRelativeTimes(): void;
declare function syncOfflineBar(): void;
declare function addReportHeatmapLayer(map: import('leaflet').Map, reports: { lat: number; lng: number; status?: string; urgency?: string }[]): import('leaflet').Layer | null;
declare function openConfirmModal(opts: { title?: string; subtitle?: string; message?: string; detailLabel?: string; detailText?: string; confirmLabel?: string; cancelLabel?: string; confirmClass?: string; requireReason?: boolean; reasonLabel?: string; reasonPlaceholder?: string; onConfirm?: (reason: string) => void }): void;
declare function openWaGroupJoinModal(opts: { already?: boolean; entityLabel?: string; title?: string; subtitle?: string; description?: string; photo?: string; waUrl?: string; groupName?: string; statsText?: string; onJoin?: () => void; onLeave?: () => void }): void;
declare function openFlagContentModal(opts: { title?: string; subtitle?: string; subjectLabel?: string; subjectText?: string; onConfirm?: (result: { reason: string; detail: string }) => void }): void;
declare function transitionReport(report: { id: string }, event: string, actor: { role: string; id?: string; agency?: string }, payload?: object): { ok: boolean; error?: string; reason?: string };

declare const URG_WARN_SVG: string;
declare function getReportHeatWeight(report: { status?: string; urgency?: string }): number;
