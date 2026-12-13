export type ProjectMilestone = {
  title: string;
  outcome: string;
  tasks: string[];
  acceptanceCriteria: string[];
};
export type PortfolioProject = {
  id: string;
  createdAt: string;
  title: string;
  targetRole: string;
  targetCompany: string;
  sourceJobUrl: string;
  objective: string;
  focusSkills: string[];
  skillGaps: string[];
  stack: string[];
  features: string[];
  milestones: ProjectMilestone[];
  testingPlan: string[];
  deliverables: string[];
  resumeBulletGuidance: string;
  markdown: string;
};

type Recipe = { stack: string[]; feature: string; acceptance: string };
const RECIPES: Array<{ match: RegExp; recipe: Recipe }> = [
  { match: /redis/, recipe: { stack:["Redis"], feature:"Add a cache-aside layer with TTLs, invalidation, and cache metrics.", acceptance:"Tests demonstrate cache hits, expiry, invalidation, and fallback when Redis is unavailable." } },
  { match: /kafka/, recipe: { stack:["Apache Kafka"], feature:"Build an event-driven ingestion pipeline with retry handling, idempotent consumers, and a dead-letter topic.", acceptance:"Integration tests prove events are not lost on retry and duplicate event delivery is safe." } },
  { match: /docker|container/, recipe: { stack:["Docker","Docker Compose"], feature:"Containerize the services and provide a reproducible local environment with health checks and non-root containers.", acceptance:"A clean machine can start the stack with one documented command; containers pass health checks." } },
  { match: /kubernetes|k8s/, recipe: { stack:["Kubernetes"], feature:"Deploy the application with Deployments, Services, resource limits, readiness/liveness probes, ConfigMaps, and Secrets.", acceptance:"Manifests pass schema validation and a rolling update/readiness test is documented." } },
  { match: /postgres|sql|mysql|sqlite|database/, recipe: { stack:["SQL database"], feature:"Design normalized tables, migrations, constraints, indexes, and transaction boundaries for the application data.", acceptance:"Migration tests, constraint tests, and representative query plans are included." } },
  { match: /aws|cloud|s3/, recipe: { stack:["AWS (local emulator where practical)"], feature:"Add a cloud-storage adapter with private object access, lifecycle rules, and least-privilege configuration.", acceptance:"Upload/download integration tests use a local emulator or sandbox account and no credentials are committed." } },
  { match: /\bgo\b/i, recipe: { stack:["Go"], feature:"Implement a concurrent HTTP service with context cancellation, graceful shutdown, and structured logs.", acceptance:"Race detector and load-test results are documented; shutdown drains active requests." } },
  { match: /python/, recipe: { stack:["Python"], feature:"Build a worker/API component with typed validation, bounded concurrency, retries, and structured error handling.", acceptance:"Unit tests cover invalid input, retries, timeout handling, and worker concurrency limits." } },
  { match: /react|frontend|javascript|typescript|next.js|node.js/, recipe: { stack:["TypeScript","React","Node.js"], feature:"Build an accessible responsive client with typed API contracts, optimistic states, error handling, and component tests.", acceptance:"Core flows work on mobile and desktop; type-check, lint, and component tests pass." } },
  { match: /machine learning|tensorflow|pytorch|nlp|ai|llm/, recipe: { stack:["Python","scikit-learn / PyTorch"], feature:"Create a measurable ML pipeline with a clean train/validation split, baseline model, reproducible evaluation, and inference API.", acceptance:"The evaluation metric, baseline, data split, error analysis, and inference contract are documented." } },
  { match: /devops|ci.?cd|continuous integration/, recipe: { stack:["GitHub Actions","Docker"], feature:"Build a CI pipeline with lint, type-check, tests, security/dependency checks, and gated deployment.", acceptance:"A deliberately failing test blocks release; build artifacts and deployment logs are reproducible." } },
  { match: /distributed|raft|systems|network|concurrency/, recipe: { stack:["Java or C++"], feature:"Implement a fault-aware service with clear consistency, timeout, retry, and recovery behaviour.", acceptance:"Failure-injection tests document behaviour during node loss, restart, and network partition." } }
];

function unique(values: string[]): string[] {
  return [...new Set(values.map((item) => item.trim()).filter(Boolean))];
}
function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,64);
}

export function buildPortfolioProject(input: {
  id: string; createdAt: string; role: string; company: string; url: string;
  jobSkills: string[]; resumeSkills: string[];
}): PortfolioProject {
  const jobSkills = unique(input.jobSkills).slice(0,16);
  const resumeSet = new Set(input.resumeSkills.map((skill) => skill.toLowerCase()));
  const skillGaps = jobSkills.filter((skill) => !resumeSet.has(skill.toLowerCase()));
  const focusSkills = (skillGaps.length ? skillGaps : jobSkills).slice(0,3);
  const selected = focusSkills.map((skill) => RECIPES.find((entry) => entry.match.test(skill.toLowerCase())));
  const recipes = selected.filter((value): value is NonNullable<typeof value> => Boolean(value)).map((entry) => entry.recipe);
  const stack = unique(["Git", "GitHub Actions", ...recipes.flatMap((recipe) => recipe.stack)]);
  const features = unique(recipes.map((recipe) => recipe.feature));
  if (!features.length) {
    features.push("Build a small end-to-end service in the role's domain with an API, persistent storage, observability, and an automated test suite.");
  }
  const acceptance = unique(recipes.map((recipe) => recipe.acceptance));
  if (!acceptance.length) acceptance.push("A reviewer can run the project locally, execute automated tests, and follow the documented architecture.");
  const milestones: ProjectMilestone[] = [
    {
      title:"Scope and architecture",
      outcome:"A small, reviewable system design before implementation.",
      tasks:["Write the problem statement and non-goals.","Draw a component/data-flow diagram.","Define API contracts, data model, and failure cases."],
      acceptanceCriteria:["README contains requirements and architecture.","Interfaces and acceptance tests are defined before feature work."]
    },
    {
      title:"Build the vertical slice",
      outcome:"A working end-to-end happy path.",
      tasks:["Create the project skeleton and development environment.","Implement the core API/UI and persistence path.","Add structured logs and configuration validation."],
      acceptanceCriteria:["A clean setup starts successfully.","At least one end-to-end path is automated."]
    },
    {
      title:"Production engineering",
      outcome:"Reliability and operational behaviour are demonstrated.",
      tasks:["Add error handling, retries/timeouts, and health checks.","Add the skill-specific features listed below.","Create a CI pipeline and a deployment/runbook."],
      acceptanceCriteria:acceptance
    },
    {
      title:"Quality and portfolio release",
      outcome:"A demonstrable, reproducible portfolio artifact.",
      tasks:["Add unit, integration, and failure-path tests.","Record a short demo and sample requests/responses.","Document trade-offs, limitations, and future work."],
      acceptanceCriteria:["CI is green on the default branch.","README includes run instructions, architecture, tests, and screenshots/demo."]
    }
  ];
  const testingPlan = unique([
    "Unit tests for core business rules and validation.",
    "API integration tests for success, invalid input, and expected failures.",
    "A test for the most important failure/recovery case.",
    "A reproducible load or performance measurement with methodology.",
    "CI blocks merges when lint, type-check, or tests fail."
  ]);
  const deliverables = [
    "Public GitHub repository with a clear, truthful README.",
    "Architecture diagram and API/schema documentation.",
    "Automated tests and CI workflow with green checks.",
    "Short demo video or screenshots and sample data.",
    "Runbook covering configuration, startup, health checks, and known limitations."
  ];
  const title = `${input.role} portfolio project: ${focusSkills.join(" + ") || "production-ready engineering"}`;
  const objective = `Demonstrate practical engineering evidence relevant to the ${input.role} role at ${input.company}. Build and test the capabilities listed here before adding them to a resume.`;
  const markdown = [
    `# ${title}`, "",
    `**Target:** ${input.role} at ${input.company}`,
    `**Job posting:** ${input.url}`, "",
    "## Objective", objective, "",
    "## Skill focus", focusSkills.length ? focusSkills.map((skill) => `- ${skill}`).join("\n") : "- Review the role's requirements and select a narrower focus.", "",
    "## Suggested stack", stack.join(" · "), "",
    "## Core feature requirements", features.map((feature) => `- ${feature}`).join("\n"), "",
    "## Milestones",
    ...milestones.flatMap((milestone,index) => [
      `### ${index+1}. ${milestone.title}`,
      milestone.outcome,
      ...milestone.tasks.map((task) => `- [ ] ${task}`),
      "**Acceptance criteria**",
      ...milestone.acceptanceCriteria.map((item) => `- ${item}`),
      ""
    ]),
    "## Testing plan", testingPlan.map((item) => `- [ ] ${item}`).join("\n"), "",
    "## Portfolio deliverables", deliverables.map((item) => `- [ ] ${item}`).join("\n"), "",
    "## Resume integrity",
    skillGaps.length
      ? `The following skills were not found in the uploaded resume and are project-learning targets, not current qualifications: ${skillGaps.join(", ")}.`
      : "No missing skills were inferred from the job tags; this project is for deeper evidence of the listed skills.",
    "Only add a skill or project to a resume after completing it and being able to explain your own contribution.", ""
  ].join("\n");
  return {
    id: input.id, createdAt: input.createdAt, title, targetRole:input.role,
    targetCompany:input.company, sourceJobUrl:input.url, objective,
    focusSkills, skillGaps, stack, features, milestones, testingPlan,
    deliverables,
    resumeBulletGuidance:"After completion only: write a measurable bullet describing what you personally implemented, the technical decision, and a verified result. Do not use this plan itself as completed experience.",
    markdown
  };
}
