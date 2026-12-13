import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson } from "@/lib/private-store";

export const runtime = "nodejs";

type ResumeVersion = {
  id: string; generatedAt: string; sourceResume: string; role: string;
  company: string; jobUrl: string; fileName: string; markdown: string;
  analysis: { matchedSkills: string[]; missingSkills: string[]; estimatedCoverage: number | null };
};

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-f0-9-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid resume version id." }, { status: 400 });
  const version = await readPrivateJson<ResumeVersion | null>(`workspace/tailored-resumes/${id}.json`, null);
  if (!version) return NextResponse.json({ error: "Resume version not found." }, { status: 404 });
  return NextResponse.json({ version });
}
