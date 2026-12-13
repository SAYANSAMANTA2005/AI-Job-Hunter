import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";
import { recordActivity } from "@/lib/activity";

export const runtime = "nodejs";
export const maxDuration = 30;

type Preferences = { email: string; enabled: boolean };
type DigestLog = { sentOn: string; sentAt: string; jobs: number; messageId?: string };
type JobRecord = {
  role: string; company: string; location: string; match: number; type: string;
  skills: string[]; url: string; posted: string; source: string;
};
type JobPayload = { jobs?: JobRecord[]; totalFetched?: number; sources?: Array<{ name: string; status: string; count: number }> };

function indiaDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character] ?? character);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Run the private job collector every day even while the optional email provider is unconfigured.
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
    if (!host) throw new Error("Production application URL is unavailable.");
    const appUrl = host.startsWith("http") ? host : `https://${host}`;
    const cookie = `${SESSION_COOKIE}=${createSessionToken()}`;
    const response = await fetch(`${appUrl}/api/jobs?limit=100`, {
      headers: { Cookie: cookie, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(22000)
    });
    if (!response.ok) throw new Error(`Job collection failed with HTTP ${response.status}`);
    const payload = await response.json() as JobPayload;
    const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
    const collectedAt = new Date().toISOString();
    const date = indiaDate();

    // Keep a latest snapshot for the dashboard and debugging; no resume or personal profile text is stored here.
    await writePrivateJson("workspace/latest-jobs.json", {
      collectedAt,
      totalFetched: payload.totalFetched ?? jobs.length,
      sourceStatuses: payload.sources ?? [],
      jobs
    });

    const preferences = await readPrivateJson<Preferences | null>("workspace/notifications.json", null);
    if (!preferences?.enabled || !preferences.email) {
      await recordActivity({ kind: "email_skipped", title: "Daily digest not sent", description: "Email notifications are disabled or no recipient is configured." }).catch(() => undefined);
      return NextResponse.json({
        collected: true, sent: false, reason: "notifications_disabled",
        jobs: jobs.length, collectedAt
      });
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) {
      await recordActivity({ kind: "email_skipped", title: "Daily digest not sent", description: "Email provider credentials or verified sender are not configured." }).catch(() => undefined);
      return NextResponse.json({
        collected: true, sent: false, reason: "mail_provider_not_configured",
        jobs: jobs.length, collectedAt
      });
    }

    const previous = await readPrivateJson<DigestLog | null>("workspace/digest-log.json", null);
    if (previous?.sentOn === date) {
      await recordActivity({ kind: "email_skipped", title: "Daily digest already sent", description: "A digest has already been sent for the current India calendar day." }).catch(() => undefined);
      return NextResponse.json({ collected: true, sent: false, reason: "already_sent_today", sentOn: date, jobs: jobs.length });
    }

    const applications = await readPrivateJson<Array<{ job?: { url?: string } }>>("workspace/applications.json", []);
    const savedUrls = new Set(applications.map((item) => item.job?.url).filter((url): url is string => Boolean(url)));
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const matches = jobs
      .filter((job) => job.match >= 60 && !savedUrls.has(job.url))
      .filter((job) => {
        const published = Date.parse(job.posted);
        return Number.isNaN(published) || published >= cutoff;
      })
      .sort((a, b) => b.match - a.match)
      .slice(0, 15);

    if (!matches.length) {
      await recordActivity({ kind: "email_skipped", title: "No new matching jobs to email", description: "No new roles met the digest criteria today." }).catch(() => undefined);
      await writePrivateJson("workspace/digest-log.json", {
        sentOn: date, sentAt: collectedAt, jobs: 0
      } satisfies DigestLog);
      return NextResponse.json({ collected: true, sent: false, reason: "no_new_matches", sentOn: date });
    }

    const rows = matches.map((job) => {
      const url = escapeHtml(job.url);
      const skills = escapeHtml(job.skills?.slice(0, 6).join(", ") || "Skills not listed");
      return `<tr><td style="padding:14px;border-bottom:1px solid #e8eaf0"><strong>${escapeHtml(job.role)}</strong><br><span style="color:#697086">${escapeHtml(job.company)} · ${escapeHtml(job.location)}</span><br><span style="color:#6b5ce7">Estimated match: ${Math.round(job.match)}%</span><br><span style="color:#9298a6;font-size:12px">${skills} · ${escapeHtml(job.source)}</span><br><a href="${url}">View original posting</a></td></tr>`;
    }).join("");
    const plainText = matches.map((job, index) =>
      `${index + 1}. ${job.role} — ${job.company} (${Math.round(job.match)}% estimated match)\n${job.location} | ${job.type} | ${job.source}\n${job.url}`
    ).join("\n\n");

    const mailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [preferences.email],
        subject: `Your CareerPilot daily matches — ${matches.length} new roles`,
        text: `Here are your highest-scoring new roles. Match scores are estimates, not hiring probabilities.\n\n${plainText}\n\nApply only through the original job posting.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#25283a"><h1 style="font-size:22px">Your daily software job matches</h1><p>Here are ${matches.length} recently discovered roles ranked against your saved resume/profile. Match scores are estimates, not hiring probabilities.</p><table style="width:100%;border-collapse:collapse">${rows}</table><p style="color:#9398a7;font-size:12px">Listings stay linked to their original sources. No application was submitted automatically.</p></div>`
      }),
      signal: AbortSignal.timeout(15000)
    });
    const result = await mailResponse.json() as { id?: string; message?: string; name?: string };
    if (!mailResponse.ok) throw new Error(result.message || result.name || `Email provider returned HTTP ${mailResponse.status}`);

    await writePrivateJson("workspace/digest-log.json", {
      sentOn: date, sentAt: collectedAt, jobs: matches.length,
      ...(result.id ? { messageId: result.id } : {})
    } satisfies DigestLog);
    await recordActivity({ kind: "email_sent", title: "Daily job digest sent", description: `Sent ${matches.length} new job matches to the configured recipient.`, provider: "Resend", externalReference: result.id, metadata: { jobs: matches.length } }).catch(() => undefined);
    return NextResponse.json({ collected: true, sent: true, jobs: matches.length, sentOn: date });
  } catch (error) {
    await recordActivity({ kind: "email_failed", title: "Daily job digest failed", description: error instanceof Error ? error.message.slice(0, 450) : "Daily job collection failed." }).catch(() => undefined);
    return NextResponse.json({
      collected: false, sent: false,
      error: error instanceof Error ? error.message : "Daily job collection failed."
    }, { status: 500 });
  }
}
