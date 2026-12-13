import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";
import { recordActivity } from "@/lib/activity";
import { buildTailoredDraft } from "@/lib/tailor";

export const runtime = "nodejs";

type StoredResume = { fileName: string; extractedText: string; skills: string[] };
type JobInput = {
  role?: unknown; company?: unknown; location?: unknown; type?: unknown;
  url?: unknown; description?: unknown; skills?: unknown;
};

export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json() as { job?: JobInput };
    const job = body.job ?? {};
    const role = typeof job.role === "string" ? job.role.trim().slice(0, 180) : "";
    const company = typeof job.company === "string" ? job.company.trim().slice(0, 180) : "";
    const description = typeof job.description === "string" ? job.description.slice(0, 12000) : "";
    const url = typeof job.url === "string" ? job.url.trim() : "";
    let validUrl = false;
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch { validUrl = false; }
    if (!role || !company || !validUrl) {
      return NextResponse.json({ error: "The selected job record is incomplete." }, { status: 400 });
    }

    const resume = await readPrivateJson<StoredResume | null>("workspace/default-resume.json", null);
    if (!resume?.extractedText) {
      return NextResponse.json({ error: "Upload your master resume in Resume Studio before tailoring." }, { status: 409 });
    }
    const requiredSkills = Array.isArray(job.skills)
      ? job.skills.filter((item): item is string => typeof item === "string").slice(0, 20)
      : [];
    const result = buildTailoredDraft({
      role, company,
      location: typeof job.location === "string" ? job.location : "",
      type: typeof job.type === "string" ? job.type : "",
      url,
      description,
      requiredSkills
    }, resume);
    const versionId = randomUUID();
    const generatedAt = new Date().toISOString();
    await writePrivateJson(`workspace/tailored-resumes/${versionId}.json`, {
      id: versionId, generatedAt, sourceResume: resume.fileName, role, company,
      jobUrl: url, fileName: result.fileName, markdown: result.markdown,
      analysis: result.analysis
    });
    await recordActivity({ kind: "resume_tailored", title: "Role-specific resume version created", description: `Created ${result.fileName} for ${role} at ${company} using ${resume.fileName}.`, role, company, jobUrl: url, resumeVersionId: versionId, resumeFileName: result.fileName, metadata: { matchedSkills: result.analysis.matchedSkills.length, missingSkills: result.analysis.missingSkills.length, estimatedCoverage: result.analysis.estimatedCoverage ?? 0 } }).catch(() => undefined);
    return NextResponse.json({
      success: true,
      ...result,
      resumeVersionId: versionId,
      sourceResume: resume.fileName,
      generatedAt,
      method: "evidence-based deterministic tailoring"
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not prepare a tailored resume draft."
    }, { status: 503 });
  }
}
