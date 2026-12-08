<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Shells share one mobile drawer to keep navigation consistent.

- Keep sample availability in presentation code separate from stored plan status; hiding internal labels must never enable financial actions.
- Console bot browsing reuses the canonical catalog; ephemeral selection and concept-art animation stay separate from stored positions, and eligibility checks cannot submit transactions while operations are inactive.
- Team permissions and nomination decisions are enforced by authenticated database RPCs; nomination records never confer a role before admin approval.
- Leadership uses a cycle-safe single-parent Alpha hierarchy with Nano leaves and database guards across every relationship/role transition; first-deposit markers preserve prospective direct-bonus eligibility and snapshots preserve historical attribution, while undefined bonus formulas and financial activation stay separate.
- Public catalog settings use a validated shared reader with static fallback; admin catalog changes cannot enable financial integrations, and private configuration must never enter public settings.
- Recognition rankings disclose only opt-in names, tiers and awarded badge counts; badge progress uses active direct stakers rather than raw referral registrations.
- Leaderboard reads return an explicit unavailable/setup-required state on service errors, and both leaderboard addresses remain authenticated; this keeps the console usable without inventing rankings when independent-hosting migrations are missing.
- Personal badge collections share a client-safe universal account-recognition helper plus stored reviewed awards; the starter badge never changes financial eligibility or leaderboard rankings.
- Public catalog routes use shared query options with loader prefetch; replace the catalog reader rather than component markup when connecting live data.
- Account forms call a typed access service that returns unavailable while disconnected; never persist credentials or simulate successful authentication.
- Keep independent hosting configuration separate from managed Lovable configuration and load its local environment from deployment/env; this prevents exported deployments from silently inheriting Cloud settings.
- Reuse generated auth clients with destination environment variables for independent hosting; preserve bearer validation, server-side role checks, and server-only privileged keys.
- Independent hosting builds pin the server's backend URL and publishable key to the values baked into the browser bundle (src/lib/hosting-backend.ts); a mismatched hosting dashboard otherwise rejects every member token.
- Independent test-account population is a manually invoked destination-pinned Auth admin script, never a migration or build hook; reserved-domain accounts are sign-in disabled, real emails must preexist, and labelled test awards must never create financial records or override real rankings.
- The admin workspace lives at /admin in its own AdminShell (the _authenticated layout switches shells by path); /console/admin redirects there. Member status (active/suspended/banned) and manual balance adjustments are enforced by security-definer RPCs (admin_set_status, admin_adjust_balance) that check the admin role inside the database; banning also sets an auth ban via supabaseAdmin.
- Recorded-balance maths (staked, earned, available) lives in src/lib/balance.ts as pure tested functions; adjustments are ledger entries only and never move real funds.
- Funded staking uses protected RPCs, immutable term snapshots, once-only trial claims, explicit subscription debits and unique reserve-backed reward cycles; authenticated admin runs and scheduled jobs share the processor to prevent double credits.
- Corporate management portraits use stored asset pointers and source-attributed About content, separate from platform operational claims, to avoid hotlinks and implied endorsements.
- Resolve Lovable-owned media paths through the client-safe assetUrl helper to their asset origin; independent deployments do not serve /__l5e/assets-v1 locally.
- Referral signup metadata is consumed only by the account-creation trigger, with protected RPCs for later team linking; account setup uses stored progress, and KYC documents stay in private owner/admin-scoped storage with authenticated submissions.
- Identity verification has its own console page; setup reminders use recorded incomplete steps and mount-local dismissal, so a fresh console visit is not silenced by stale browser storage.
- Modal dialogs, confirmation dialogs, sheets and drawers share the semantic overlay token, independent of foreground text colors, to keep screen dimming consistent across themes.
- Manual funding uses separate authenticated deposit RPCs, not the global staking/withdrawal activation flag; database-snapshotted destinations, private immutable proof files, transaction deduplication and atomic admin review prevent client wallet substitution and double credit.
- Receiving-wallet configuration is separate from the public catalog; the canonical transfer-network list overrides legacy catalog networks so catalog edits cannot change deposit destinations.
- Admin onboarding exemptions use stored roles in shared setup logic and database deposit eligibility; account status, evidence, review and financial activation safeguards still apply.
- Admin review pages reuse authenticated records; KYC decisions lock and match the submitted version with a reason, while reward schedules remain non-paying references and leaderboard inclusion preserves consent.
- Member deposit records are created atomically with their transaction hash and proof (client-generated id, proof uploaded first); admin funding is a completed admin-source deposit with a reference, while deductions stay ledger debits. This prevents empty pending deposits and double-counting credits.
- Manual earnings withdrawals use authenticated database RPCs and per-member ledger locks; requests reserve only eligible recorded earnings, admin completion requires a unique external payout transaction, and principal/manual funding never qualify as earnings.
