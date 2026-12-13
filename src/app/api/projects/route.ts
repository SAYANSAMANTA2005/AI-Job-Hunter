import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";
import { buildPortfolioProject, type PortfolioProject } from "@/lib/project-lab";

export const runtime = "nodejs";
const STORE_PATH = "workspace/projects.json";
type ResumeProfile = { skills?: string[] };

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const projects = await readPrivateJson<PortfolioProject[]>(STORE_PATH, []);
    return NextResponse.json({ projects, count: projects.length });
  } catch (error) {
    console.error("[projects:list] Failed to read private project storage", error);
    return NextResponse.json({
      error: "Project Lab storage is temporarily unavailable. Please retry.",
      code: "PROJECT_STORAGE_READ_FAILED"
    }, { status: 503 });
  }
}
export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json() as { job?: Record<string, unknown> };
    const job = body.job ?? {};
    const role = typeof job.role === "string" ? job.role.trim().slice(0,160) : "";
    const company = typeof job.company === "string" ? job.company.trim().slice(0,160) : "";
    const url = typeof job.url === "string" ? job.url.trim() : "";
    const skills = Array.isArray(job.skills) ? job.skills.filter((x): x is string => typeof x === "string").slice(0,16) : [];
    let validUrl = false;
    try { const parsed = new URL(url); validUrl = parsed.protocol === "https:" || parsed.protocol === "http:"; } catch {}
    if (!role || !company || !validUrl) return NextResponse.json({ error: "A valid job, company and original posting URL are required." }, { status: 400 });
    const resume = await readPrivateJson<ResumeProfile | null>("workspace/default-resume.json", null);
    if (!resume?.skills) return NextResponse.json({ error: "Upload your master resume before generating a skill-gap project." }, { status: 409 });
    const project = buildPortfolioProject({
      id: randomUUID(), createdAt: new Date().toISOString(),
      role, company, url, jobSkills: skills, resumeSkills: resume.skills
    });
    const projects = await readPrivateJson<PortfolioProject[]>(STORE_PATH, []);
    projects.unshift(project);
    await writePrivateJson(STORE_PATH, projects.slice(0,50));
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not generate this project plan." }, { status: 503 });
  }
}
export async function DELETE(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing project id." }, { status: 400 });
  try {
    const projects = await readPrivateJson<PortfolioProject[]>(STORE_PATH, []);
    const next = projects.filter((project) => project.id !== id);
    await writePrivateJson(STORE_PATH, next);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Could not remove this project plan." }, { status: 503 });
  }
}
