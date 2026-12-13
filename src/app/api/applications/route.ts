import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";

export const runtime = "nodejs";
const STORE_PATH = "workspace/applications.json";
const STATUSES = ["Saved", "Applied", "Assessment", "Interview", "Rejected", "Offer", "Closed"] as const;
type Status = typeof STATUSES[number];
type StoredJob = {
  id: string; company: string; role: string; location: string; mode: string;
  type: string; match: number; source: string; url: string; skills: string[];
  posted: string; description?: string; salary?: string;
};
type Application = { id: string; job: StoredJob; status: Status; notes: string; createdAt: string; updatedAt: string; appliedAt?: string };
async function readAll(): Promise<Application[]> {
  return readPrivateJson<Application[]>(STORE_PATH, []);
}
function validJob(value: unknown): StoredJob | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const strings = ["id","company","role","location","mode","type","source","url","posted"];
  if (strings.some((key) => typeof item[key] !== "string" || !(item[key] as string).trim())) return null;
  try { const u = new URL(item.url as string); if (!["https:","http:"].includes(u.protocol)) return null; } catch { return null; }
  return {
    id: String(item.id), company: String(item.company), role: String(item.role), location: String(item.location),
    mode: String(item.mode), type: String(item.type), match: Math.max(0, Math.min(100, Number(item.match) || 0)),
    source: String(item.source), url: String(item.url), posted: String(item.posted),
    skills: Array.isArray(item.skills) ? item.skills.filter((x): x is string => typeof x === "string").slice(0, 12) : [],
    ...(typeof item.description === "string" ? { description: item.description.slice(0, 3000) } : {}),
    ...(typeof item.salary === "string" ? { salary: item.salary.slice(0, 120) } : {})
  };
}
export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { return NextResponse.json({ applications: await readAll() }); }
  catch { return NextResponse.json({ error: "Application storage is unavailable." }, { status: 503 }); }
}
export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const job = validJob(body.job);
    if (!job) return NextResponse.json({ error: "Invalid job record." }, { status: 400 });
    const items = await readAll();
    const existing = items.find((item) => item.job.url === job.url);
    if (existing) return NextResponse.json({ application: existing, alreadySaved: true });
    const now = new Date().toISOString();
    const application: Application = { id: randomUUID(), job, status: "Saved", notes: "", createdAt: now, updatedAt: now };
    items.unshift(application);
    await writePrivateJson(STORE_PATH, items);
    return NextResponse.json({ application }, { status: 201 });
  } catch { return NextResponse.json({ error: "Could not save this opportunity." }, { status: 503 }); }
}
export async function PATCH(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body.id !== "string") return NextResponse.json({ error: "Missing application id." }, { status: 400 });
    const items = await readAll();
    const index = items.findIndex((item) => item.id === body.id);
    if (index < 0) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    const current = items[index];
    const nextStatus = typeof body.status === "string" && STATUSES.includes(body.status as Status) ? body.status as Status : current.status;
    const notes = typeof body.notes === "string" ? body.notes.slice(0, 2000) : current.notes;
    const now = new Date().toISOString();
    items[index] = { ...current, status: nextStatus, notes, updatedAt: now, ...(nextStatus === "Applied" && !current.appliedAt ? { appliedAt: now } : {}) };
    await writePrivateJson(STORE_PATH, items);
    return NextResponse.json({ application: items[index] });
  } catch { return NextResponse.json({ error: "Could not update the application." }, { status: 503 }); }
}
export async function DELETE(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing application id." }, { status: 400 });
  try {
    const items = await readAll();
    const updated = items.filter((item) => item.id !== id);
    await writePrivateJson(STORE_PATH, updated);
    return NextResponse.json({ success: true, removed: items.length !== updated.length });
  } catch { return NextResponse.json({ error: "Could not remove the application." }, { status: 503 }); }
}
