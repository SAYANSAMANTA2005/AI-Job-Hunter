import { describe, expect, it } from "vitest";
import { buildTailoredDraft } from "./tailor";

describe("evidence-based resume tailoring", () => {
  const resume = {
    fileName: "master.pdf",
    skills: ["C++", "Python", "React", "PostgreSQL"],
    extractedText: [
      "Sayan Samanta",
      "sayan.samanta@example.com",
      "Projects",
      "Built a local file search engine in C++ using SQLite and inverted indexing.",
      "Built Python backend services with PostgreSQL database integration.",
      "Developed a React dashboard with REST API integration.",
      "Worked on a distributed key-value store in Java."
    ].join("\\n")
  };
  const job = {
    role: "Backend Engineer Intern",
    company: "Example Systems",
    location: "Remote",
    type: "Internship",
    url: "https://example.com/jobs/123",
    description: "Build Python APIs with PostgreSQL and Docker.",
    requiredSkills: ["Python", "PostgreSQL", "Docker"]
  };

  it("keeps only documented skill claims and reports gaps", () => {
    const result = buildTailoredDraft(job, resume);
    expect(result.analysis.matchedSkills).toEqual(["Python", "PostgreSQL"]);
    expect(result.analysis.missingSkills).toEqual(["Docker"]);
    expect(result.markdown).toContain("do not add as a claimed skill");
  });

  it("selects evidence lines without inventing project facts", () => {
    const result = buildTailoredDraft(job, resume);
    expect(result.markdown).toContain("Built Python backend services with PostgreSQL database integration.");
    expect(result.markdown).not.toContain("Expert in Docker");
    expect(result.markdown).toContain("Sayan Samanta");
    expect(result.markdown).toContain("sayan.samanta@example.com");
    expect(result.analysis.evidenceLines).toBeGreaterThan(0);
  });
});
