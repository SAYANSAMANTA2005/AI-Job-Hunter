export type EmploymentType = "Internship" | "Full-time" | "Contract" | "Part-time" | "Other";
export type WorkMode = "Remote" | "Hybrid" | "On-site" | "Unspecified";

export type Job = {
  id: string;
  company: string;
  role: string;
  location: string;
  mode: WorkMode;
  type: EmploymentType;
  match: number;
  source: "Jobicy" | "Remote OK" | "Arbeitnow" | "Ashby" | "Greenhouse" | "Lever";
  url: string;
  skills: string[];
  posted: string;
  description?: string;
  salary?: string;
};

type UnknownRecord = Record<string, unknown>;
const DEFAULT_CANDIDATE_SKILLS = [\n  "C++", "Java", "Python", "JavaScript", "SQL", "Node.js", "Express",\n  "React", "Vite", "Tailwind CSS", "SQLite", "MySQL", "PostgreSQL"\n];\n\nconst PROFILE_SKILLS = [
  "C++", "Python", "Java", "JavaScript", "TypeScript", "React", "Next.js",
  "Node.js", "Express", "SQL", "PostgreSQL", "MySQL", "SQLite", "Docker",
  "Linux", "Git", "REST API", "Redis", "Kafka", "Go", "Kubernetes",
  "AWS", "CI/CD", "Machine Learning", "TensorFlow", "PyTorch", "NLP",
  "Distributed Systems", "System Design", "Data Structures"
];
const ROLE_TERMS = [
  "software engineer", "software development engineer", "software developer", "sde", "swe", "ai/ml", "frontend", "front-end",
  "backend", "back-end", "full stack", "full-stack", "web developer",
  "web engineer", "platform engineer", "developer tools", "devops",
  "cloud engineer", "site reliability", "sre", "systems engineer",
  "infrastructure", "machine learning engineer", "ai engineer",
  "data engineer", "data scientist", "research scientist", "research engineer",
  "security engineer", "application security", "product engineer", "qa engineer",
  "qa automation", "test engineer", "test automation", "mobile developer",
  "android developer", "ios developer", "embedded engineer", "firmware engineer",
  "compiler engineer", "database engineer", "build engineer", "release engineer",
  "robotics engineer"
];
const EARLY_TERMS = ["intern", "internship", "graduate", "new grad", "entry level", "entry-level", "junior", "associate", "trainee"];
const SENIOR_TERMS = ["senior ", "staff ", "principal", "director", "head of", "vice president", "vp ", "10+ years", "8+ years", "7+ years"];

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : value == null ? fallback : String(value).trim();
}
function list(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => str(item)).filter(Boolean);
  return typeof value === "string" ? value.split(/[,|]/).map((item) => item.trim()).filter(Boolean) : [];
}
function safeUrl(value: unknown): string {
  const candidate = str(value);
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}
function employmentType(values: string[]): EmploymentType {
  const value = values.join(" ").toLowerCase();
  if (value.includes("intern")) return "Internship";
  if (value.includes("part-time") || value.includes("part time")) return "Part-time";
  if (value.includes("contract") || value.includes("freelance")) return "Contract";
  if (value.includes("full-time") || value.includes("full time") || value.includes("permanent")) return "Full-time";
  return "Other";
}
function dateText(value: unknown): string {
  if (typeof value === "number" || (typeof value === "string" && /^\\d{10,13}$/.test(value))) {
    const numeric = Number(value);
    const date = new Date(numeric < 100000000000 ? numeric * 1000 : numeric);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  const candidate = str(value);
  const timestamp = Date.parse(candidate);
  return Number.isNaN(timestamp) ? candidate : new Date(timestamp).toISOString();
}
function compactText(value: string): string {
  return value.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}
function extractSkills(text: string, tags: string[]): string[] {
  const haystack = ` ${text.toLowerCase()} ${tags.join(" ").toLowerCase()} `;
  return PROFILE_SKILLS.filter((skill) => {
    const term = skill.toLowerCase();
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9+#.])${escaped}([^a-z0-9+#.]|$)`, "i").test(haystack);
  }).slice(0, 8);
}
export function scoreJob(job: Pick<Job, "role" | "location" | "skills" | "description" | "type">, resumeText = ""): number {
  const title = job.role.toLowerCase();
  const jobContent = `${job.role} ${job.description ?? ""} ${job.skills.join(" ")}`.toLowerCase();
  const profileContent = resumeText.trim() ? resumeText.toLowerCase() : DEFAULT_CANDIDATE_SKILLS.join(" ").toLowerCase();
  const matchedSkills = PROFILE_SKILLS.filter((skill) => {
    const needle = skill.toLowerCase();
    return jobContent.includes(needle) && profileContent.includes(needle);
  });
  const roleHits = ROLE_TERMS.filter((term) => title.includes(term)).length;
  const early = EARLY_TERMS.some((term) => title.includes(term));
  const senior = SENIOR_TERMS.some((term) => title.includes(term));
  const location = job.location.toLowerCase();
  const indiaOrWorldwide = /india|worldwide|anywhere|global|asia|apac/.test(location);
  const skillPoints = Math.min(48, matchedSkills.length * 7);
  const rolePoints = roleHits ? 20 : 7;
  const earlyPoints = early ? 20 : 8;
  const locationPoints = indiaOrWorldwide ? 10 : 6;
  return Math.max(5, Math.min(98, skillPoints + rolePoints + earlyPoints + locationPoints - (senior ? 28 : 0)));
}
function canonicalJob(data: {
  id: string; company: string; role: string; location: string; type: EmploymentType;
  url: string; tags: string[]; posted: string; description: string; salary?: string; source: Job["source"]; mode?: WorkMode;
}, resumeText: string): Job | null {
  if (!data.role || !data.company || !data.url) return null;
  const description = compactText(data.description).slice(0, 5000);
  const job: Job = {
    id: data.id || data.url,
    company: data.company,
    role: data.role,
    location: data.location || "Remote",
    mode: data.mode ?? "Remote",
    type: data.type,
    match: 0,
    source: data.source,
    url: data.url,
    skills: extractSkills(`${data.role} ${description}`, data.tags),
    posted: data.posted || "Date not supplied",
    description,
    ...(data.salary ? { salary: data.salary } : {})
  };
  job.match = scoreJob(job, resumeText);
  return job;
}

export function normalizeJobicy(payload: unknown, resumeText = ""): Job[] {
  const jobs = (payload as UnknownRecord | null)?.jobs;
  if (!Array.isArray(jobs)) return [];
  return jobs.map((raw) => {
    const job = raw as UnknownRecord;
    const types = list(job.jobType);
    const min = str(job.salaryMin);
    const max = str(job.salaryMax);
    const currency = str(job.salaryCurrency);
    const salary = min && max && Number(min) > 0 && Number(max) > 0 ? `${currency} ${min}–${max} / ${str(job.salaryPeriod)}`.trim() : "";
    return canonicalJob({
      id: `jobicy-${str(job.id)}`,
      company: str(job.companyName),
      role: str(job.jobTitle),
      location: str(job.jobGeo, "Remote"),
      type: employmentType(types),
      url: safeUrl(job.url),
      tags: [...list(job.jobIndustry), ...types, str(job.jobLevel)],
      posted: dateText(job.pubDate),
      description: str(job.jobDescription || job.jobExcerpt),
      salary,
      source: "Jobicy"
    }, resumeText);
  }).filter((job): job is Job => Boolean(job));
}

export function normalizeRemoteOk(payload: unknown, resumeText = ""): Job[] {
  if (!Array.isArray(payload)) return [];
  return payload.filter((raw): raw is UnknownRecord => typeof raw === "object" && raw !== null && "position" in raw).map((job) => {
    const tags = list(job.tags);
    const salaryMin = str(job.salary_min);
    const salaryMax = str(job.salary_max);
    const salary = salaryMin || salaryMax ? `${str(job.salary_currency, "USD")} ${salaryMin || "?"}–${salaryMax || "?"}` : "";
    return canonicalJob({
      id: `remoteok-${str(job.id)}`,
      company: str(job.company),
      role: str(job.position),
      location: str(job.location, "Remote / worldwide"),
      type: employmentType(tags),
      url: safeUrl(job.url),
      tags,
      posted: dateText(job.date),
      description: str(job.description),
      salary,
      source: "Remote OK"
    }, resumeText);
  }).filter((job): job is Job => Boolean(job));
}


export function normalizeArbeitnow(payload: unknown, resumeText = ""): Job[] {
  const data = (payload as UnknownRecord | null)?.data;
  if (!Array.isArray(data)) return [];
  return data.map((raw) => {
    const job = raw as UnknownRecord;
    const description = str(job.description);
    const remote = job.remote === true || str(job.remote).toLowerCase() === "true";
    const descriptionLower = description.toLowerCase();
    const location = str(job.location, remote ? "Remote / Europe" : "Europe");
    const mode: WorkMode = remote ? "Remote"
      : /hybrid/.test(descriptionLower) ? "Hybrid"
      : /on.site|office.based|on-site/.test(descriptionLower) ? "On-site"
      : "Unspecified";
    const tags = [...list(job.tags), ...list(job.job_types)];
    return canonicalJob({
      id: `arbeitnow-${str(job.slug || job.id)}`,
      company: str(job.company_name),
      role: str(job.title),
      location: remote && !location.toLowerCase().includes("remote") ? `${location} · Remote` : location,
      type: employmentType(list(job.job_types)),
      url: safeUrl(job.url),
      tags,
      posted: dateText(job.created_at),
      description,
      source: "Arbeitnow",
      mode
    }, resumeText);
  }).filter((job): job is Job => Boolean(job));
}

export function normalizeAshby(payload: unknown, board: string, resumeText = ""): Job[] {
  const rows = (payload as UnknownRecord | null)?.jobs;
  if (!Array.isArray(rows)) return [];
  return rows.filter((raw): raw is UnknownRecord => typeof raw === "object" && raw !== null).map((job) => {
    if (job.isListed === false) return null;
    const secondary = Array.isArray(job.secondaryLocations)
      ? job.secondaryLocations.map((item) => str((item as UnknownRecord).location)).filter(Boolean)
      : [];
    const location = [str(job.location, "Not specified"), ...secondary].filter(Boolean).join(" · ");
    const locationType = str(job.locationType || job.workplaceType).toLowerCase();
    const remote = job.isRemote === true || locationType.includes("remote");
    const mode: WorkMode = remote ? "Remote"
      : locationType.includes("hybrid") ? "Hybrid"
      : locationType.includes("on-site") || locationType.includes("onsite") ? "On-site"
      : "Unspecified";
    const tags = [
      str(job.department), str(job.team), ...list(job.tags),
      ...list(job.employmentType), ...list(job.type)
    ].filter(Boolean);
    const compensation = job.compensation as UnknownRecord | undefined;
    const salary = str(compensation?.scrapeableCompensationSalarySummary || compensation?.compensationTierSummary);
    return canonicalJob({
      id: `ashby-${board.toLowerCase()}-${str(job.id || job.jobUrl || job.title)}`,
      company: board,
      role: str(job.title),
      location,
      type: employmentType([...list(job.employmentType), ...list(job.type)]),
      url: safeUrl(job.jobUrl || job.applyUrl),
      tags,
      posted: dateText(job.publishedAt || job.updatedAt),
      description: str(job.descriptionPlain || job.description || job.descriptionHtml),
      ...(salary ? { salary } : {}),
      source: "Ashby",
      mode
    }, resumeText);
  }).filter((job): job is Job => Boolean(job));
}

export function normalizeGreenhouse(payload: unknown, board: string, resumeText = ""): Job[] {
  const rows = (payload as UnknownRecord | null)?.jobs;
  if (!Array.isArray(rows)) return [];
  return rows.filter((raw): raw is UnknownRecord => typeof raw === "object" && raw !== null).map((job) => {
    const title = str(job.title);
    const rawLocation = job.location;
    const locationObject = typeof rawLocation === "object" && rawLocation !== null
      ? rawLocation as UnknownRecord
      : null;
    const offices = Array.isArray(job.offices)
      ? job.offices.map((item) => str((item as UnknownRecord).name)).filter(Boolean)
      : [];
    const location = str(locationObject?.name, offices.join(" · ") || "Not specified");
    const description = compactText(str(job.content));
    const text = `${title} ${description}`.toLowerCase();
    const mode: WorkMode = /remote|work from home|distributed team|anywhere in the world/.test(text)
      ? "Remote"
      : /hybrid/.test(text) ? "Hybrid"
      : /on.site|on-site|onsite/.test(text) ? "On-site"
      : "Unspecified";
    const departments = Array.isArray(job.departments)
      ? job.departments.map((item) => str((item as UnknownRecord).name)).filter(Boolean)
      : [];
    const tags = [...departments, ...offices, ...list(job.metadata)];
    const type = employmentType([title, description.slice(0,1200)]);
    return canonicalJob({
      id: `greenhouse-${board.toLowerCase().replace(/[^a-z0-9]+/g,"-")}-${str(job.id || job.internal_job_id)}`,
      company: board,
      role: title,
      location,
      type,
      url: safeUrl(job.absolute_url),
      tags,
      posted: dateText(job.updated_at || job.created_at),
      description,
      source: "Greenhouse",
      mode
    }, resumeText);
  }).filter((job): job is Job => Boolean(job));
}

export function filterJobs(jobs: Job[], params: { q?: string; type?: string; location?: string; mode?: string; limit?: number } = {}): Job[] {
  const q = (params.q ?? "").trim().toLowerCase();
  const location = (params.location ?? "").trim().toLowerCase();
  return jobs.filter((job) => {
    const searchable = `${job.role} ${job.company} ${job.location} ${job.skills.join(" ")} ${job.description ?? ""}`.toLowerCase();
    const title = job.role.toLowerCase();
    const matchesRole = ROLE_TERMS.some((term) => title.includes(term));
    const seniorTitle = SENIOR_TERMS.some((term) => title.includes(term));
    const requiresExperience = /(?:^|\D)(?:2|3|4|5|6|7|8|9|10)\+?\s+years?\s+(?:of\s+)?(?:professional\s+)?experience/i.test(job.description ?? "");
    const seniorLevel = seniorTitle || requiresExperience;
    const matchesQuery = !q || searchable.includes(q);
    const matchesType = !params.type || params.type === "All" || job.type === params.type;
    const matchesLocation = !location || location === "worldwide" || job.location.toLowerCase().includes(location) || /worldwide|anywhere|global/.test(job.location.toLowerCase());
    const matchesMode = !params.mode || params.mode === "All" || job.mode === params.mode;
    return matchesRole && !seniorLevel && matchesQuery && matchesType && matchesLocation && matchesMode;
  }).sort((a, b) => b.match - a.match || Date.parse(b.posted) - Date.parse(a.posted)).slice(0, params.limit ?? 100);
}
