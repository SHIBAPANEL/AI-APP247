# Revised console operations

## Confirmed changes
- Alpha direct commission becomes **10% of each referred user's first confirmed deposit**, not an admin-set percentage on every deposit.
- **Nano users receive no referral bonus** and retain joining-only access, with no recruitment or team-management tools.
- **Alpha leaders may belong under other Alpha leaders**, creating multiple generations. Nano users remain leaves, never leaders.
- Admin placements remain immediate and audited; ordinary applications and invitations still require recipient acceptance.
- Existing financial records remain unchanged. New rules apply prospectively; no retroactive awards or invented balances.

## Console adjustments
### Nano Console
- Keep wallet, bot selection, positions, earnings, funding, withdrawals, identity checks, airdrops and personal badges.
- Show their accepted Alpha leader and joining/invitation status, without referral earning or recruitment features.
- Keep Simple weekly and Compound 30-day withdrawals **rewards-only**; principal still follows the selected bot's term.

### Alpha Console
- Replace the single-level list with a searchable, expandable generation tree showing direct Nano users and Alpha subteams.
- Separate direct team counts, whole-network counts and active stakers; never present pending requests as accepted members.
- Show direct first-deposit commissions separately from lineage, milestone, loyalty and reviewed marketing awards.
- Add progress views for the document's team milestones and loyalty targets without treating progress as paid earnings.
- Preserve admin-reviewed Alpha nominations and illustrated leadership badges.

### Admin workspace
- Manage Alpha-to-Alpha and Nano-to-Alpha placement, moves and pending requests with reasons and audit history.
- Replace individual every-deposit rate controls with the confirmed 10% first-deposit rule. Preserve old rate records as retired history, not active settings.
- Show the full hierarchy, commission source deposits, award categories, reviewed awards and milestone progress.
- Give admins reviewed marketing/qualitative-award tools with explicit amounts and reasons; do not invent variable bonus amounts.

## Document rules to represent
- Lineage tiers: 1–19 stakers → 1%; 20–39 → 2%; 40–59 → 3%; 60–79 → 4%; 80–99 → 5%; 100–119 → 6%; 120–139 → 7%; 140–159 → 8%; 160–179 → 9%; 180+ → 10%.
- Team milestones: 50 members → $100; 100 → $250; 500 → $2,000; 1,000 → $5,000.
- Loyalty targets: 100 referred users reaching 90 days → $1,000; 180 days → $3,000; 365 days → $10,000.
- Recruit badge targets: 20, 50, 100, 500 and 1,000 direct active stakers. Nano recruitment remains disabled; these apply only where qualifying direct stakers exist.
- Qualitative leadership badges remain reviewed: Global Elite requires five territories; Global Expansion Leader, Influence Icon, Legacy Leader and Royal Elite require admin review of supporting evidence.

## Rules still unresolved
These items can be displayed as progress or held for review, but must not calculate payable bonuses yet:
- Lineage: qualifying deposit events, maximum paid depth, direct-versus-network staker counts, stacking with the 10% direct bonus, and the funding source.
- Milestones: direct versus whole-network membership, active versus registered users, and one-time versus repeat awards.
- Loyalty: definition of engagement, consecutive duration and whether the same 100 users must qualify together.
- Liquidity retention: the stated 10% lacks a complete calculation, measurement period and funding definition.
- One-week free staking credit: amount, credit type, eligibility and expiry.
- Upgrade shared prize pool and upfront/marketing bonuses: amounts and eligibility are unspecified.

No free funds, timers pretending to represent a real stake, automated lineage payouts or guaranteed earnings will be introduced. Post-stake animation and an actual position timer remain tied to a successfully recorded stake, not bot browsing.

## Technical approach
- Add a migration that replaces the single-level safeguards with cycle-safe Alpha hierarchy rules; preserve one parent per user and prevent Nano users from having children.
- Cover every relationship-changing path, including invitations, referral codes, admin moves, promotions and downgrades. Preserve an approved Alpha user's placement during promotion; block unsafe downgrades until their children are reassigned.
- Return only authorized team identity and aggregated progress data; never expose downline emails, wallets, documents or full account balances.
- Use an atomic first-confirmed-deposit marker and commission ledger to prevent duplicate direct bonuses across repeated confirmations and concurrent deposits. Snapshot attribution and reverse commissions when their source deposit is reversed; never silently re-award a reversed first deposit.
- Preserve historical commission records and mark superseded rate configuration as deprecated rather than deleting it.
- Keep financial confirmation and actual payouts inactive until verified integrations are connected.
- Supply matching independent-backend SQL and update deployment instructions without changing destination settings.

## Verification and delivery
- Add tests for 10% first-deposit-only commission, no Nano bonus, parent uniqueness, Alpha generations, cycle prevention, permission boundaries, role changes and duplicate/reversal handling.
- Check tree visibility, progress and admin placement at desktop and mobile sizes.
- Exercise signed-in admin placement and Alpha/Nano readback when an authorized preview session is available; report any blocked verification rather than claiming it passed.
- Deliver updated consoles and hierarchy with prospective direct-commission rules. Unresolved bonus formulas remain inactive and clearly separated from earned balances.