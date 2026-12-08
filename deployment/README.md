# Bitkern AI: your backend + Vercel

The app has a separate Vercel configuration. Lovable preview still uses the existing Cloud backend; nothing here deletes it or migrates accounts automatically. Do not remove Cloud to perform this move.

## 1. Get the source

Connect a repository in Lovable **Project settings → Git**, then import that repository into Vercel. Alternatively download the codebase from Lovable and create your own repository.

Never commit `.env`, `deployment/env/.env.local`, credentials, or generated `.vercel` output. The repository currently tracks a root `.env` holding the preview backend's project id and key: remove it from your copy of the source (delete the file and commit the deletion, or exclude it from a manual archive) so a public deployment can never ship those values. `bun run build:vercel` hides that file while building and checks the finished output, but it is not a substitute for taking it out of the repository. Keep Vercel credentials in its Environment Variables screen, not in source files.

## 2. Set up your destination database

The independent production build now has your supplied public destination settings in `deployment/env/.env.production`. No private key has been saved. The private key shared in chat must be rotated in your destination project's API key settings before use.

Your chosen path is **Fresh start**. The destination schema and email settings still need setup; supplying public settings alone does not create tables or deploy to Vercel.

Choose ONE path:

### Fresh start (no existing accounts/data)

On a fresh destination Supabase project, run the complete SQL in `drizzle/migrations/0000_member_platform.sql` using your destination project's SQL editor. Run it once; it is not an idempotent reset script. It includes application tables, access grants, row-level policies, signup/default Nano role trigger, and referral-identity protections. It inserts no sample financial records.

Do not run it on a database that already contains these tables. Do not use `drizzle push` or the generated Drizzle snapshot instead: these are not substitutes for the policies, functions and triggers in the SQL migration.

### Preserve existing accounts/data

In Lovable, open **More → Database → Manage → Settings → Export data**. Export and download the full database, then restore it into your own project using the destination provider's supported restore process. This includes accounts and password hashes. Do not run the fresh-start SQL over a restored database.

Storage files, secrets and sign-in settings are not included in this export. Download any storage files separately through Lovable **More → Storage**. Configure destination auth and secrets separately.

### Referral signup and KYC update

After migrations 0000–0006, run `deployment/migrations/0007_referral_signup_kyc.sql` in your destination SQL editor. It is safe to rerun. New signup links with an active Alpha referral code automatically place the user in that Alpha's team; invalid or inactive codes leave them teamless without blocking signup. Existing teams are never overwritten.

In your destination Storage settings, create a **private** bucket named `kyc-documents`, with a **10 MB** per-file limit and allowed MIME types `image/jpeg`, `image/png`, `application/pdf`. Never make it public. The migration supplies owner/admin access policies and the authenticated submission function. Redeploy Vercel afterwards. Members submit documents from Identity verification; administrators open documents under **Admin → Verification & activation** before approving or rejecting. Setup completion does not activate staking or withdrawals.

### Earnings-only withdrawals (update 0013)

### Funded staking and reward cycles (updates 0014–0016)

After 0013, apply `deployment/migrations/0014_staking_ledger_schema.sql`, `0015_staking_activation_cycles.sql`, and `0016_staking_backing_guards.sql` in that order, then redeploy Vercel. No company money or bot approvals are invented by these migrations.

In **Admin → Bots**, set each approved bot to **Active** and click **Save staking terms** for each bot; defaults are Nexus 1%, Omnichain 2%, Apex 4%, Delta 7% daily ROI. Catalog saving alone is not financial approval. In **Admin → Stakes & reward cycles**, record verified company reserve funds with a unique reference and confirmation. This records company-held funds, not an automatic bank/crypto transfer.

Members allocate their funded USDT wallet, with active-team/approved-identity requirements (admins exempt). An account's first trial is claimed atomically: Nexus 30 days, the others 14. Otherwise activation explicitly deducts the recorded subscription fee for 30 days. Nothing renews automatically; members choose **Continue subscription** after expiration. Unsubscribed days do not earn rewards. Principal stays locked for its full term regardless of trial expiration; completed principal can be returned to the allocation wallet but is not withdrawable earnings.

Simple rewards credit every 7 days; Compound credits every 30 days without reinvestment or the old proposed modifier. Only subscription-covered time earns at the position's snapshotted rate. Reward credits cannot exceed the company reserve; insufficient funding leaves a cycle pending. Existing terms are immutable, and each cycle is posted once. **Process due reward cycles** is available to admins for catch-up.

Lovable Cloud runs an hourly authenticated callback (up to one hour delay plus approximately 30 seconds scheduling spread). This automatic schedule does **not** move to Vercel. On your independent backend, set up an hourly SQL-only job invoking `SELECT public.process_staking_rewards();` using your backend's scheduler, or run the admin processing action manually until scheduling is configured. Do not expose this processor anonymously. No client/page-load seeding or accrual is performed. Confirm signed-in activation, due-cycle credit, balance readback and a withdrawal before accepting real allocations.

After update 0012, run `deployment/migrations/0013_earnings_only_withdrawals.sql` in your own database SQL editor, then redeploy Vercel. It is safe to rerun and creates no sample earnings. The dashboard separates unallocated **Wallet balance** from **Available for withdrawal**; the Withdraw button opens the earnings-only request form.

Only stored USDT commissions marked eligible/paid back withdrawals; pending awards, admin funding, deposits and principal never count as earnings. Existing commission `paid` means credited reward earnings, not a withdrawal; actual payouts are tracked by withdrawals. No new bot earnings are generated by this update. Active accounts with approved identity can request withdrawals; stored admins are identity-exempt. A team is not required to recover already-earned funds.

**Admin → Withdrawal requests** approves or rejects a request (rejection requires a reason). After approval, transfer USDT manually to the recorded network/address and use **Confirm payout completed** with the actual on-chain transaction hash. This records a payout; it never sends crypto automatically. Requests reserve earnings immediately, rejection releases the reservation, and completed payouts remain deducted. Per-member ledger locks serialize requests; a unique payout transaction and state checks prevent duplicate completion. Verify the real signed-in request/review/payout/readback flow on your destination before launch.

### Admin verification and operations pages (updates 0010–0011)

After 0008–0009, run `deployment/migrations/0010_admin_setup_exemption.sql` and `deployment/migrations/0011_admin_identity_review.sql`, then redeploy Vercel. Both are safe to rerun. Stored admins are exempt from team/KYC/setup requirements. Member requirements are unchanged.

**Verification & activation** lists actual submissions, opens private documents and records approve/reject/under-review decisions with reasons. Decisions match the submitted timestamp and lock the record to reject stale or repeated reviews. Rejection reasons appear on the member's KYC page. Account access remains separate: **Members → Open → Activate account/Suspend/Ban**; approving KYC does not reinstate suspended or banned accounts.

**Deposit requests** reviews manual proofs; **Funding & finance** shows ledgers and links to manual credit/debit; **Stakes & reward cycles** shows all recorded positions and original principal terms; **Rewards ledger** shows recorded commissions and pending reviewed awards. Reward-window dates are schedule references, not accrual or payouts. Staking activation, reward accrual and withdrawals remain inactive.

**Badges & leaderboard** awards/revokes reviewed achievements and lists consent-based recognition. Members must opt in via their profile and have a stored awarded badge; admins cannot force private names onto the board or manually fabricate rank. Rankings derive from awarded counts, with equal counts sharing rank.

## 3. Add Vercel settings

### Manual USDT deposits (update 0008)

After updates 0000–0007, run **`deployment/migrations/0008_manual_deposits.sql`**, **`deployment/migrations/0009_manual_deposit_safeguards.sql`**, then **`deployment/migrations/0008_deposit_wallets.sql`** in your destination SQL editor. All are safe to rerun; the wallet data setup does not replace later admin edits.

Create a **private** Storage bucket called **`deposit-proofs`**, with a **10 MB** limit and allowed MIME types **`image/jpeg`, `image/png`, `application/pdf`**. Never make receipts public. Redeploy Vercel.

**Admin → Deposit accounts** manages the four USDT receiving wallets (BEP20, ERC20, TRC20 and Solana). Verify ownership, supported token and every address before accepting real funds. The screenshot for Solana showed native SOL, but the owner explicitly confirmed this method accepts **USDT on Solana**, not SOL. No token conversion is performed.

Members need an active Alpha team and approved KYC; active admins are exempt after update 0010. They open a deposit with an amount and method, receive a saved address/QR, transfer externally, then provide the transaction hash and receipt. Unfinished deposits can be resumed. **Admin → Deposit requests** opens private receipts and approves or rejects with a required reason. Verify the actual on-chain transfer, receiving address, network, USDT token and net amount; uploaded receipts alone are not proof of settlement. An approved request credits its saved amount once; pending/rejected deposits do not credit balances. Existing 10% direct first-deposit bonus rules run only at confirmation. Staking, trial activation and withdrawal payouts remain disabled.

Receiving wallets are read-only to members; admin changes and decisions use authenticated database functions. Deposit destinations/amounts are immutable, proofs cannot be replaced or deleted by clients, transaction hashes cannot be submitted twice on the same network, and repeat reviews cannot double-credit. Wallet updates never change the address attached to an existing deposit. Independently confirm all of this on your deployed site before accepting real money.

### Optional: ten stored leaderboard test members

After migrations 0000, 0001 and 0002 are applied, run `bun run setup:test-members` **once on your own computer**, not in the Vercel build. Account creation uses the supported Auth administration API, not direct inserts into Auth tables. This is deliberately separate from migrations: migrations establish the schema; this explicit command populates test accounts. Nothing is run against Lovable Cloud.

First register and confirm `shibapanel@gmail.com` on your site. The command promotes that existing account to Alpha, opts it into the board and adds ten clearly named **Leaderboard Test** awards. It never resets that account's password, name, username or email confirmation. It refuses to change any administrator's role.

The other nine addresses use the reserved `example.com` domain, have names ending in **Test**, and are stored Auth accounts with randomly generated, undisclosed passwords and sign-in disabled. Four of the ten members are Alpha and six are Nano. Test awards count from ten down to one, placing Shibapanel first **within this test group**; existing real members with more awards still rank higher. No balances, deposits, positions, investment/time achievements, commissions or team relationships are inserted.

Use a private terminal to provide these settings. Enter your newly rotated destination admin key when prompted; never paste it into chat, commit it, or use the previously exposed key:

```bash
read -r -p "Your independent backend HTTPS origin: " BITKERN_SETUP_URL
read -r -s -p "Your rotated destination admin key: " BITKERN_SETUP_ADMIN_KEY
printf '\n'
export BITKERN_SETUP_URL BITKERN_SETUP_ADMIN_KEY
export BITKERN_SETUP_CONFIRM=ADD_TEN_TEST_MEMBERS
bun run setup:test-members
unset BITKERN_SETUP_ADMIN_KEY BITKERN_SETUP_URL BITKERN_SETUP_CONFIRM
```

The destination origin must match `deployment/env/.env.production`. The command never loads or falls back to Cloud secrets. Rerunning does not duplicate test accounts or awards; unrelated email/username collisions are refused. A failed run may leave a partially completed group; resolve the reported issue and rerun. Remove the test accounts and `leaderboard-test-*` awards using your destination's trusted administration tools before a public launch. Confirm the board by signing into your Vercel site and opening `/console/leaderboard`; this external flow cannot be verified from Lovable here.

For the Alpha nominations, leaderboard and expanded administration update, first run `deployment/migrations/0002_alpha_recognition_admin.sql` on your destination database (after migration 0001), then redeploy Vercel. This adds Alpha-only recruitment, admin-reviewed promotions, opt-in leaderboard visibility and editable catalog settings without seeding any accounts or financial records.

If a migration file was already applied and re-running it fails with `column "..." already exists` or similar duplicate-object errors, do not hunt for the half-done pieces manually: run `deployment/migrations/0002_rerun_safe.sql` instead. It is an idempotent completion of migrations 0001 and 0002 — every step checks whether the change already exists, so it finishes a partially applied state and is safe to run again. It never deletes data and does not replace migrations 0000, 0001 or 0002 on a fresh database.

Use Node.js 22 and the repository's Bun lockfile. `vercel.json` specifies:

- Install: `bun install --frozen-lockfile`
- Build: `bun run build:vercel` (runs `deployment/build-vercel.mjs`: scrubs the environment, builds, then audits the output)
- Output: `.vercel/output`
- Framework: Other (do not choose Next.js or a static Vite-only deployment)

Set these variables for each Vercel environment you use:

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Your destination backend's HTTPS origin |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your destination publishable key (or legacy anon key) |
| `SUPABASE_URL` | Same origin as above, available at runtime |
| `SUPABASE_PUBLISHABLE_KEY` | Same publishable key as above, available at runtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Your own destination's server-only service-role key, needed for role assignment and creating airdrops |

The first two are public and baked into the browser build. Never use a secret/service-role key in a `VITE_` variable. The last key must remain server-only. No privileged key can be retrieved from Lovable Cloud for this move; use your own destination's key. Ordinary member reads and profile updates use the member's authenticated permissions, not this privileged key.

Copy the four public values from `deployment/env/.env.production` into Vercel Environment Variables as well: the server needs them at runtime, not just during the build. Store your newly rotated destination secret key only in Vercel as `SUPABASE_SERVICE_ROLE_KEY`, which is the variable name expected by the generated privileged client. Do not commit it or use the exposed key. `SUPABASE_JWKS_URL` is not required by this app: its existing auth client performs token verification.

The separate build validates matching origins/keys and rejects secret browser keys. It uses only `deployment/env`: the root Lovable `.env` is moved aside while building (and restored afterwards, even if the build fails), and the finished output is checked so a build that baked the wrong database, or the preview backend's project id or key, fails instead of going live. Changing public variables requires a new deployment. Preview deployments should use a separate destination test backend rather than sharing production member data.

## 4. Configure email sign-in

In your destination auth configuration:

- Enable email/password signup and keep email confirmation ON; do not enable anonymous signup.
- Set Site URL to your production Vercel/custom-domain origin.
- Add that origin and its `/reset-password` URL to allowed redirects. Add only trusted preview URLs if testing email flows there; avoid broad wildcard allowances.
- Configure a real email sender/SMTP and confirm delivery for signup and recovery.
- Existing sessions from Lovable do not transfer through browser storage; users sign in again on the new domain.
- After your own account is confirmed, assign its `admin` role through your destination's trusted SQL/admin tooling, using its actual UUID. Do not put an admin bootstrap endpoint, password or key in the browser.

## 5. Local independent development

Copy `deployment/env/.env.example` to `deployment/env/.env.local` and fill it privately with the destination settings. Run `bun install --frozen-lockfile`, then `bun run dev:vercel`. The normal `bun run dev` remains the Lovable-oriented configuration.

## 6. Verify before switching traffic

- Deploy to Vercel, then check `/`, `/login` and a refreshed `/console` deep link.
- Confirm the Vercel build log ends with `Build output check passed: the deployed site uses your own destination backend only.` That check fails the build when the wrong database is baked in, so a deployment that goes live without it has not been verified.
- Register, confirm the delivered email, sign in and test password recovery.
- Confirm a new account's console starts genuinely empty.
- Save a profile, refresh, and confirm it reads back.
- Check member access is restricted to their own records; non-admins cannot call admin actions.
- Confirm admin role assignment/airdrop creation using a designated test account, then remove test records.
- Exercise an invitation with two confirmed test accounts.

Manual deposits are available only after update 0008 and private receipt storage are configured. Real staking and withdrawals stay inactive; changing hosts does not activate them.

The Vercel configuration and safety tests are prepared, but an actual destination deployment and auth/email checks require your project settings and have not been verified here.

References: [TanStack hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting), [Nitro Vercel provider](https://nitro.build/deploy/providers/vercel), [Lovable self-hosting](https://docs.lovable.dev/tips-tricks/self-hosting).

## Alpha downlines and deposit commissions

After updates 0001–0003, apply `deployment/migrations/0004_alpha_downlines_commissions.sql`, `0005_leadership_safeguards.sql`, then `0006_multigeneration_first_deposit.sql` in order; skip files already successfully applied. Redeploy Vercel afterward. Update 0006 supersedes the earlier single-level/per-Alpha rate rules without deleting their historical records.

Open **Admin → Leadership** to assign/move a Nano or Alpha under an active Alpha immediately, with a reason. The generation tree expands Alpha subteams; cycle-causing moves are rejected. **Activity** records changes. Reassign an Alpha's children before downgrading their leader. Promoting a Nano to Alpha preserves their current Alpha parent. Reviewed marketing/contribution awards are recorded as pending and do not change earned balances.

The direct Alpha receives **10% of a referred user's first confirmed deposit only**. Nano users earn no referral bonus. Confirmation means `confirmed`, `completed` or `approved`; the bonus uses that deposit's amount and asset. The first deposit is lifetime-per-user, not reset by changing leaders. Historical confirmations consume eligibility without retroactive awards. A first deposit made without an eligible Alpha does not become eligible later. A reversed first deposit reverses its commission and does not enable a replacement bonus. Manual wallet credits do not qualify. Lineage tiers and milestone/loyalty targets are progress-only until their qualifying rules are resolved. Update 0008–0009 allows manual deposit confirmation by administrators; payouts remain inactive. Reviewed manual deposits are final in this interface; financial corrections require separately reviewed ledger adjustments.

## Username-based Alpha referrals

For an independent deployment, after the existing deployment migrations through `0019_extend_bot_subscription.sql`, apply `deployment/migrations/0020_referral_usernames.sql` and redeploy Vercel. New Alpha links use `/register?ref=<alpha-username>`; direct signup also offers an optional referral-username field. Existing team relationships and commission snapshots are not rewritten. Legacy referral-code metadata remains accepted as a transition fallback.

For the managed/Lovable database, apply the matching additive migration `drizzle/migrations/0023_referral_usernames.sql`. Do not run the independent-deployment migration against the managed database.


## Transactional email with Resend

Verify a sending domain in Resend. Publish the DNS records Resend provides (SPF, DKIM and a recommended DMARC policy) and wait until the domain is verified. Use a sender on that domain, for example `Bitkern AI <notifications@YOUR_DOMAIN>`.

Add these server-only Vercel environment variables (never use a `VITE_` prefix):

- `RESEND_API_KEY`: Resend API key permitted to send from the verified domain.
- `RESEND_FROM_EMAIL`: verified sender address, including display name if desired.
- `APP_URL`: canonical HTTPS URL of the deployed BITKERN app, without a trailing slash.
- `LOVABLE_CRON_SECRET`: long random secret for the protected worker. For Vercel Cron, set `CRON_SECRET` to the same value so the Authorization header is accepted.

The app uses Resend's API for event notifications. Signup confirmation and password recovery are sent by Supabase Auth, so also configure Supabase **Authentication → SMTP Settings**:

- Host: `smtp.resend.com`
- Port: `465` (SSL) or `587` (STARTTLS)
- Username: `resend`
- Password: your Resend API key
- Sender email/name: an address/name on your verified Resend domain

Keep email confirmation enabled. Set the Supabase Site URL to your canonical app URL and allow only the production URL plus required confirmation/password-reset redirect URLs. The signup flow already uses Supabase Auth; do not create a second verification token or bypass confirmation.

Apply `drizzle/migrations/0024_email_notifications.sql` to the managed/Lovable database, or `deployment/migrations/0021_email_notifications.sql` to the independent deployment database. Apply only the migration matching the active database. It creates a private notification outbox, event triggers for team applications/invitations/acceptance and new activated stakes, plus a deduplicated daily enqueue function for earnings summaries and bot-subscription expiry reminders.

The protected worker is `/api/public/jobs/email-notifications` (Vercel Cron calls its GET handler daily at 08:00 UTC; POST is also supported for an external scheduler). It sends queued messages through Resend and retries temporary failures with bounded backoff. The outbox deduplicates event emails so retrying the job does not intentionally resend the same notification. The worker requires the server-only `SUPABASE_SERVICE_ROLE_KEY` and variables above. Never expose these values to the browser or commit them.

Covered events: new team application to the Alpha, team invitation to the Nano, acceptance to the person who initiated the request/invitation, newly activated stake, previous-UTC-day earnings summary, and bot subscription expiry notices on the calendar dates three days before, one day before and after expiry. Daily reports include recorded eligible/paid commission entries only; they are summaries, not payout confirmations. Bot expiry notices do not renew or charge a subscription.

Before enabling this for members, verify the sender domain, send a test signup confirmation through Supabase Auth, then test each event with two test accounts and a test stake. Confirm the daily job and retry behavior from server logs. Code and migrations do not create/reveal an API key and cannot configure DNS or Supabase SMTP settings automatically.
