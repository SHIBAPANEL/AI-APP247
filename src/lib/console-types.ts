export type ConsoleRole = "nano" | "alpha" | "admin";

export type ConsoleProfile = {
  id: string;
  displayName: string;
  username: string;
  referralCode: string;
  preferredNetwork: string;
  walletAddress: string;
  referredBy: string | null;
  joinedAt: string;
  leaderboardVisible: boolean;
  status: string;
};

export type ConsoleAdjustment = {
  id: string;
  direction: "credit" | "debit";
  amount: number;
  asset: string;
  reason: string;
  createdAt: string;
};

export type ConsoleTeamRequest = {
  id: string;
  direction: "apply" | "invite";
  status: string;
  otherName: string;
  otherUsername: string;
  awaitsMe: boolean;
  createdAt: string;
};

export type ConsolePosition = {
  id: string;
  planSlug: string;
  planName: string;
  asset: string;
  network: string;
  amount: number;
  mode: "simple" | "compound";
  status: string;
  lockDays: number;
  startedAt: string | null;
  maturesAt: string | null;
  principalReleasedAt?: string | null;
  createdAt: string;
};

export type ConsoleLedger = {
  id: string;
  asset: string;
  network: string;
  amount: number;
  status: string;
  detail: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewReason?: string;
};

export type ConsoleCommission = {
  id: string;
  depositId?: string | null;
  rate?: number | null;
  category?: string;
  reason?: string;
  level: number;
  amount: number;
  asset: string;
  status: string;
  createdAt: string;
};

export type ConsoleBadge = { key: string; name: string; awardedAt: string };

export type ConsoleAirdrop = {
  id: string;
  title: string;
  description: string;
  asset: string;
  amount: number;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
};

export type ConsoleTreeNode = {
  id: string;
  name: string;
  code: string;
  depth: number;
  joinedAt: string;
};

export type ConsoleSnapshot = {
  profile: ConsoleProfile;
  roles: ConsoleRole[];
  isAdmin: boolean;
  positions: ConsolePosition[];
  deposits: ConsoleLedger[];
  withdrawals: ConsoleLedger[];
  commissions: ConsoleCommission[];
  badges: ConsoleBadge[];
  kycStatus: string;
  kycReviewReason?: string;
  airdrops: ConsoleAirdrop[];
  referral: { direct: number; total: number; tree: ConsoleTreeNode[]; status: "ready" | "unavailable" };
  teamRequestsStatus: "ready" | "unavailable";
  leader: { name: string; username: string } | null;
  teamRequests: ConsoleTeamRequest[];
  activeDirectStakers: number;
  nominations: AlphaNomination[];
  adjustments: ConsoleAdjustment[];
  balance: number;
};

export type AdminMember = {
  id: string;
  leaderId: string | null;
  name: string;
  username: string;
  email: string;
  phone: string;
  country: string;
  walletAddress: string;
  code: string;
  role: ConsoleRole;
  joinedAt: string;
  kycStatus: string;
  network: string;
  status: string;
  staked: number;
  earned: number;
  balance: number;
  leaderboardVisible?: boolean;
};

export type AlphaNomination = {
  id: string;
  nomineeId: string;
  nominatedBy: string;
  reason: string;
  status: string;
  createdAt: string;
  reviewNote: string;
};

export type AdminSnapshot = {
  identities?: { id: string; userId: string; status: string; submittedAt: string | null; reviewedAt: string | null; reviewedBy: string | null; reviewReason: string; hasDocument: boolean }[];
  nominations: AlphaNomination[];
  badges: { id: string; userId: string; key: string; name: string; awardedAt: string }[];
  audit: { id: string; action: string; target: string; createdAt: string }[];
  members: AdminMember[];
  positions: (ConsolePosition & { memberId: string })[];
  deposits: (ConsoleLedger & { memberId: string })[];
  withdrawals: (ConsoleLedger & { memberId: string })[];
  commissions: (ConsoleCommission & { memberId: string })[];
  airdrops: ConsoleAirdrop[];
  adjustments: (ConsoleAdjustment & { memberId: string })[];
  trends: import("./balance").TrendPoint[];
  reports: {
    members: number;
    activePositions: number;
    stakedValue: number;
    pendingDeposits: number;
    pendingWithdrawals: number;
    pendingKyc: number;
    commissionsPaid: number;
    commissionsPending: number;
    totalEarned: number;
    availableBalances: number;
    suspended: number;
  };
};
