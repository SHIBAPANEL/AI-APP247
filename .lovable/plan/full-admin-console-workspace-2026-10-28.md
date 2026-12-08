# Full admin console & workspace

Give admins their own app shell (separate sidebar from the member console) with a complete operations workspace: monitoring dashboard, member management, manual funding, bot management, and activity oversight.

## 1. Admin shell with its own sidebar
- New `/admin` area with a dedicated `AdminShell`: desktop sidebar, in-app header, mobile bottom bar — visually distinct from the Nano/Alpha console (Operations branding).
- Sidebar sections: **Overview, Members, Finance, Bots, Airdrops, Activity**.
- `/console/admin` redirects to `/admin`; the member console sidebar's "Admin center" link points there.
- Every page re-checks the admin role server-side (existing pattern); non-admins see a refusal notice.

## 2. Overview dashboard (`/admin`)
- KPI cards: members, active positions, staked value, total earned, available balances, pending queues (deposits, withdrawals, identity, nominations).
- Trend charts (recharts, already installed): activity and value over **daily / monthly / 3-month / 6-month / yearly** ranges with a range switcher — signups, deposits, withdrawals, commissions, positions.
- All figures computed from real records only; empty periods show as zero, never invented.

## 3. Members page (`/admin/members`)
- Searchable/sortable member table: name, username, role, status, joined, identity check, totals (staked, earned, balance).
- Per-member detail panel: full profile, positions, deposits, withdrawals, commissions, badges, team, progress over time.
- Actions per member:
  - Edit details (name, username, network, wallet) — exists, moved here.
  - Change console level (Nano/Alpha/Admin) — exists.
  - **Suspend / ban / reinstate** — new `status` on profiles, enforced at the console gate and via the auth admin API (banned users cannot sign in).
  - **Manual credit / debit** — admin adds or removes funds with a reason; recorded in a new `wallet_adjustments` ledger table, shown in the member's funding history, and reflected in their balance.
  - **View as member** — read-only preview of that member's console. (A true "log in as them" session is not possible safely from the app; this shows exactly what they see without touching their account.)

## 4. Finance page (`/admin/finance`)
- Deposit, withdrawal and commission queues with review actions.
- Manual adjustment history (who, what, why, when) from `wallet_adjustments`.
- Earnings/commission totals per period.

## 5. Bots page (`/admin/bots`)
- Create new bots and edit existing ones end to end: name, description, min/max, lock days, fee, asset, network, risk, status (Draft/Active/Suspended/Archived).
- Saved through the existing validated catalog settings; drafts stay hidden from members.

## 6. Airdrops & Activity pages
- Airdrops: existing create/edit moved to `/admin/airdrops`.
- Activity: admin audit log, Alpha nominations review, recent signups and status changes.

## 7. Database migration (`deployment/migrations/0003_admin_workspace.sql`)
- `profiles.status` column (`active` default; `suspended`, `banned`).
- New `public.wallet_adjustments` table (user, amount, direction, reason, admin, timestamp) with GRANTs + RLS (members read own, admins all).
- Security-definer RPCs: `admin_set_status`, `admin_adjust_balance` — both verify the admin role inside the function and write to `admin_audit`.
- Owner must apply this to their own backend and redeploy Vercel (same as 0001/0002).

## Notes / limits
- Nothing here activates real money movement; manual credits/debits are recorded balance adjustments, not blockchain transfers.
- "Login as user" is delivered as read-only view-as; true session impersonation is unsafe and not supported.
- Tests added for the new rules (status enforcement, adjustment validation); existing suite kept green.
