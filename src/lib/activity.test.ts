import { describe, expect, it } from "vitest";
import { sanitizeClientActivity } from "./activity-validation";

describe("sanitizeClientActivity", () => {
  it("accepts supported behaviour events and bounds match scores", () => {
    const event = sanitizeClientActivity({
      kind: "job_opened", title: "Opened role", description: "Visited original listing",
      role: "Software Engineer", company: "Example", match: 140,
      jobUrl: "https://jobs.example.com/role"
    });
    expect(event?.kind).toBe("job_opened");
    expect(event?.match).toBe(100);
    expect(event?.jobUrl).toBe("https://jobs.example.com/role");
  });

  it("rejects client attempts to forge system submission confirmations", () => {
    expect(sanitizeClientActivity({
      kind: "application_submission_confirmed",
      title: "I applied"
    })).toBeNull();
  });

  it("rejects unsafe job URLs", () => {
    expect(sanitizeClientActivity({
      kind: "job_opened", title: "Opened role", jobUrl: "javascript:alert(1)"
    })).toBeNull();
  });
});
