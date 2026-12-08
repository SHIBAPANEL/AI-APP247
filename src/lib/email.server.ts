import { supabaseAdmin } from "@/integrations/supabase/client.server";

type EmailJob = {
  id: string;
  recipient_user_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  attempts: number;
};

type EmailContent = {
  subject: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
  bodyText: string;
  actionLabel: string;
  actionPath: string;
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char),
  );

const money = (value: unknown, asset: unknown) =>
  `${Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 8 })} ${String(asset ?? "USDT")}`;

const appUrl = () => (process.env.APP_URL ?? "").replace(/\/$/, "");

function messageFor(job: EmailJob): EmailContent | null {
  const p = job.payload ?? {};
  const other = escapeHtml(p.other_name || "A BITKERN member");
  const username = escapeHtml(p.other_username ? "@" + String(p.other_username) : "");

  switch (job.event_type) {
    case "team_application_received":
      return {
        subject: "A member wants to join your team",
        preheader: "A new team application is waiting for your review.",
        heading: "New team application",
        bodyHtml: `<p><strong>${other} ${username}</strong> has applied to join your downline.</p><p>Review the request in your team workspace.</p>`,
        bodyText: `${p.other_name || "A BITKERN member"} ${p.other_username ? "@" + String(p.other_username) : ""} has applied to join your downline. Review the request in your team workspace.`,
        actionLabel: "Review team requests",
        actionPath: "/console/referrals",
      };
    case "team_invitation_received":
      return {
        subject: "You have a team invitation",
        preheader: "Someone invited you to join their BITKERN team.",
        heading: "You're invited",
        bodyHtml: `<p><strong>${other} ${username}</strong> invited you to join their BITKERN team.</p><p>Open your console to accept or decline the invitation.</p>`,
        bodyText: `${p.other_name || "A BITKERN member"} ${p.other_username ? "@" + String(p.other_username) : ""} invited you to join their BITKERN team. Open your console to accept or decline the invitation.`,
        actionLabel: "View invitation",
        actionPath: "/console/referrals",
      };
    case "team_application_accepted":
      return {
        subject: "Your team application was accepted",
        preheader: "Your request to join a BITKERN team was accepted.",
        heading: "Your application was accepted",
        bodyHtml: `<p><strong>${other} ${username}</strong> accepted your request. You are now connected to their team.</p>`,
        bodyText: `${p.other_name || "A BITKERN member"} ${p.other_username ? "@" + String(p.other_username) : ""} accepted your request. You are now connected to their team.`,
        actionLabel: "Open BITKERN",
        actionPath: "/console",
      };
    case "team_application_declined":
      return {
        subject: "Your team application was declined",
        preheader: "The member you applied to has declined your request.",
        heading: "Your application was declined",
        bodyHtml: `<p><strong>${other} ${username}</strong> has declined your request to join their downline.</p><p>You can apply to another active Nano or Alpha member from your referrals page.</p>`,
        bodyText: `${p.other_name || "A BITKERN member"} ${p.other_username ? "@" + String(p.other_username) : ""} has declined your request to join their downline. You can apply to another active Nano or Alpha member from your referrals page.`,
        actionLabel: "Find another member",
        actionPath: "/console/referrals",
      };
    case "team_invitation_accepted":
      return {
        subject: "Your team invitation was accepted",
        preheader: "A member accepted your invitation and joined your team.",
        heading: "Your invitation was accepted",
        bodyHtml: `<p><strong>${other} ${username}</strong> accepted your invitation and joined your team.</p>`,
        bodyText: `${p.other_name || "A BITKERN member"} ${p.other_username ? "@" + String(p.other_username) : ""} accepted your invitation and joined your team.`,
        actionLabel: "View your team",
        actionPath: "/console/referrals",
      };
    case "stake_activated":
      return {
        subject: "Your BITKERN stake is active",
        preheader: "Your stake activation has been recorded.",
        heading: "Your stake is active",
        bodyHtml: `<p>Your <strong>${escapeHtml(p.plan_name)}</strong> stake has been activated.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border:1px solid #26333D;border-radius:10px;border-collapse:separate"><tr><td style="padding:15px 18px;color:#B8C4CE;font-size:13px">Allocation</td><td align="right" style="padding:15px 18px;color:#FFFFFF;font-weight:700">${escapeHtml(money(p.amount, p.asset))}</td></tr><tr><td style="padding:12px 18px;border-top:1px solid #26333D;color:#B8C4CE;font-size:13px">Mode</td><td align="right" style="padding:12px 18px;border-top:1px solid #26333D;color:#FFFFFF">${escapeHtml(p.mode)}</td></tr><tr><td style="padding:12px 18px;border-top:1px solid #26333D;color:#B8C4CE;font-size:13px">Lock period</td><td align="right" style="padding:12px 18px;border-top:1px solid #26333D;color:#FFFFFF">${escapeHtml(p.lock_days)} days</td></tr><tr><td style="padding:12px 18px;border-top:1px solid #26333D;color:#B8C4CE;font-size:13px">Maturity</td><td align="right" style="padding:12px 18px;border-top:1px solid #26333D;color:#FFFFFF">${escapeHtml(p.matures_at)}</td></tr></table><p style="color:#B8C4CE;font-size:13px">This confirms the recorded position; it is not a promise of returns.</p>`,
        bodyText: `Your ${String(p.plan_name ?? "")} stake has been activated. Allocation: ${money(p.amount, p.asset)}. Mode: ${String(p.mode ?? "")}. Lock period: ${String(p.lock_days ?? "")} days. Maturity: ${String(p.matures_at ?? "")}. This confirms the recorded position; it is not a promise of returns.`,
        actionLabel: "View staking",
        actionPath: "/console/positions",
      };
    case "daily_earn_report":
      return {
        subject: "Your daily BITKERN earnings report",
        preheader: "Your recorded earnings summary for the previous UTC day is ready.",
        heading: "Your daily earnings report",
        bodyHtml: `<p>Recorded earnings for <strong>${escapeHtml(p.report_date)}</strong>:</p><div style="margin:18px 0;padding:18px 20px;background:#17251F;border:1px solid #28543A;border-radius:10px"><div style="color:#B8C4CE;font-size:12px;letter-spacing:1px;text-transform:uppercase">Total recorded</div><div style="margin-top:6px;color:#47C86E;font-size:25px;font-weight:700">${escapeHtml(money(p.total_earned, p.asset))}</div><div style="margin-top:5px;color:#B8C4CE;font-size:13px">Across ${escapeHtml(p.transactions)} ledger entries</div></div><p style="color:#B8C4CE;font-size:13px">This summary reflects eligible or paid earnings recorded during the previous UTC day. It is not a payout confirmation.</p>`,
        bodyText: `Recorded earnings for ${String(p.report_date ?? "")}: ${money(p.total_earned, p.asset)} across ${String(p.transactions ?? 0)} ledger entries. This summary reflects eligible or paid earnings recorded during the previous UTC day. It is not a payout confirmation.`,
        actionLabel: "View earnings",
        actionPath: "/console",
      };
    case "identity_approved":
      return {
        subject: "Your BITKERN identity verification is approved",
        preheader: "Your identity verification is complete.",
        heading: "Identity verification approved",
        bodyHtml: "<p>Your identity documents have been reviewed and your BITKERN account is now verified.</p><p>You can continue using your account and its available features.</p>",
        bodyText: "Your identity documents have been reviewed and your BITKERN account is now verified. You can continue using your account and its available features.",
        actionLabel: "Open your account",
        actionPath: "/console/kyc",
      };
    case "identity_rejected": {
      const reason = String(p.reason ?? "").trim();
      return {
        subject: "An update on your BITKERN identity verification",
        preheader: "Your identity submission needs another review.",
        heading: "Identity verification not approved",
        bodyHtml: `<p>We reviewed your identity submission, but it could not be approved.</p>${reason ? `<p><strong>Review reason:</strong> ${escapeHtml(reason)}</p>` : ""}<p>Please review the feedback and submit your identity documents again.</p>`,
        bodyText: `We reviewed your identity submission, but it could not be approved.${reason ? ` Review reason: ${reason}` : ""} Please review the feedback and submit your identity documents again.`,
        actionLabel: "Review and resubmit",
        actionPath: "/console/kyc",
      };
    }
    case "bot_subscription_expiring":
      return {
        subject: "Your BITKERN bot subscription is expiring",
        preheader: "A reminder about your upcoming bot subscription end date.",
        heading: "Your subscription is ending soon",
        bodyHtml: `<p>Your <strong>${escapeHtml(p.plan_name)}</strong> bot subscription is scheduled to end at <strong>${escapeHtml(p.ends_at)} UTC</strong>.</p><p>There is no automatic renewal or charge. Continue your subscription from your console if you choose.</p>`,
        bodyText: `Your ${String(p.plan_name ?? "")} bot subscription is scheduled to end at ${String(p.ends_at ?? "")} UTC. There is no automatic renewal or charge. Continue your subscription from your console if you choose.`,
        actionLabel: "Manage subscription",
        actionPath: "/console/bots",
      };
    case "bot_subscription_expired":
      return {
        subject: "Your BITKERN bot subscription has expired",
        preheader: "Your bot subscription has reached its end date.",
        heading: "Your subscription has expired",
        bodyHtml: `<p>Your <strong>${escapeHtml(p.plan_name)}</strong> bot subscription ended at <strong>${escapeHtml(p.ends_at)} UTC</strong>.</p><p>This email does not change your position or principal lock terms.</p>`,
        bodyText: `Your ${String(p.plan_name ?? "")} bot subscription ended at ${String(p.ends_at ?? "")} UTC. This email does not change your position or principal lock terms.`,
        actionLabel: "Review your bot",
        actionPath: "/console/bots",
      };
    default:
      return null;
  }
}

function renderEmail(content: EmailContent, recipientName: string) {
  const url = appUrl();
  const actionUrl = url + content.actionPath;
  const safeName = escapeHtml(recipientName);
  const safeSubject = escapeHtml(content.subject);
  const safePreheader = escapeHtml(content.preheader);
  const safeHeading = escapeHtml(content.heading);
  const safeActionLabel = escapeHtml(content.actionLabel);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#080D12;color:#B8C4CE;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#080D12">
    <tr><td align="center" style="padding:38px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
        <tr><td align="center" style="padding:0 0 24px">
          <div style="font-size:23px;line-height:30px;font-weight:800;letter-spacing:1.4px;color:#FFFFFF">BITKERN <span style="color:#47C86E">AI</span></div>
          <div style="padding-top:5px;font-size:11px;line-height:16px;letter-spacing:2px;color:#40D5D5">INTELLIGENCE. ON CHAIN.</div>
        </td></tr>
        <tr><td style="padding:1px;background-color:#26333D;border-radius:14px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#101820;border-radius:13px">
            <tr><td style="height:4px;background-color:#47C86E;border-radius:13px 13px 0 0;font-size:0;line-height:0">&nbsp;</td></tr>
            <tr><td style="padding:34px 36px 36px">
              <div style="margin:0 0 12px;color:#40D5D5;font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase">BITKERN AI · ACCOUNT UPDATE</div>
              <h1 style="margin:0 0 20px;color:#FFFFFF;font-size:25px;line-height:1.3;font-weight:700">${safeHeading}</h1>
              <p style="margin:0 0 18px;color:#B8C4CE;font-size:15px;line-height:1.7">Hello ${safeName},</p>
              <div style="color:#B8C4CE;font-size:15px;line-height:1.75">${content.bodyHtml}</div>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 22px">
                <tr><td align="center" bgcolor="#47C86E" style="border-radius:8px">
                  <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:14px 23px;border:1px solid #47C86E;border-radius:8px;background-color:#47C86E;color:#07110B;font-size:14px;line-height:18px;font-weight:700;text-decoration:none">${safeActionLabel}</a>
                </td></tr>
              </table>
              <p style="margin:0;color:#82919D;font-size:12px;line-height:1.6">If the button doesn't work, copy and paste this link into your browser:<br><a href="${escapeHtml(actionUrl)}" style="color:#40D5D5;text-decoration:underline;word-break:break-all">${escapeHtml(actionUrl)}</a></p>
            </td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:24px 18px 0;color:#687783;font-size:11px;line-height:1.7">
          <div style="color:#82919D;font-weight:700;letter-spacing:1px">BITKERN AI</div>
          <div>Intelligence. On chain.</div>
          <div style="padding-top:8px">You're receiving this email because of activity on your BITKERN AI account.</div>
          <div style="padding-top:5px">© ${new Date().getUTCFullYear()} BITKERN AI. All rights reserved.</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = `BITKERN AI — INTELLIGENCE. ON CHAIN.

${content.heading}

Hello ${recipientName},

${content.bodyText}

${content.actionLabel}: ${actionUrl}

You're receiving this email because of activity on your BITKERN AI account.`;
  return { html, text };
}

export async function deliverQueuedEmails(limit = 25, includeScheduled = false) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from || !appUrl())
    return { configured: false, sent: 0, failed: 0, skipped: 0, claimed: 0 };

  if (includeScheduled) {
    const scheduled = await supabaseAdmin.rpc("enqueue_scheduled_email_notifications");
    if (scheduled.error) throw new Error("Could not enqueue scheduled notifications.");
  }

  const claimed = await supabaseAdmin.rpc("claim_email_notifications", { _limit: limit });
  if (claimed.error) throw new Error("Could not claim email notifications.");

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const job of (claimed.data ?? []) as EmailJob[]) {
    try {
      const profile = await supabaseAdmin
        .from("profiles")
        .select("email,display_name,username")
        .eq("id", job.recipient_user_id)
        .maybeSingle();
      let email = profile.data?.email ?? "";
      if (!email) {
        const authUser = await supabaseAdmin.auth.admin.getUserById(job.recipient_user_id);
        email = authUser.data.user?.email ?? "";
      }

      if (!email) {
        await supabaseAdmin.rpc("finish_email_notification", {
          _id: job.id,
          _sent: false,
          _error: "Recipient email address is unavailable.",
        });
        failed++;
        continue;
      }

      const recipientName = profile.data?.display_name || profile.data?.username || "there";
      const content = messageFor(job);
      if (!content) {
        await supabaseAdmin.rpc("finish_email_notification", {
          _id: job.id,
          _sent: false,
          _error: "Unsupported email event type.",
        });
        skipped++;
        continue;
      }

      const rendered = renderEmail(content, recipientName);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": "bitkern-" + job.id,
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: content.subject,
          html: rendered.html,
          text: rendered.text,
        }),
      });
      const responseText = await response.text();

      if (!response.ok) {
        await supabaseAdmin.rpc("finish_email_notification", {
          _id: job.id,
          _sent: false,
          _error: responseText.slice(0, 450),
        });
        failed++;
        continue;
      }

      await supabaseAdmin.rpc("finish_email_notification", {
        _id: job.id,
        _sent: true,
        _error: null,
      });
      sent++;
    } catch (error) {
      await supabaseAdmin.rpc("finish_email_notification", {
        _id: job.id,
        _sent: false,
        _error: error instanceof Error ? error.message : "Unexpected email worker error",
      });
      failed++;
    }
  }

  return {
    configured: true,
    claimed: (claimed.data ?? []).length,
    sent,
    failed,
    skipped,
  };
}
