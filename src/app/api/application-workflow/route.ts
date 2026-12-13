import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";
import { recordActivity } from "@/lib/activity";

export const runtime = "nodejs";
const PATH = "workspace/application-workflow.json";
type Workflow = { mode: "automatic" | "approval" | "manual"; updatedAt: string };

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const settings = await readPrivateJson<Workflow>(PATH, { mode: "automatic", updatedAt: new Date(0).toISOString() });
  return NextResponse.json({
    settings,
    automation: {
      mode: settings.mode,
      adapterCount: 0,
      canSubmitAutomatically: false,
      message: "Automatic mode is enabled, but no employer submission adapters are configured yet. CareerPilot will log and queue roles rather than claim an application was submitted."
    }
  });
}

export async function PATCH(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json() as { mode?: unknown };
    if (body.mode !== "automatic" && body.mode !== "approval" && body.mode !== "manual") {
      return NextResponse.json({ error: "Choose automatic, approval or manual mode." }, { status: 400 });
    }
    const settings: Workflow = { mode: body.mode, updatedAt: new Date().toISOString() };
    await writePrivateJson(PATH, settings);
    await recordActivity({
      kind: "workflow_mode_changed",
      title: "Application workflow updated",
      description: `Application workflow changed to ${settings.mode} mode.`,
      status: settings.mode
    }).catch(() => undefined);
    return NextResponse.json({ settings, automation: { mode: settings.mode, adapterCount: 0, canSubmitAutomatically: false } });
  } catch {
    return NextResponse.json({ error: "Could not save application workflow settings." }, { status: 503 });
  }
}
