import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";

export const runtime = "nodejs";
const STORE_PATH = "workspace/notifications.json";
type Preferences = { email: string; enabled: boolean; updatedAt: string };

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const settings = await readPrivateJson<Preferences | null>(STORE_PATH, null);
  return NextResponse.json({
    settings: settings ? { email: settings.email, enabled: settings.enabled } : { email: "", enabled: false },
    mailProviderReady: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
  });
}

export async function PATCH(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const enabled = body.enabled === true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid recipient email address." }, { status: 400 });
    }
    const settings: Preferences = { email, enabled, updatedAt: new Date().toISOString() };
    await writePrivateJson(STORE_PATH, settings);
    return NextResponse.json({
      settings: { email, enabled },
      mailProviderReady: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
    });
  } catch {
    return NextResponse.json({ error: "Could not save notification preferences." }, { status: 503 });
  }
}
