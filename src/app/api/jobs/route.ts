import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { filterJobs, normalizeArbeitnow, normalizeJobicy, normalizeRemoteOk } from "@/lib/jobs";
import { readPrivateJson } from "@/lib/private-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ResumeProfile = { extractedText?: string };
async function loadResumeText(): Promise<string> {
  try {
    const profile = await readPrivateJson<ResumeProfile | null>("workspace/default-resume.json", null);
    return profile?.extractedText?.slice(0, 30000) ?? "";
  } catch { return ""; }
}
export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? 100) || 100));
  const query = searchParams.get("q") ?? "";
  const type = searchParams.get("type") ?? "All";
  const location = searchParams.get("location") ?? "";
  const resumeText = await loadResumeText();
  const [jobicyResult, jobicyApacResult, remoteOkResult, arbeitnowResult] = await Promise.allSettled([
    fetch("https://jobicy.com/api/jobs?count=100", {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000)
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Jobicy returned HTTP ${response.status}`);
      return normalizeJobicy(await response.json(), resumeText);
    }),
    fetch("https://jobicy.com/api/jobs?count=100&geo=apac", {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000)
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Jobicy APAC returned HTTP ${response.status}`);
      return normalizeJobicy(await response.json(), resumeText);
    }),
    fetch("https://remoteok.com/api", {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 900 }, signal: AbortSignal.timeout(12000)
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Remote OK returned HTTP ${response.status}`);
      return normalizeRemoteOk(await response.json(), resumeText);
    }),
    fetch("https://www.arbeitnow.com/api/job-board-api", {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000)
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Arbeitnow returned HTTP ${response.status}`);
      return normalizeArbeitnow(await response.json(), resumeText);
    })
  ]);
  const jobs = [
    ...(jobicyResult.status === "fulfilled" ? jobicyResult.value : []),
    ...(jobicyApacResult.status === "fulfilled" ? jobicyApacResult.value : []),
    ...(remoteOkResult.status === "fulfilled" ? remoteOkResult.value : []),
    ...(arbeitnowResult.status === "fulfilled" ? arbeitnowResult.value : [])
  ];
  const unique = Array.from(new Map(jobs.map((job) => [job.url, job])).values());
  const filtered = filterJobs(unique, { q: query, type, location, limit });
  const sources = [
    { name: "Jobicy", status: jobicyResult.status === "fulfilled" || jobicyApacResult.status === "fulfilled" ? "connected" : "unavailable", count: (jobicyResult.status === "fulfilled" ? jobicyResult.value.length : 0) + (jobicyApacResult.status === "fulfilled" ? jobicyApacResult.value.length : 0), attribution: "Global and APAC feed queries; original Jobicy links retained." },
    { name: "Remote OK", status: remoteOkResult.status === "fulfilled" ? "connected" : "unavailable", count: remoteOkResult.status === "fulfilled" ? remoteOkResult.value.length : 0, attribution: "Remote OK credited on displayed listings." },
    { name: "Arbeitnow", status: arbeitnowResult.status === "fulfilled" ? "connected" : "unavailable", count: arbeitnowResult.status === "fulfilled" ? arbeitnowResult.value.length : 0, attribution: "Arbeitnow links to original employer postings; primarily Europe-focused." }
  ];
  const failed = sources.every((source) => source.status === "unavailable");
  return NextResponse.json({
    jobs: filtered, total: filtered.length, totalFetched: unique.length,
    generatedAt: new Date().toISOString(), sources,
    warning: failed ? "Job sources could not be reached. Check again shortly." : null
  }, { status: failed ? 503 : 200 });
}
