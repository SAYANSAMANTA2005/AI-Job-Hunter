import { describe, expect, it } from "vitest";
import { filterJobs, normalizeJobicy, normalizeRemoteOk, scoreJob } from "./jobs";

describe("job providers", () => {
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
    const jobs = normalizeRemoteOk([{ id: 1, company: "A", position: "Python Intern", url: "https://remoteok.com/jobs/1", location: "India", tags: ["python","internship"] }]);
    expect(filterJobs(jobs, { type: "Internship" })).toHaveLength(1);
  });
});
