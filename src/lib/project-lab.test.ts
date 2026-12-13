import { describe, expect, it } from "vitest";
import { buildPortfolioProject } from "./project-lab";

describe("skill-gap portfolio projects", () => {
  it("creates a Docker project plan without marking Docker as a current skill", () => {
    const result = buildPortfolioProject({
      id:"p1", createdAt:"2026-12-13T00:00:00Z",
      role:"Backend Engineer Intern", company:"Example", url:"https://example.com/jobs/1",
      jobSkills:["Python","PostgreSQL","Docker"], resumeSkills:["Python","PostgreSQL"]
    });
    expect(result.skillGaps).toEqual(["Docker"]);
    expect(result.markdown).toContain("not found in the uploaded resume");
    expect(result.markdown).toContain("Containerize the services");
  });

  it("includes verifiable milestones, acceptance criteria and tests", () => {
    const result = buildPortfolioProject({
      id:"p2", createdAt:"2026-12-13T00:00:00Z",
      role:"Platform Engineer", company:"Example", url:"https://example.com/jobs/2",
      jobSkills:["Kafka","Redis"], resumeSkills:[]
    });
    expect(result.milestones).toHaveLength(4);
    expect(result.testingPlan.length).toBeGreaterThan(2);
    expect(result.markdown).toContain("dead-letter");
  });
});
