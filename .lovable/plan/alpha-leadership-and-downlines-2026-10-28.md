# Alpha leadership and downlines

## Confirmed structure
- Each Alpha leader has a direct downline of Nano users.
- Each Nano belongs to at most one Alpha team.
- Alpha leaders cannot belong underneath another Alpha leader; this is a single-level leadership network, not a multi-generation payout system.
- Admin assignment or reassignment takes effect immediately, without member acceptance.
- Nano applications and Alpha invitations still need acceptance by the other party.

## What to build
### Alpha Console
- A clean downline view with searchable Nano users, team size, join dates and active-staker counts.
- Separate pending applications and invitations from accepted downline members.
- Keep invitation and Alpha nomination tools available only to Alpha leaders.
- Nano users see their current Alpha leader and joining options, never recruitment tools or team trees.

### Admin workspace
- A leadership page showing Alpha teams, their Nano users and unassigned Nano users.
- Assign a Nano to an active Alpha, or move them from one Alpha to another, with a confirmation showing the current and new leader.
- Require a reason and record who made each change, when, and the previous/new leader in Activity.
- Show the current Alpha leader in member details, with a shortcut to manage placement.
- Cancel obsolete pending requests when an admin places a Nano.

### Membership integrity
- Enforce Nano-only membership, one team per Nano and active Alpha eligibility for every assignment, application, invitation and acceptance.
- Prevent self-assignment, Alpha-under-Alpha placement and unauthorized changes—even when someone bypasses the pages.
- Promoting a Nano to Alpha ends their Nano placement and records that change.
- Before an Alpha with a downline is downgraded, require their Nano users to be reassigned; do not silently orphan a team.
- Suspended/banned leaders cannot receive new placements. Existing relationships remain visible for admin review, without enabling financial actions.

## Financial boundary
Admins can set and edit an individual deposit commission percentage for each Alpha. Each confirmed deposit from a Nano in that Alpha's direct downline earns commission at that Alpha's configured rate—not just the first deposit. No rate is invented; an unset rate earns no commission. Record the deposit, Alpha, rate and amount once per confirmed deposit, using the leader and rate at confirmation; later rate changes or team moves do not rewrite past earnings, and reversed deposits reverse their commission. Alpha users see their rate and earned commission records; admins see totals and audited rate changes. Test per-Alpha rates, repeat deposits, duplicate prevention, reversals and prospective changes. Placement alone earns nothing. Funding confirmation and automated payouts remain inactive until verified financial integrations are connected; manual wallet adjustments do not count as deposits. Multi-generation commissions are outside this single-level system.

## Technical approach
- Reuse the existing single-leader relationship rather than creating a competing hierarchy.
- Add authenticated, admin-checked database operations for placement and protected team reads. Keep member writes behind the existing consent-based operations.
- Update all relationship-changing paths, including referral-code application and role/nomination approvals, so none can bypass the same rules.
- Use narrow team data: names, usernames, membership dates and aggregated recorded progress; do not expose Nano email addresses, wallets or private documents to leaders.
- Add a new additive migration through the managed migration tool, and provide matching SQL for the independent backend. Applying that copy and redeploying Vercel remain owner actions.
- Preserve current styling, app shells, and destination-pinned hosting configuration.

## Verification
- Test exact rules: Nano-only teams, one leader, immediate admin assignment, reassignment, pending-request cancellation, acceptance, promotion, downgrade protection and audit records.
- Verify non-admin and non-Alpha callers cannot perform restricted operations.
- Exercise admin assignment through the signed-in interface and confirm it reads back in admin, Alpha and Nano views.
- Check the new leadership and downline views at desktop and mobile sizes, plus existing application/invitation flows.

## Delivery
A working Alpha downline experience and admin placement workspace, with a matching independent-backend migration and deployment instructions. No invented users, financial activity or commission rules.