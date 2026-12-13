import { describe, expect, it } from "vitest";
import { filterJobs, normalizeArbeitnow, normalizeAshby, normalizeGreenhouse, normalizeJobicy, normalizeRemoteOk, scoreJob } from "./jobs";

describe("job providers", () => {
  it("filters unrelated and senior jobs from a fresher-oriented software feed", () => {
    const jobs = [
      { id:"1", company:"A", role:"Software Engineer Intern", location:"Remote", mode:"Remote" as const, type:"Internship" as const, match:90, source:"Jobicy" as const, url:"https://example.com/1", skills:["Python"], posted:"2026-12-10" },
      { id:"2", company:"B", role:"Senior Staff Software Engineer", location:"Remote", mode:"Remote" as const, type:"Full-time" as const, match:99, source:"Jobicy" as const, url:"https://example.com/2", skills:["Python"], posted:"2026-12-10" },
      { id:"3", company:"C", role:"Product Marketing Manager", location:"Remote", mode:"Remote" as const, type:"Full-time" as const, match:95, source:"Jobicy" as const, url:"https://example.com/3", skills:["Python"], posted:"2026-12-10" },
      { id:"4", company:"D", role:"SDE Intern", location:"India", mode:"Hybrid" as const, type:"Internship" as const, match:80, source:"Greenhouse" as const, url:"https://example.com/4", skills:["C++"], posted:"2026-12-10" },
      { id:"5", company:"E", role:"Software Engineer", location:"Remote", mode:"Remote" as const, type:"Full-time" as const, match:95, source:"Greenhouse" as const, url:"https://example.com/5", skills:["Python"], posted:"2026-12-10", description:"Requires 3+ years of professional experience." }
    ];
    expect(filterJobs(jobs).map((job) => job.id)).toEqual(["1","4"]);
  });

  it("normalizes Jobicy records and attributes the source", () => {
    const jobs = normalizeJobicy({ jobs: [{
      id: 12, companyName: "Example", jobTitle: "Junior React Developer",
      jobGeo: "Worldwide", jobType: ["Full-Time"], url: "https://jobicy.com/jobs/12",
      pubDate: "2026-12-01T00:00:00Z", jobExcerpt: "Build React and TypeScript apps"
    }] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].source).toBe("Jobicy");
    expect(jobs[0].skills).toContain("React");
  });

  it("ignores the Remote OK feed metadata object", () => {
    const jobs = normalizeRemoteOk([{ legal: "Remote OK terms" }, {
      id: 99, company: "Demo", position: "Software Engineer Intern",
      location: "Worldwide", url: "https://remoteok.com/remote-jobs/99",
      tags: ["python"], date: "2026-12-01T00:00:00Z", description: "Python APIs"
    }]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].source).toBe("Remote OK");
  });

  it("rejects unsafe non-http job links", () => {
    expect(normalizeJobicy({ jobs: [{ id: 1, companyName: "bad", jobTitle: "Engineer", url: "javascript:alert(1)" }] })).toHaveLength(0);
  });

  it("supports filters and produces bounded match scores", () => {
    const score = scoreJob({ role: "Backend Engineer Intern", location: "India", skills: ["Python", "PostgreSQL"], description: "", type: "Internship" });
    expect(score).toBeGreaterThan(50);
    expect(score).toBeLessThanOrEqual(100);
    const jobs = normalizeRemoteOk([{ id: 1, company: "A", position: "Python Software Engineer Intern", url: "https://remoteok.com/jobs/1", location: "India", tags: ["python","internship"] }]);
    expect(filterJobs(jobs, { type: "Internship" })).toHaveLength(1);
  });

  it("normalizes Arbeitnow jobs and keeps onsite/hybrid information conservative", () => {
    const jobs = normalizeArbeitnow({ data: [{
      slug: "sample-remote-role", company_name: "Sample Co", title: "Junior Backend Developer",
      location: "Berlin, Germany", remote: true, job_types: ["Full-time"],
      tags: ["Python", "PostgreSQL"], url: "https://www.arbeitnow.com/view/sample-remote-role",
      created_at: "2026-12-01T00:00:00Z", description: "Build Python services."
    }] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].source).toBe("Arbeitnow");
    expect(jobs[0].mode).toBe("Remote");
  });

  it("does not infer a hybrid or onsite mode when the source is ambiguous", () => {
    const jobs = normalizeArbeitnow({ data: [{
      slug: "unknown", company_name: "Sample", title: "Developer",
      location: "Munich, Germany", remote: false, job_types: [],
      url: "https://www.arbeitnow.com/view/unknown", description: "Software team."
    }] });
    expect(jobs[0].mode).toBe("Unspecified");
  });


  it("normalizes Unix-second publication dates to ISO timestamps", () => {
    const jobs = normalizeArbeitnow({ data: [{
      slug: "epoch-date", company_name: "Date Test", title: "Python Developer",
      location: "Berlin", remote: false, job_types: [], url: "https://www.arbeitnow.com/jobs/epoch-date",
      created_at: 1796923854, description: "Python service."
    }] });
    expect(jobs).toHaveLength(1);
    expect(Number.isNaN(Date.parse(jobs[0].posted))).toBe(false);
  });


  it("normalizes public Greenhouse postings and keeps the employer URL", () => {
    const jobs = normalizeGreenhouse({ jobs: [{
      id: 1001,
      title: "Backend Software Engineer Intern",
      location: { name: "Bengaluru, India" },
      absolute_url: "https://job-boards.greenhouse.io/point72/jobs/1001",
      updated_at: "2026-12-10T00:00:00Z",
      content: "<p>Build Python APIs and PostgreSQL services as an intern.</p>",
      departments: [{ name: "Technology" }]
    }] }, "Point72");
    expect(jobs).toHaveLength(1);
    expect(jobs[0].company).toBe("Point72");
    expect(jobs[0].source).toBe("Greenhouse");
    expect(jobs[0].type).toBe("Internship");
    expect(jobs[0].url).toContain("job-boards.greenhouse.io");
    expect(jobs[0].skills).toContain("Python");
  });

  it("normalizes public Ashby postings, compensation, and location type", () => {
    const jobs = normalizeAshby({ jobs: [{
      title: "Software Engineer, New Grad 2027",
      location: "San Francisco; New York",
      secondaryLocations: [{ location: "Remote - USA" }],
      isRemote: false,
      locationType: "On-site",
      employmentType: "Full-time",
      isListed: true,
      department: "Engineering",
      publishedAt: "2026-12-01T00:00:00Z",
      jobUrl: "https://jobs.ashbyhq.com/cursor/example",
      descriptionPlain: "Build React, TypeScript and C++ products.",
      compensation: { compensationTierSummary: "$120k–$170k" }
    }, {
      title: "Unlisted Draft",
      jobUrl: "https://jobs.ashbyhq.com/cursor/draft",
      isListed: false
    }] }, "Cursor");
    expect(jobs).toHaveLength(1);
    expect(jobs[0].source).toBe("Ashby");
    expect(jobs[0].company).toBe("Cursor");
    expect(jobs[0].mode).toBe("On-site");
    expect(jobs[0].skills).toContain("React");
    expect(jobs[0].salary).toContain("$120k");
  });


  it("scores against verified baseline skills before a resume has been uploaded", () => {
    const known = scoreJob({
      role: "Backend Engineer Intern", location: "India",
      skills: ["Python"], description: "Build Python services.", type: "Internship"
    });
    const learningTarget = scoreJob({
      role: "Backend Engineer Intern", location: "India",
      skills: ["Kafka"], description: "Build Kafka streaming clusters.", type: "Internship"
    });
    expect(known).toBeGreaterThan(learningTarget);
  });

});
