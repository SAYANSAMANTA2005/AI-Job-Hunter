import { randomUUID } from "node:crypto";
import { list } from "@vercel/blob";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";

export type ActivityKind =
  | "job_discovery_completed" | "job_viewed" | "job_opened" | "job_saved" | "job_dismissed"
  | "resume_uploaded" | "resume_removed" | "resume_tailored" | "resume_downloaded"
  | "email_sent" | "email_failed" | "email_skipped" | "application_status_changed"
  | "approval_requested" | "approval_granted" | "approval_denied"
  | "application_queued" | "application_submission_blocked"
  | "application_submission_confirmed" | "application_submission_failed"
  | "workflow_mode_changed";

export type ActivityEvent = {
  id: string; kind: ActivityKind; occurredAt: string; title: string; description: string;
  jobId?: string; role?: string; company?: string; jobUrl?: string; match?: number;
  resumeVersionId?: string; resumeFileName?: string; status?: string; provider?: string;
  externalReference?: string; metadata?: Record<string, string | number | boolean>;
};

const PREFIX = "workspace/activity-events/";
const SAFE_KINDS = new Set<ActivityKind>([
  "job_viewed", "job_opened", "job_dismissed", "approval_requested",
  "approval_granted", "approval_denied", "workflow_mode_changed", "resume_downloaded"
]);

export function sanitizeClientActivity(input: unknown): Omit<ActivityEvent, "id" | "occurredAt"> | null {
  if (!input || typeof input !== "object") return null;
  const value = input as Record<string, unknown>;
  if (typeof value.kind !== "string" || !SAFE_KINDS.has(value.kind as ActivityKind)) return null;
  const text = (key: string, max: number) => typeof value[key] === "string" ? (value[key] as string).trim().slice(0, max) : "";
  const jobUrl = text("jobUrl", 1000);
  if (jobUrl) {
    try { const url = new URL(jobUrl); if (!["http:", "https:"].includes(url.protocol)) return null; }
    catch { return null; }
  }
  const match = typeof value.match === "number" && Number.isFinite(value.match) ? Math.max(0, Math.min(100, value.match)) : undefined;
  return {
    kind: value.kind as ActivityKind,
    title: text("title", 120) || "Workspace activity",
    description: text("description", 500),
    ...(text("jobId", 180) ? { jobId: text("jobId", 180) } : {}),
    ...(text("role", 180) ? { role: text("role", 180) } : {}),
    ...(text("company", 180) ? { company: text("company", 180) } : {}),
    ...(jobUrl ? { jobUrl } : {}),
    ...(match !== undefined ? { match } : {})
  };
}

export async function recordActivity(event: Omit<ActivityEvent, "id" | "occurredAt">): Promise<ActivityEvent> {
  const entry: ActivityEvent = { ...event, id: randomUUID(), occurredAt: new Date().toISOString() };
  await writePrivateJson(`${PREFIX}${entry.occurredAt.replace(/[:.]/g, "-")}-${entry.id}.json`, entry);
  return entry;
}

export async function readActivity(limit = 250): Promise<ActivityEvent[]> {
  const safeLimit = Number.isFinite(limit) ? Math.min(500, Math.max(1, Math.floor(limit))) : 250;
  const result = await list({ prefix: PREFIX, limit: 500 });
  const files = result.blobs.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime()).slice(0, safeLimit);
  const events = await Promise.all(files.map((file) => readPrivateJson<ActivityEvent | null>(file.pathname, null)));
  return events.filter((event): event is ActivityEvent => Boolean(event));
}
