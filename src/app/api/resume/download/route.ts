import { get } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson } from "@/lib/private-store";

export const runtime = "nodejs";
type ResumeProfile = { pathname: string; fileName: string; mimeType: string };
export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await readPrivateJson<ResumeProfile | null>("workspace/default-resume.json", null);
  if (!profile?.pathname) return NextResponse.json({ error: "No resume uploaded." }, { status: 404 });
  const result = await get(profile.pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return NextResponse.json({ error: "Resume file not found." }, { status: 404 });
  const headers = new Headers();
  headers.set("Content-Type", profile.mimeType);
  headers.set("Content-Disposition", `attachment; filename="${profile.fileName.replace(/["\\r\\n]/g, "_")}"`);
  headers.set("Cache-Control", "private, no-store");
  return new Response(result.stream, { headers });
}
