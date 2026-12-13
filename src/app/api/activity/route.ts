import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readActivity, recordActivity, sanitizeClientActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? 250);
    return NextResponse.json({ events: await readActivity(limit) });
  } catch {
    return NextResponse.json({ error: "Activity history is unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const event = sanitizeClientActivity(await request.json());
    if (!event) return NextResponse.json({ error: "Unsupported activity event." }, { status: 400 });
    return NextResponse.json({ event: await recordActivity(event) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not record this activity." }, { status: 503 });
  }
}
