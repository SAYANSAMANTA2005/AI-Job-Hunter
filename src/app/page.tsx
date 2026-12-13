'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowUpRight, Bell, Bookmark, BriefcaseBusiness, CheckCircle2,
  ChevronRight, CloudUpload, ExternalLink, FileText, Github, LayoutDashboard,
  LockKeyhole, LogOut, Mail, RefreshCw, Search, Settings, Sparkles, Target,
  Trash2, TrendingUp, Zap, History, ShieldCheck, Clock3, FileClock
} from "lucide-react";
import type { Job } from "@/lib/jobs";
import type { PortfolioProject } from "@/lib/project-lab";

type Application = {
  id: string; job: Job; status: "Saved" | "Applied" | "Assessment" | "Interview" | "Rejected" | "Offer" | "Closed";
  notes: string; createdAt: string; updatedAt: string; appliedAt?: string;
};
type ResumeInfo = {
  fileName: string; size: number; mimeType: string; uploadedAt: string;
  pageCount: number | null; skills: string[]; extractedCharacters: number;
};
type SourceInfo = { name: string; status: "connected" | "unavailable"; count: number; attribution: string };
type ActivityEvent = { id: string; kind: string; occurredAt: string; title: string; description: string; jobId?: string; role?: string; company?: string; jobUrl?: string; match?: number; resumeVersionId?: string; resumeFileName?: string; status?: string; provider?: string };

const NAVIGATION = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Job Discovery", icon: BriefcaseBusiness },
  { label: "Resume Studio", icon: FileText },
  { label: "Applications", icon: CheckCircle2 },
  { label: "Activity Center", icon: History },
  { label: "Company Research", icon: Target },
  { label: "Project Lab", icon: Github },
  { label: "Settings", icon: Settings }
];
const STATUSES = ["Saved", "Applied", "Assessment", "Interview", "Rejected", "Offer", "Closed"] as const;

function Stat({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{note}</small></article>;
}

function LoginScreen({ onLogin }: { onLogin: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await onLogin(password); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <main className="login-screen"><form className="login-card" onSubmit={submit}>
    <div className="login-logo"><Sparkles size={21} /></div>
    <div className="eyebrow">PRIVATE CAREER WORKSPACE</div>
    <h1>Welcome back.</h1>
    <p>This workspace is private. Enter your access password to continue.</p>
    <label className="login-label" htmlFor="access-password">Workspace password</label>
    <div className="login-input"><LockKeyhole size={16} /><input id="access-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter access password" required /></div>
    {error && <div className="form-error">{error}</div>}
    <button className="primary-button login-submit" type="submit" disabled={busy}>{busy ? "Signing in…" : "Open my workspace"} <ArrowUpRight size={15} /></button>
    <small className="login-footnote">Your resume and application records are stored in private storage.</small>
  </form></main>;
}

function SourceBadge({ source }: { source: string }) {
  return <span className="source-badge">{source}</span>;
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [active, setActive] = useState("Overview");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicationFilter, setApplicationFilter] = useState("All");
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [workflowMode, setWorkflowMode] = useState<"automatic" | "approval" | "manual">("automatic");
  const [workflowCanSubmit, setWorkflowCanSubmit] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState("Checking supported employer integrations…");
  const [savingWorkflow, setSavingWorkflow] = useState(false);
  const [resume, setResume] = useState<ResumeInfo | null>(null);
  const [sources, setSources] = useState<SourceInfo[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [workMode, setWorkMode] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [jobLoading, setJobLoading] = useState(false);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [alertEmail, setAlertEmail] = useState("");
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [mailReady, setMailReady] = useState(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [tailoringJobId, setTailoringJobId] = useState<string | null>(null);
  const [tailorResult, setTailorResult] = useState<{ markdown: string; fileName: string; sourceResume: string; analysis: { matchedSkills: string[]; missingSkills: string[]; estimatedCoverage: number | null; caveat: string } } | null>(null);
  const [tailoredJob, setTailoredJob] = useState<Job | null>(null);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [projectGenerating, setProjectGenerating] = useState(false);

  const checkSession = useCallback(async () => {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    const data = await response.json();
    setAuthenticated(Boolean(data.authenticated));
    setAuthLoading(false);
  }, []);

  const loadJobs = useCallback(async () => {
    setJobLoading(true);
    setError("");
    try {
      const response = await fetch("/api/jobs?limit=100", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.warning || data.error || "Job feeds are temporarily unavailable.");
      setJobs(data.jobs ?? []);
      setSources(data.sources ?? []);
      setMessage(data.jobs?.length ? `Loaded ${data.jobs.length} live opportunities from connected feeds.` : "No matching roles were found in the current feed snapshot.");
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : "Unknown network error";
      setError(`Could not reach the job-feed API. Please refresh and try again. Details: ${detail}`);
    } finally { setJobLoading(false); }
  }, []);

  const loadActivity = useCallback(async () => {
    try {
      const response = await fetch("/api/activity?limit=250", { cache: "no-store" });
      if (!response.ok) throw new Error(`Activity API returned HTTP ${response.status}`);
      const data = await response.json();
      setActivityEvents(data.events ?? []);
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : "Unknown network error";
      setError(`Could not load Activity Center history. ${detail}`);
    }
  }, []);

  const loadWorkflow = useCallback(async () => {
    const response = await fetch("/api/application-workflow", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setWorkflowMode(data.settings?.mode ?? "automatic");
    setWorkflowCanSubmit(Boolean(data.automation?.canSubmitAutomatically));
    setWorkflowMessage(data.automation?.message ?? "Automatic submission readiness is unavailable.");
  }, []);

  const loadApplications = useCallback(async () => {
    const response = await fetch("/api/applications", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      setApplications(data.applications ?? []);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setAlertEmail(data.settings?.email ?? "");
    setAlertsEnabled(Boolean(data.settings?.enabled));
    setMailReady(Boolean(data.mailProviderReady));
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Projects API returned HTTP ${response.status}`);
      setProjects(data.projects ?? []);
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : "Unknown network error";
      setError(`Could not load saved Project Lab plans. ${detail}`);
    }
  }, []);

  const loadResume = useCallback(async () => {
    const response = await fetch("/api/resume", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      setResume(data.resume ?? null);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => { void checkSession(); }); }, [checkSession]);
  useEffect(() => {
    if (!authenticated) return;
    queueMicrotask(() => {
      void Promise.all([loadJobs(), loadApplications(), loadResume(), loadNotifications(), loadProjects(), loadActivity(), loadWorkflow()]);
    });
  }, [authenticated, loadJobs, loadApplications, loadResume, loadNotifications, loadProjects, loadActivity, loadWorkflow]);

  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const matchesType = filter === "All" || job.type === filter;
    const matchesMode = workMode === "All" || job.mode === workMode;
    const location = job.location.toLowerCase();
    const matchesLocation = locationFilter === "All" ||
      (locationFilter === "India" && /india|bengaluru|bangalore|hyderabad|mumbai|pune|delhi|noida|chennai|kolkata|worldwide|anywhere/.test(location)) ||
      (locationFilter === "APAC" && /asia|apac|india|singapore|australia|japan|korea|worldwide|anywhere/.test(location)) ||
      (locationFilter === "Europe" && /europe|germany|uk|united kingdom|france|netherlands|berlin/.test(location)) ||
      (locationFilter === "USA" && /united states|usa|us |new york|california|san francisco|seattle|austin/.test(location));
    const haystack = `${job.role} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
    return matchesType && matchesMode && matchesLocation && haystack.includes(query.toLowerCase());
  }), [jobs, filter, workMode, locationFilter, query]);
  const savedUrls = useMemo(() => new Set(applications.map((application) => application.job.url)), [applications]);
  const visibleApplications = useMemo(() => applicationFilter === "All" ? applications : applications.filter((application) => application.status === applicationFilter), [applications, applicationFilter]);
  const appliedApplicationsCount = applications.filter((application) => application.status === "Applied").length;
  const highMatches = jobs.filter((job) => job.match >= 70).length;
  const appliedCount = applications.filter((item) => item.status !== "Saved" && item.status !== "Closed").length;
  const confirmedSubmissions = activityEvents.filter((event) => event.kind === "application_submission_confirmed").length;
  const tailoredVersions = activityEvents.filter((event) => event.kind === "resume_tailored").length;
  const sentDigests = activityEvents.filter((event) => event.kind === "email_sent").length;
  const pendingApprovals = activityEvents.filter((event) => event.kind === "approval_requested" && !activityEvents.some((later) => later.jobId && later.jobId === event.jobId && (later.kind === "approval_granted" || later.kind === "approval_denied") && later.occurredAt > event.occurredAt)).length;

  async function trackActivity(event: Record<string, unknown>) {
    try {
      await fetch("/api/activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) });
      await loadActivity();
    } catch { /* behaviour telemetry must never block the primary action */ }
  }

  async function saveWorkflowMode() {
    setSavingWorkflow(true);
    try {
      const response = await fetch("/api/application-workflow", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: workflowMode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save workflow mode.");
      setWorkflowMessage(data.automation?.message ?? "Workflow settings saved.");
      setMessage("Application workflow preferences saved.");
      await loadActivity();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save workflow mode."); }
    finally { setSavingWorkflow(false); }
  }

  async function downloadResumeVersion(id: string) {
    const response = await fetch(`/api/resume/versions?id=${encodeURIComponent(id)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Could not retrieve this resume version."); return; }
    const blob = new Blob([data.version.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = data.version.fileName;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    await trackActivity({ kind: "resume_downloaded", title: "Saved resume version downloaded", description: `Downloaded tailored resume for ${data.version.role} at ${data.version.company}.`, role: data.version.role, company: data.version.company, jobUrl: data.version.jobUrl });
  }

  async function login(password: string) {
    const response = await fetch("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Login failed.");
    setAuthenticated(true);
  }
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setJobs([]); setApplications([]); setResume(null);
  }
  async function saveJob(job: Job) {
    setError(""); setMessage("");
    const response = await fetch("/api/applications", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ job })
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Could not save job."); return; }
    await loadApplications();
    await loadActivity();
    setMessage(data.alreadySaved ? "This opportunity is already in your tracker." : "Opportunity saved to your application tracker.");
  }
  async function updateApplication(id: string, status: string, notes?: string) {
    const response = await fetch("/api/applications", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status, notes })
    });
    if (!response.ok) { setError("Could not update this application."); return; }
    await Promise.all([loadApplications(), loadActivity()]);
  }
  function exportApplicationsCsv() {
    if (!applications.length) return;
    const headers = ["Company","Role","Location","Type","Source","Match estimate","Status","Saved at","Applied at","Notes","Original posting"];
    const values = applications.map((item) => [
      item.job.company, item.job.role, item.job.location, item.job.type, item.job.source,
      String(item.job.match), item.status, item.createdAt, item.appliedAt ?? "", item.notes, item.job.url
    ]);
    const csv = [headers, ...values].map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
    ).join("\\r\\n");
    const blob = new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "careerpilot-applications.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function removeApplication(id: string) {
    const response = await fetch(`/api/applications?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) { setError("Could not remove this application."); return; }
    await loadApplications();
    setMessage("Opportunity removed from your tracker.");
  }
  async function uploadResume(file?: File) {
    if (!file) return;
    setResumeLoading(true); setError(""); setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/resume", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Resume upload failed.");
      setResume(data.resume);
      await Promise.all([loadJobs(), loadActivity()]);
      setMessage("Your resume has been stored privately and its text extracted for job matching.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Resume upload failed.");
    } finally { setResumeLoading(false); }
  }
  async function downloadTailoredDocx() {
    if (!tailoredJob) {
      setError("Choose a job and prepare its tailored draft first.");
      return;
    }
    setError("");
    try {
      const response = await fetch("/api/resume/tailor/docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: tailoredJob })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Word export failed.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${tailoredJob.role.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-resume-draft.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      await trackActivity({ kind: "resume_downloaded", title: "Tailored resume DOCX downloaded", description: `Downloaded Word resume for ${tailoredJob.role} at ${tailoredJob.company}.`, role: tailoredJob.role, company: tailoredJob.company, jobUrl: tailoredJob.url });
      setMessage("Editable Word resume downloaded. Review all details before applying.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Word export failed.");
    }
  }

  async function tailorForJob(job: Job) {
    setTailoringJobId(job.id);
    setError(""); setMessage(""); setTailorResult(null);
    try {
      const response = await fetch("/api/resume/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not tailor your resume.");
      setTailorResult(data);
      setTailoredJob(job);
      await loadActivity();
      setActive("Resume Studio");
      setMessage(`Prepared an evidence-based draft for ${job.role} at ${job.company}. Review it before using.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not tailor your resume.");
    } finally {
      setTailoringJobId(null);
    }
  }

  async function createProjectPlan() {
    if (!tailoredJob) {
      setError("Tailor a role first so the Project Lab can use its requirements.");
      return;
    }
    setProjectGenerating(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/projects", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({job:tailoredJob})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate a project plan.");
      setProjects((current) => [data.project, ...current.filter((item) => item.id !== data.project.id)]);
      setActive("Project Lab");
      setMessage("Saved a project blueprint. It is a plan, not a completed portfolio project.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not generate a project plan.");
    } finally {
      setProjectGenerating(false);
    }
  }
  async function removeProject(id: string) {
    const response = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, {method:"DELETE"});
    if (!response.ok) { setError("Could not remove this project plan."); return; }
    setProjects((current) => current.filter((item) => item.id !== id));
  }

  async function saveNotifications(event: FormEvent) {
    event.preventDefault();
    setSavingAlerts(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: alertEmail, enabled: alertsEnabled })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save notification preferences.");
      setMailReady(Boolean(data.mailProviderReady));
      setMessage(alertsEnabled
        ? data.mailProviderReady
          ? "Daily job digest is enabled."
          : "Preferences saved. Add a Resend key and verified sender to activate delivery."
        : "Daily job digest disabled.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save notification preferences.");
    } finally {
      setSavingAlerts(false);
    }
  }

  async function removeResume() {
    const response = await fetch("/api/resume", { method: "DELETE" });
    if (!response.ok) { setError("Could not remove the stored resume."); return; }
    setResume(null); await loadActivity(); setMessage("Master resume removed from private storage.");
  }

  if (authLoading) return <main className="loading-screen"><div className="brand-mark"><Sparkles size={19} /></div><span>Opening your private workspace…</span></main>;
  if (!authenticated) return <LoginScreen onLogin={login} />;

  const jobPanel = <section className="panel job-panel">
    <div className="panel-heading"><div><h2>{active === "Overview" ? "Recommended opportunities" : "Live job opportunities"}</h2><p>Roles collected from public job feeds and ranked against your skills.</p></div><button className="link-button" onClick={() => void loadJobs()} disabled={jobLoading}><RefreshCw size={13} className={jobLoading ? "spin" : ""} /> Refresh feeds</button></div>
    <div className="search-controls">
      <label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search roles, companies or skills…" /></label>
      <select aria-label="Filter by job type" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All</option><option>Internship</option><option>Full-time</option><option>Contract</option><option>Part-time</option></select>
      <select aria-label="Filter by location region" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)}><option>All</option><option>India</option><option>APAC</option><option>Europe</option><option>USA</option></select>
      <select aria-label="Filter by work mode" value={workMode} onChange={(event) => setWorkMode(event.target.value)}><option>All</option><option>Remote</option><option>Hybrid</option><option>On-site</option><option>Unspecified</option></select>
    </div>
    {jobLoading && jobs.length === 0 && <p className="empty-state">Fetching live remote opportunities…</p>}
    <div className="job-list">{filteredJobs.map((job) => <article className="job-row" key={job.id}>
      <div className="company-avatar">{job.company.slice(0, 1).toUpperCase()}</div>
      <div className="job-details">
        <div className="job-title">{job.role}<span className="match-pill">{job.match}% match</span></div>
        <div className="job-meta">{job.company} <span>•</span> {job.location} <span>•</span> {job.type}</div>
        <div className="skill-tags">{job.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
        <div className="job-attribution"><SourceBadge source={job.source} /> <span>{job.posted}</span>{job.salary && <span>{job.salary}</span>}</div>
        {job.description && <details className="job-description"><summary>Job description</summary><p>{job.description}</p></details>}
      </div>
      <div className="job-actions"><button className="tailor-button" onClick={() => void tailorForJob(job)} disabled={tailoringJobId === job.id} title="Create a draft using only documented resume evidence"><FileText size={13} /> {tailoringJobId === job.id ? "Drafting…" : "Tailor"}</button><button className={savedUrls.has(job.url) ? "save-button saved" : "save-button"} onClick={() => void saveJob(job)} title={savedUrls.has(job.url) ? "Already tracked" : "Save to application tracker"} aria-label="Save job"><Bookmark size={15} fill={savedUrls.has(job.url) ? "currentColor" : "none"} /></button><a className="job-open" href={job.url} target="_blank" rel="noopener noreferrer" onClick={() => void trackActivity({ kind: "job_opened", title: "Original job listing opened", description: `Opened ${job.role} at ${job.company}.`, role: job.role, company: job.company, jobUrl: job.url, match: job.match })} aria-label={`Open ${job.role} at ${job.company}`}><ExternalLink size={16} /></a></div>
    </article>)}{filteredJobs.length === 0 && !jobLoading && <p className="empty-state">No roles match these filters. Try a broader search or refresh the feeds.</p>}</div>
    <p className="sample-disclaimer">Listings stay attributed to their original sources. Apply on the employer/job-board website; no application is submitted automatically.</p>
  </section>;

  const resumePanel = <section className="panel resume-panel">
    <div className="panel-heading"><div><h2>Master resume</h2><p>Private file storage and text extraction.</p></div><FileText className="subtle-icon" size={18} /></div>
    <label className="upload-zone"><input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => void uploadResume(event.target.files?.[0])} /><span className="upload-symbol"><CloudUpload size={19} /></span><b>{resumeLoading ? "Uploading and parsing…" : resume ? "Upload a replacement resume" : "Upload your master resume"}</b><small>PDF or DOCX · up to 4 MB</small><em><span>Choose file</span></em></label>
    {resume ? <><div className="resume-file"><div className="pdf-badge">CV</div><div className="resume-file-info"><b>{resume.fileName}</b><small>{(resume.size / 1024).toFixed(0)} KB · {resume.pageCount ? `${resume.pageCount} pages · ` : ""}text extracted</small></div><a className="job-open" href="/api/resume/download" aria-label="Download stored resume"><ArrowUpRight size={15} /></a></div><div className="skill-tags resume-skills">{resume.skills.map((skill) => <span key={skill}>{skill}</span>)}</div><button className="text-danger" onClick={() => void removeResume()}><Trash2 size={13} /> Remove stored resume</button></> : <p className="empty-state compact">No master resume uploaded yet.</p>}
    <p className="privacy-note"><CheckCircle2 size={13} /> Stored in private Blob storage. Only this signed-in workspace can read it.</p>
  </section>;

  const applicationsPanel = <section className="panel applications-panel">
    <div className="panel-heading"><div><h2>Application tracker</h2><p>See exactly which opportunities you have saved and which you have marked as applied.</p></div><div className="application-heading-actions"><span className="count-pill">{appliedApplicationsCount} applied · {applications.length} tracked</span><button className="secondary-button export-button" onClick={exportApplicationsCsv} disabled={!applications.length}>Export CSV <ArrowUpRight size={12}/></button></div></div>
    <div className="application-filters"><label htmlFor="application-status-filter">Show jobs</label><select id="application-status-filter" value={applicationFilter} onChange={(event) => setApplicationFilter(event.target.value)}><option value="All">All tracked jobs</option>{STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}</select><span>{visibleApplications.length} shown</span></div>
    <p className="application-status-help"><strong>Applied</strong> means you have marked that you completed the application on the employer&apos;s website. It is not an employer-verified submission.</p>
    {applications.length === 0 ? <div className="empty-tracker"><Bookmark size={22} /><b>No saved opportunities yet</b><p>Save a role in Job Discovery to add it here.</p><button className="secondary-button" onClick={() => setActive("Job Discovery")}>Explore jobs <ArrowUpRight size={13} /></button></div> :
    visibleApplications.length === 0 ? <div className="empty-tracker"><Search size={22}/><b>No jobs with this status</b><p>Change the filter or update a job&apos;s status below.</p></div> :
    <div className="application-list">{visibleApplications.map((application) => <article className="application-row" key={application.id}>
      <div className="company-avatar">{application.job.company.slice(0,1).toUpperCase()}</div>
      <div className="application-info"><b>{application.job.role}</b><span>{application.job.company} · {application.job.location} · {application.job.source}</span><small>Status: <strong>{application.status}</strong> · Added {new Date(application.createdAt).toLocaleDateString()}{application.appliedAt ? ` · Marked applied ${new Date(application.appliedAt).toLocaleDateString()}` : ""}</small><a href={application.job.url} target="_blank" rel="noopener noreferrer">Open original listing <ExternalLink size={11} /></a><input className="application-note-input" type="text" placeholder="Add a private note…" aria-label={`Private note for ${application.job.role}`} defaultValue={application.notes} onBlur={(event) => void updateApplication(application.id, application.status, event.target.value)} /></div>
      <div className="application-controls"><select aria-label={`Status for ${application.job.role}`} value={application.status} onChange={(event) => void updateApplication(application.id, event.target.value)}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select><button className="remove-button" onClick={() => void removeApplication(application.id)} title="Remove from tracker" aria-label="Remove application"><Trash2 size={14} /></button></div>
    </article>)}</div>}
  </section>;

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sparkles size={19} /></div><div><b>careerpilot<span>AI</span></b><small>CAREER COMMAND CENTER</small></div></div>
      <div className="workspace"><div className="avatar">SS</div><div><b>Sayan Samanta</b><small>Private workspace</small></div><ChevronRight size={15} /></div>
      <p className="nav-heading">WORKSPACE</p>
      <nav className="nav-list">{NAVIGATION.map(({ label, icon: Icon }) => <button key={label} onClick={() => setActive(label)} className={active === label ? "nav-link active" : "nav-link"}><Icon size={17} /><span>{label}</span>{label === "Applications" && applications.length > 0 && <i>{applications.length}</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="automation-card"><div className="automation-title"><Zap size={15} /> AI automation</div><p>Live job collection and private resume matching are active. Email digests need a mail connection.</p><button onClick={() => setActive("Settings")}>View integrations <ArrowUpRight size={13} /></button></div><div className="profile-row"><div className="avatar tiny">SS</div><div><b>Sayan Samanta</b><small>Signed in</small></div><button className="icon-button" onClick={() => void logout()} aria-label="Sign out"><LogOut size={16} /></button></div></div>
    </aside>

    <section className="main-area">
      <header className="topbar"><div className="breadcrumb">Workspace <ChevronRight size={13} /> <b>{active}</b></div><div className="top-actions"><span className="system-status"><i /> Private workspace</span><button className="icon-button" aria-label="Notifications"><Bell size={18} /></button><div className="avatar tiny">SS</div><button className="icon-button" onClick={() => void logout()} aria-label="Sign out"><LogOut size={17} /></button></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={13} /> YOUR SOFTWARE CAREER WORKSPACE</div><h1>{active === "Overview" ? "Welcome back, Sayan" : active}</h1><p>Find relevant opportunities, tailor your preparation and keep every application organized.</p></div><button className="primary-button" onClick={() => setActive("Job Discovery")}><Search size={16} /> Find opportunities</button></div>
        {(message || error) && <div className={error ? "notice-banner error-banner" : "notice-banner"}><div className="notice-icon">{error ? <Activity size={19} /> : <CheckCircle2 size={19} />}</div><div><b>{error ? "Action needs attention" : "Workspace update"}</b><p>{error || message}</p></div><button onClick={() => { setError(""); setMessage(""); }} aria-label="Dismiss notification">Dismiss <ChevronRight size={14} /></button></div>}

        {active === "Overview" && <>
          <div className="notice-banner"><div className="notice-icon"><Target size={20} /></div><div><b>Your opportunity feeds are connected</b><p>{sources.filter((source) => source.status === "connected").length} live sources responding · {jobs.length} roles loaded in this session.</p></div><button onClick={() => setActive("Job Discovery")}>Browse roles <ChevronRight size={15} /></button></div>
          <div className="stats-grid">
            <Stat icon={<BriefcaseBusiness />} label="Live opportunities" value={String(jobs.length)} note="Remote listings from connected feeds" />
            <Stat icon={<Target />} label="Strong matches" value={String(highMatches)} note="Estimated skills and role fit ≥ 70%" />
            <Stat icon={<Bookmark />} label="Saved opportunities" value={String(applications.length)} note="Stored in your private tracker" />
            <Stat icon={<TrendingUp />} label="Active applications" value={String(appliedCount)} note="Moved beyond Saved status" />
          </div>
          <div className="dashboard-grid"><div>{jobPanel}</div><div className="right-column">{resumePanel}<section className="panel integrations-panel"><div className="panel-heading"><div><h2>Job sources</h2><p>Connection status and source attribution.</p></div><Activity className="subtle-icon" size={18} /></div>{sources.map((source) => <div className="integration-row" key={source.name}><span className="integration-icon"><BriefcaseBusiness /></span><div><b>{source.name}</b><small>{source.count} listings loaded · credited at source</small></div><span className={source.status === "connected" ? "connection-state connected" : "connection-state"}>{source.status === "connected" ? "Connected" : "Unavailable"}</span></div>)}<div className="integration-row"><span className="integration-icon"><Mail /></span><div><b>Email digests</b><small>Needs Gmail OAuth or SMTP authorization</small></div><span className="connection-state">Not connected</span></div></section></div></div>
        </>}

        {active === "Job Discovery" && <>{jobPanel}<div className="source-footnotes"><p><b>Jobicy:</b> public remote jobs feed; listings are delayed and refreshed no more than once per hour.</p><p><b>Remote OK:</b> public remote jobs feed; credit and original links are displayed.</p><p><b>Arbeitnow:</b> mainly Europe-focused job feed; source and employer links are retained.</p></div></>}
        {active === "Resume Studio" && <div className="resume-workspace">{resumePanel}<section className="panel"><div className="panel-heading"><div><h2>Resume matching profile</h2><p>Skills extracted from your uploaded resume inform opportunity scoring.</p></div><Sparkles className="subtle-icon" size={18} /></div>{resume ? <><div className="resume-summary"><b>{resume.skills.length} recognizable skills found</b><p>{resume.extractedCharacters.toLocaleString()} characters extracted from {resume.fileName}. Scanned/image-only resumes need OCR and are not silently guessed.</p></div><div className="skill-tags resume-skills">{resume.skills.map((skill) => <span key={skill}>{skill}</span>)}</div></> : <p className="empty-state">Upload your master resume to activate personalized skill matching. The current opportunity score uses the candidate skills configured in this project.</p>}</section>
        {tailorResult && <section className="panel tailored-draft-panel">
          <div className="panel-heading"><div><h2>Tailored resume draft</h2><p>Based on {tailorResult.sourceResume}. Verify every claim before applying.</p></div><span className="count-pill">{tailorResult.analysis.estimatedCoverage === null ? "No skill tags" : `${tailorResult.analysis.estimatedCoverage}% tag coverage`}</span></div>
          <div className="tailor-analysis"><div><b>Matched skills</b><div className="skill-tags">{tailorResult.analysis.matchedSkills.map((skill) => <span key={skill}>{skill}</span>)}{tailorResult.analysis.matchedSkills.length === 0 && <small>None detected</small>}</div></div><div><b>Skills not found in your resume</b><div className="skill-tags">{tailorResult.analysis.missingSkills.map((skill) => <span className="gap-tag" key={skill}>{skill}</span>)}{tailorResult.analysis.missingSkills.length === 0 && <small>None detected from job tags</small>}</div></div></div>
          <p className="privacy-note">{tailorResult.analysis.caveat}</p>
          <pre className="draft-preview">{tailorResult.markdown}</pre>
          <div className="draft-actions"><a className="primary-button" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(tailorResult.markdown)}`} download={tailorResult.fileName}>Download tailored draft <ArrowUpRight size={14} /></a><button className="secondary-button" onClick={() => void downloadTailoredDocx()}>Download editable DOCX <FileText size={13} /></button><button className="secondary-button" onClick={() => void createProjectPlan()} disabled={projectGenerating}>{projectGenerating ? "Generating…" : "Create skill-gap project plan"} <ArrowUpRight size={13} /></button><button className="secondary-button" onClick={() => setTailorResult(null)}>Close draft</button></div>
        </section>}
      </div>}
        {active === "Applications" && applicationsPanel}
        {active === "Activity Center" && <section className="activity-center">
          <div className="activity-stats stats-grid">
            <Stat icon={<CheckCircle2 />} label="Verified submissions" value={String(confirmedSubmissions)} note="Only employer/provider confirmations count" />
            <Stat icon={<FileClock />} label="Tailored resume versions" value={String(tailoredVersions)} note="Saved privately with version history" />
            <Stat icon={<Mail />} label="Digests delivered" value={String(sentDigests)} note="Confirmed by the email provider" />
            <Stat icon={<Clock3 />} label="Pending approvals" value={String(pendingApprovals)} note="Waiting for your review" />
          </div>
          <section className="panel workflow-panel">
            <div className="panel-heading"><div><h2><Zap size={15} /> Application automation</h2><p>Choose how CareerPilot handles opportunities after they enter your tracker.</p></div><span className={workflowCanSubmit ? "connection-state connected" : "connection-state"}>{workflowCanSubmit ? "Submission adapters ready" : "Adapters not connected"}</span></div>
            <div className="workflow-controls"><label className="settings-label" htmlFor="workflow-mode">Workflow mode</label><select id="workflow-mode" className="settings-input" value={workflowMode} onChange={(event) => setWorkflowMode(event.target.value as "automatic" | "approval" | "manual")}><option value="automatic">Automatic — submit when a verified adapter is available</option><option value="approval">Approval required before submission</option><option value="manual">Manual application tracking</option></select><button className="primary-button" onClick={() => void saveWorkflowMode()} disabled={savingWorkflow}>{savingWorkflow ? "Saving…" : "Save workflow mode"}</button></div>
            <div className="automation-readiness"><ShieldCheck size={17} /><div><b>{workflowMode === "automatic" ? "Automatic mode selected" : workflowMode === "approval" ? "Approval mode selected" : "Manual mode selected"}</b><p>{workflowMessage}</p><small>Current integration status: no verified employer application-submit adapters are configured. CareerPilot will not submit through arbitrary forms, bypass CAPTCHA/MFA, or invent a success confirmation.</small></div></div>
          </section>
          <section className="panel"><div className="panel-heading"><div><h2>Activity timeline</h2><p>Persistent audit history for discoveries, candidate actions, resume versions, email and application workflow.</p></div><button className="link-button" onClick={() => void Promise.all([loadActivity(), loadWorkflow()])}><RefreshCw size={13}/> Refresh</button></div>
            {activityEvents.length === 0 ? <div className="empty-tracker"><History size={23}/><b>No activity recorded yet</b><p>Refresh jobs, save an opportunity, upload a resume or tailor a role to start building your audit trail.</p></div> : <div className="activity-timeline">{activityEvents.map((event) => <article className="activity-event" key={event.id}><span className={event.kind.includes("failed") || event.kind.includes("blocked") ? "activity-marker warning" : event.kind.includes("confirmed") || event.kind === "email_sent" ? "activity-marker success" : "activity-marker"}><Activity size={14}/></span><div className="activity-event-body"><div className="activity-event-head"><b>{event.title}</b><time>{new Date(event.occurredAt).toLocaleString()}</time></div><p>{event.description}</p>{(event.role || event.company) && <small>{event.role}{event.company ? ` · ${event.company}` : ""}{event.match !== undefined ? ` · ${event.match}% estimated match` : ""}</small>}{event.resumeVersionId && <button className="link-button" onClick={() => void downloadResumeVersion(event.resumeVersionId!)}><FileText size={13}/> Download saved resume version</button>}{event.jobUrl && <a className="activity-source-link" href={event.jobUrl} target="_blank" rel="noopener noreferrer">Original listing <ExternalLink size={11}/></a>}{event.status && <span className="source-badge">{event.status}</span>}{event.kind === "approval_requested" && <p className="approval-notice">Approval does not submit this application. No employer submission adapter is connected yet. Open the original listing to apply, then mark it <strong>Applied</strong> in the Applications tracker.</p>}</div></article>)}</div>}
          </section>
          <section className="panel activity-legend"><b>How to see which jobs you applied to</b><p>Open <strong>Applications</strong> in the left menu and filter by <strong>Applied</strong>. Change a job&apos;s status to Applied after completing the employer&apos;s application form. The Activity Center records the status change and links to the original vacancy. A verified submission is different: it requires a connected employer/provider adapter to confirm the submission. No submission adapters are currently configured.</p></section>
        </section>}

        {active === "Project Lab" && <section className="project-lab">
          <div className="panel project-intro"><div className="eyebrow"><Sparkles size={13} /> PORTFOLIO BUILDER</div><h2>Build proof for your skill gaps.</h2><p>Turn job requirements missing from your master resume into a practical project plan. Every plan includes milestones and acceptance tests; it is not counted as completed experience.</p><button className="secondary-button" onClick={() => setActive("Job Discovery")}>Find a role to analyse <ArrowUpRight size={13} /></button></div>
          {projects.length === 0 ? <section className="panel empty-projects"><Target size={24}/><b>No project plans saved yet</b><p>Tailor a job in Job Discovery, then create a skill-gap project plan from the analysis.</p></section> :
            <div className="project-cards">{projects.map((project) => <article className="panel project-card" key={project.id}>
              <div className="project-card-head"><div><span className="source-badge">Project blueprint</span><h3>{project.title}</h3><p>{project.targetRole} · {project.targetCompany}</p></div><button className="remove-button" aria-label="Delete project plan" title="Delete project plan" onClick={() => void removeProject(project.id)}><Trash2 size={14}/></button></div>
              <p className="project-objective">{project.objective}</p>
              <div className="skill-tags">{project.focusSkills.map((skill) => <span key={skill}>{skill}</span>)}</div>
              {project.skillGaps.length > 0 && <p className="project-gap-note">Learning targets (not current qualifications): {project.skillGaps.join(", ")}</p>}
              <div className="project-stack"><b>Suggested stack</b><span>{project.stack.join(" · ")}</span></div>
              <details className="project-milestones"><summary>{project.milestones.length} milestones · {project.testingPlan.length} test requirements</summary>
                {project.milestones.map((milestone,index) => <div className="milestone" key={milestone.title}><b>{index+1}. {milestone.title}</b><p>{milestone.outcome}</p><ul>{milestone.tasks.map((task) => <li key={task}>{task}</li>)}</ul><small>Accept when: {milestone.acceptanceCriteria.join(" ")}</small></div>)}
                <div className="milestone"><b>Testing plan</b><ul>{project.testingPlan.map((item) => <li key={item}>{item}</li>)}</ul></div>
              </details>
              <div className="draft-actions"><a className="primary-button" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(project.markdown)}`} download={`project-${project.id}.md`}>Download project brief <ArrowUpRight size={13}/></a><a className="link-button" href={project.sourceJobUrl} target="_blank" rel="noopener noreferrer">Original job <ExternalLink size={12}/></a></div>
            </article>)}</div>}
        </section>}
        {["Company Research","Settings"].includes(active) && <section className="panel placeholder-panel"><span className="quick-icon violet"><Sparkles size={19} /></span><h2>{active} workspace</h2><p>This module is not connected yet. The live job feeds, private resume storage, resume tailoring and application tracker are already functional.</p>{active === "Settings" && <>
          <form className="notification-settings" onSubmit={saveNotifications}>
            <div className="panel-heading">
              <div><h3>Daily job email</h3><p>Receive your strongest new matches once a day.</p></div>
              <span className={mailReady ? "connection-state connected" : "connection-state"}>{mailReady ? "Mail provider ready" : "Mail provider needs setup"}</span>
            </div>
            <label className="settings-label" htmlFor="alert-email">Send the digest to</label>
            <input className="settings-input" id="alert-email" type="email" autoComplete="email" placeholder="you@example.com" value={alertEmail} onChange={(event) => setAlertEmail(event.target.value)} required />
            <label className="settings-toggle">
              <input type="checkbox" checked={alertsEnabled} onChange={(event) => setAlertsEnabled(event.target.checked)} />
              <span><b>Enable daily job digest</b><small>Only new roles with an estimated match score of 60% or above, excluding jobs already saved.</small></span>
            </label>
            <button className="primary-button" type="submit" disabled={savingAlerts}>{savingAlerts ? "Saving…" : "Save email preferences"}</button>
            {!mailReady && <p className="settings-hint">Delivery activates when a Resend API key and verified sender address are configured in the deployment. Your recipient preference is saved privately.</p>}
          </form>
          <div className="settings-status">
            <div><b>Workspace security</b><span>Password-protected session with HTTP-only signed cookie.</span></div>
            <div><b>Resume storage</b><span>Private Vercel Blob store in Mumbai region.</span></div>
            <div><b>Schedule</b><span>Daily at approximately 7:00 AM India time; actual dispatch can occur later within the scheduled hour.</span></div>
          </div>
        </>}</section>}
        <footer>CareerPilot AI <span>•</span> Private career workspace <span>•</span> Live feed sources linked at original listings</footer>
      </div>
    </section>
  </main>;
}
