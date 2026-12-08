# Nano Console: AI staking bot experience

## Direction
Keep the dedicated console header, desktop sidebar, mobile bottom menu, green/cyan branding, Space Grotesk typography and dark/light themes. Make the dashboard feel like a sophisticated AI infrastructure product, with meaningful bot illustrations rather than decorative charts or made-up activity.

## First delivery: richer dashboard and bot selection
### Dashboard
- Add a prominent, unframed “Your staking bots” section with four distinct illustrated AI machines: a paired-node Nexus, interconnected Omnichain, precision-engine Apex, and large-scale Delta.
- Use cohesive custom graphics with subtle motion: signal paths, mechanical rotation and a gentle floating effect. Respect reduced-motion preferences and keep the same clarity in both themes.
- Preserve real account totals and empty states. No sample balances, fabricated earnings, active bot counts or fake network health.
- Show the user's selected bot and real positions separately. Selecting a bot does not imply it is running.
- Keep team status and onboarding visible, with a direct path to applying to an Alpha leader or responding to an invitation.

### Bot library
Add a dedicated **Staking bots** page inside the console, accessible from its navigation and dashboard. Each bot includes its illustration, purpose, allocation range, principal term, monthly subscription and a “Select bot” action.

| Bot | Allocation | Principal term | Subscription |
|---|---|---|---|
| Nexus Dual Net | $20–$14,999 | 360 days | $9/month |
| Omnichain Multi | $15,000–$74,999 | 270 days | $69/month |
| Apex Synergy | $75,000–$149,999 | 180 days | $199/month |
| Delta Whale | $150,000–$2,000,000 | 90 days | $499/month |

### Staking setup
Bot selection opens a focused setup panel:
1. Review the selected bot and its terms.
2. Enter an amount, checked against that bot's allocation range.
3. Choose **Simple** or **Compound** using a segmented control.
4. Review subscription cost, reward schedule and principal maturity rules.
5. See eligibility: accepted Alpha team relationship, approved plan and verified funding/network support.

**Resolved withdrawal rule:** Simple allows weekly reward withdrawals; Compound uses a 30-day reward withdrawal cycle. Neither overrides the bot's principal term.

Users may browse, select and review without a leader. Actual deposit/staking remains unavailable without an accepted team relationship, and stays disabled while financial integrations are inactive. Setup must never create a pretend position, deduct a balance or announce a successful stake.

Proposed daily reward percentages and compound modifiers stay internal and inactive, not displayed as achievable or guaranteed earnings. The confirmed Omnichain proposal is **3% staker / 2% operations**.

## System structure for later financial activation
This is the architecture to prepare for, not permission to move money in the first delivery:
- **Bot catalog:** versioned, approved terms; separate bot identity from individual positions and reward mode.
- **Positions:** immutable accepted terms, user/bot relationship, amount, asset/network, mode, start/maturity timestamps and explicit lifecycle states.
- **Funding:** verified deposit records, available/reserved balances and withdrawal requests; separate the funding network from the underlying staking networks.
- **Rewards and subscriptions:** actual verified reward events, transparent allocations, accrued/available rewards and subscription charges. No automatic daily profits generated from a timer.
- **Team and Alpha access:** accepted relationships govern staking access; protected roles and corporate approval govern Alpha upgrades.
- **Affiliate ledger:** separately recorded eligible deposit event, beneficiary, rule version, qualification evidence and review/payment status. Retries cannot award the same bonus twice.
- **Achievements and campaigns:** badges and approved airdrop/free-credit rules, awarded only on verified qualification.
- **Admin controls:** approval of bot terms, network activation, transaction reviews, KYC decisions, Alpha upgrades and campaign awards with an audit trail.

After a **real confirmed** stake is supported, animate the selected bot's activation and show a countdown derived from the stored maturity date. Do not show a ticking earnings counter or an activation animation before confirmation.

## Affiliate and incentive follow-up
Keep Nano and Alpha experiences distinct:
- Nano: proposed 5% direct initial deposit bonus only.
- Alpha: proposed 10% direct initial deposit bonus, active-staker lineage tiers, team milestones, loyalty awards, badges and reviewed marketing awards.
- Do not enable payouts yet. Settle eligible deposit definitions, overlapping direct/lineage rewards, lineage depth, retention formula, funding source and reversal rules before implementing payment logic.
- The requested free week needs a clear definition: subscription credit versus staking credit, value, eligibility, expiry and withdrawal treatment. No free balance will be invented.
- Company affiliation, legal-history, infrastructure uptime and audit claims need verification before publication.

## Technical implementation
- Retain TanStack routing and the existing authenticated console shell. Create a dedicated protected bot route with its own page metadata and loader-prefetched shared catalog.
- Reuse canonical plan terms from the existing catalog; add separate focused bot-art, selection and setup modules without duplicating prices or ranges across pages.
- Keep illustration animation independent from real position state. CSS/SVG graphics are suitable for the four specific infrastructure objects; use generated bitmap assets if they give better visual clarity.
- Preserve authentication, protected roles, money-movement safeguards and independent Vercel configuration. This first delivery needs no database migration or new secrets.
- Before later server/database work, document approved lifecycle and ledger decisions and apply secure owner-scoped access rules. Keep the user's independent backend deployment instructions aligned without changing its connection.

## Acceptance checks
- Verify the signed-in dashboard → bot library → select bot → amount/mode → review flow with a real account.
- Test exact allocation boundaries, bot terms and subscription values, rewards-only schedules, and the inability to stake without an accepted team or while operations are disabled.
- Check desktop/mobile layout, dark/light themes, reduced motion, keyboard selection, graphic loading and no overlapping header/footer content.
- Existing balances and positions remain unchanged. No selected bot appears as an active stake.

## Delivery order
1. Dashboard illustrations, motion and bot library.
2. Amount/mode selection and honest eligibility review, without transactions.
3. Separately approved real staking/funding and subscriptions.
4. Separately approved affiliate, campaign and Alpha/admin automation.