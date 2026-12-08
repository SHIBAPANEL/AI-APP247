export type PlanStatus = "Draft" | "Under Review" | "Active" | "Suspended" | "Archived";

export interface Plan {
  slug: string;
  name: string;
  description: string;
  min: number;
  max: number;
  lockDays: number;
  monthlyFee: number;
  asset: string;
  network: string;
  risk: "Moderate" | "High" | "Very high";
  status: PlanStatus;
}

// Source-document values stored as unapproved draft configuration only.
export const plans: Plan[] = [
  { slug: "nexus-dual-net", name: "Nexus Dual Net", description: "Entry tier for diversified dual-network staking allocation.", min: 20, max: 14999, lockDays: 360, monthlyFee: 9, asset: "USDT / ETH", network: "Ethereum", risk: "High", status: "Draft" },
  { slug: "omnichain-multi", name: "Omnichain Multi", description: "Multi-chain allocation across supported Proof of Stake networks.", min: 15000, max: 74999, lockDays: 270, monthlyFee: 69, asset: "USDT / ETH / SOL", network: "Multi-chain", risk: "High", status: "Draft" },
  { slug: "apex-synergy", name: "Apex Synergy", description: "Larger allocation tier with consolidated position reporting.", min: 75000, max: 149999, lockDays: 180, monthlyFee: 199, asset: "USDT / ETH / SOL", network: "Multi-chain", risk: "Very high", status: "Draft" },
  { slug: "delta-whale", name: "Delta Whale", description: "Institutional-size tier with dedicated account oversight.", min: 150000, max: 2000000, lockDays: 90, monthlyFee: 499, asset: "USDT / ETH / SOL", network: "Multi-chain", risk: "Very high", status: "Draft" },
];

export const networks = [
  { name: "BNB Smart Chain", id: "BEP20", asset: "USDT", mechanism: "USDT token transfer (BEP20)", explorer: "https://bscscan.com", lockup: "Manual transfer review before wallet credit.", status: "Manual deposits" },
  { name: "Ethereum", id: "ERC20", asset: "USDT", mechanism: "USDT token transfer (ERC20)", explorer: "https://etherscan.io", lockup: "Manual transfer review before wallet credit.", status: "Manual deposits" },
  { name: "TRON", id: "TRC20", asset: "USDT", mechanism: "USDT token transfer (TRC20)", explorer: "https://tronscan.org", lockup: "Manual transfer review before wallet credit.", status: "Manual deposits" },
  { name: "Solana", id: "SOL", asset: "USDT", mechanism: "USDT token transfer on Solana; not native SOL", explorer: "https://explorer.solana.com", lockup: "Manual transfer review before wallet credit.", status: "Manual deposits" },
];

export const alphaBadges = [
  { name: "Global Elite", criteria: "An established community across at least five distinct territories." },
  { name: "Global Expansion Leader", criteria: "Establishing an approved community in a newly approved market." },
  { name: "Influence Icon", criteria: "Educational content, community engagement and audience reach." },
  { name: "Legacy Leader", criteria: "Sustained contribution over a defined period." },
  { name: "Royal Elite", criteria: "Building and mentoring a professional community of Alpha leaders while maintaining engagement and compliance." },
];

export const recruitBadges = [
  { name: "Rising Star Recruit", count: 20 },
  { name: "Silver Star Recruit", count: 50 },
  { name: "Gold Star Recruit", count: 100 },
  { name: "Platinum Star Recruit", count: 500 },
  { name: "Diamond Star Recruit", count: 1000 },
];

export const faqs = [
  { q: "Is BITKERN AI open to everyone?", a: "BITKERN AI is invitation-based. Registration requires a valid invitation or an approved invitation request." },
  { q: "Are returns guaranteed?", a: "No. Staking involves risk, including loss of principal. Rewards depend on verified network activity and are never guaranteed." },
  { q: "Which networks are supported?", a: "Manual USDT deposits use BNB Smart Chain (BEP20), Ethereum (ERC20), TRON (TRC20) and Solana. Select an available method in your wallet and use its saved receiving address. Transfers require admin approval." },
  { q: "Do I need to complete identity verification?", a: "Yes. KYC verification is required before deposits, staking or withdrawals are enabled." },
  { q: "Will you ever ask for my seed phrase?", a: "Never. BITKERN AI will never request private keys, seed phrases or signing credentials." },
  { q: "How does the affiliate program work?", a: "Approved participants can track referrals, eligible commissions, team statistics and milestones. Rewards depend on eligibility and are not guaranteed." },
];

export const usd = (n: number) => "$" + n.toLocaleString("en-US");

export const flow: [string, string][] = [
  ["Funding source", "Connect a wallet or approved funding source."],
  ["Verified deposit", "Deposits are confirmed on-chain before crediting."],
  ["Staking allocation", "Funds are allocated to an approved plan."],
  ["Validator / protocol", "Assets are staked with a blockchain validator or protocol."],
  ["Verified reward event", "Rewards are recorded only from verified network events."],
  ["Reward accounting", "Rewards are reconciled to your account ledger."],
  ["Withdraw or compound", "Eligible balances can be withdrawn or compounded."],
];

