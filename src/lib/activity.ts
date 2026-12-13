import { randomUUID } from "node:crypto";
import { list } from "@vercel/blob";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";

import { sanitizeClientActivity, type ActivityKind } from "./activity-validation";
export { sanitizeClientActivity } from "./activity-validation";
export type { ActivityKind } from "./activity-validation";

export type ActivityEvent = {
  id: string; kind: ActivityKind; occurredAt: string; title: string; description: string;
  jobId?: string; role?: string; company?: string; jobUrl?: string; match?: number;
  resumeVersionId?: string; resumeFileName?: string; status?: string; provider?: string;
  externalReference?: string; metadata?: Record<string, string | number | boolean>;
};

const PREFIX = "workspace/activity-events/";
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
