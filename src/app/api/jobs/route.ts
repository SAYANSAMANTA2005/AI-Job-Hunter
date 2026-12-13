import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { filterJobs, normalizeArbeitnow, normalizeAshby, normalizeGreenhouse, normalizeJobicy, normalizeRemoteOk } from "@/lib/jobs";
import { readPrivateJson } from "@/lib/private-store";
import { recordActivity } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The collector fans out to public job feeds. Give the serverless request enough time
// to return partial results even when one upstream feed is slow.
export const maxDuration = 30;

type ResumeProfile = { extractedText?: string };

const GREENHOUSE_BOARDS = [
  { name: "Enveritas", slug: "enveritas" },
  { name: "Built Technologies", slug: "getbuilt" },
  { name: "Point72", slug: "point72" },
  { name: "Greenhouse", slug: "greenhouse" }
] as const;

async function fetchGreenhouseBoards(resumeText: string) {
  const results = await Promise.allSettled(GREENHOUSE_BOARDS.map(async (board) => {
    const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs?content=true`, {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`${board.name} returned HTTP ${response.status}`);
    return normalizeGreenhouse(await response.json(), board.name, resumeText);
  }));
  const jobs = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  const successfulBoards = results.filter((result) => result.status === "fulfilled").length;
  if (!successfulBoards) throw new Error("No Greenhouse company job boards could be reached.");
  return { jobs, successfulBoards, totalBoards: GREENHOUSE_BOARDS.length };
}

const ASHBY_BOARDS = [
  { name: "OpenAI", slug: "openai" },
  { name: "Cursor", slug: "cursor" },
  { name: "Perplexity", slug: "perplexity" },
  { name: "Replit", slug: "replit" }
] as const;

async function fetchAshbyBoards(resumeText: string) {
  const results = await Promise.allSettled(ASHBY_BOARDS.map(async (board) => {
    const response = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${board.slug}?includeCompensation=true`, {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error(`${board.name} returned HTTP ${response.status}`);
    return normalizeAshby(await response.json(), board.name, resumeText);
  }));
  const jobs = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  const successfulBoards = results.filter((result) => result.status === "fulfilled").length;
  if (!successfulBoards) throw new Error("No Ashby company job boards could be reached.");
  return { jobs, successfulBoards, totalBoards: ASHBY_BOARDS.length };
}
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
  const [jobicyResult, jobicyApacResult, remoteOkResult, arbeitnowResult, ashbyResult, greenhouseResult] = await Promise.allSettled([
    fetch("https://jobicy.com/api/jobs?count=100", {
      headers: { Accept: "application/json", "User-Agent": "CareerPilotAI/0.1 personal-career-search" },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000)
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
    }),
    fetchAshbyBoards(resumeText),
    fetchGreenhouseBoards(resumeText)
  ]);
  const jobs = [
    ...(jobicyResult.status === "fulfilled" ? jobicyResult.value : []),
    ...(jobicyApacResult.status === "fulfilled" ? jobicyApacResult.value : []),
    ...(remoteOkResult.status === "fulfilled" ? remoteOkResult.value : []),
    ...(arbeitnowResult.status === "fulfilled" ? arbeitnowResult.value : []),
    ...(ashbyResult.status === "fulfilled" ? ashbyResult.value.jobs : []),
    ...(greenhouseResult.status === "fulfilled" ? greenhouseResult.value.jobs : [])
  ];
  const unique = Array.from(new Map(jobs.map((job) => [job.url, job])).values());
  const filtered = filterJobs(unique, { q: query, type, location, limit });
  const sources = [
    { name: "Jobicy", status: jobicyResult.status === "fulfilled" || jobicyApacResult.status === "fulfilled" ? "connected" : "unavailable", count: (jobicyResult.status === "fulfilled" ? jobicyResult.value.length : 0) + (jobicyApacResult.status === "fulfilled" ? jobicyApacResult.value.length : 0), attribution: "Global and APAC feed queries; original Jobicy links retained." },
    { name: "Remote OK", status: remoteOkResult.status === "fulfilled" ? "connected" : "unavailable", count: remoteOkResult.status === "fulfilled" ? remoteOkResult.value.length : 0, attribution: "Remote OK credited on displayed listings." },
    { name: "Arbeitnow", status: arbeitnowResult.status === "fulfilled" ? "connected" : "unavailable", count: arbeitnowResult.status === "fulfilled" ? arbeitnowResult.value.length : 0, attribution: "Arbeitnow links to original employer postings; primarily Europe-focused." },
    { name: "Company careers (Ashby)", status: ashbyResult.status === "fulfilled" ? "connected" : "unavailable", count: ashbyResult.status === "fulfilled" ? ashbyResult.value.jobs.length : 0, attribution: ashbyResult.status === "fulfilled" ? `${ashbyResult.value.successfulBoards}/${ashbyResult.value.totalBoards} direct company boards connected.` : "Direct careers-board feeds unavailable." },
    { name: "Company careers (Greenhouse)", status: greenhouseResult.status === "fulfilled" ? "connected" : "unavailable", count: greenhouseResult.status === "fulfilled" ? greenhouseResult.value.jobs.length : 0, attribution: greenhouseResult.status === "fulfilled" ? `${greenhouseResult.value.successfulBoards}/${greenhouseResult.value.totalBoards} direct employer boards connected.` : "Greenhouse company boards unavailable." }
  ];
  const failed = sources.every((source) => source.status === "unavailable");
  await recordActivity({
    kind: "job_discovery_completed",
    title: failed ? "Job discovery could not reach feeds" : "Job discovery refreshed",
    description: `${unique.length} unique opportunities collected; ${filtered.length} returned for this search.`,
    match: filtered.length ? Math.round(filtered.reduce((sum, job) => sum + job.match, 0) / filtered.length) : 0,
    metadata: { totalFetched: unique.length, returned: filtered.length, connectedSources: sources.filter((source) => source.status === "connected").length }
  }).catch(() => undefined);
  return NextResponse.json({
    jobs: filtered, total: filtered.length, totalFetched: unique.length,
    generatedAt: new Date().toISOString(), sources,
    warning: failed ? "Job sources could not be reached. Check again shortly." : null
  }, { status: failed ? 503 : 200 });
}
