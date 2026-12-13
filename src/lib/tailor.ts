export type TailoringJob = {
  role: string;
  company: string;
  location: string;
  type: string;
  url: string;
  description: string;
  requiredSkills: string[];
};
export type ResumeSource = {
  fileName: string;
  extractedText: string;
  skills: string[];
};

function cleanLine(value: string): string {
  return value.replace(/[\\t ]+/g, " ").replace(/^[-•*▪]+\\s*/, "").trim();
}
function keywordPresent(text: string, keyword: string): boolean {
  const needle = keyword.trim().toLowerCase();
  return needle.length > 1 && text.toLowerCase().includes(needle);
}
function markdownEscape(value: string): string {
  return value.replace(/[<>]/g, "");
}
function safeFilename(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "tailored-resume";
}

export function buildTailoredDraft(job: TailoringJob, resume: ResumeSource) {
  const source = resume.extractedText.replace(/\\u0000/g, "").slice(0, 40000);
  const allSourceLines = source.split(/\\r?\\n/).map((line) => line.replace(/[\\t ]+/g, " ").trim()).filter(Boolean);
  const sourceLines = allSourceLines.map(cleanLine).filter((line) => line.length >= 18);
  const sourceSkills = [...new Set(resume.skills.map((skill) => skill.trim()).filter(Boolean))];
  const jobText = `${job.role} ${job.description} ${job.requiredSkills.join(" ")}`.toLowerCase();
  const required = [...new Set(job.requiredSkills.map((skill) => skill.trim()).filter(Boolean))];
  const matchedSkills = sourceSkills.filter((skill) => keywordPresent(jobText, skill));
  const missingSkills = required.filter((skill) => !sourceSkills.some((known) => known.toLowerCase() === skill.toLowerCase()));
  const relevantLines = sourceLines
    .map((line, index) => ({
      line, index,
      hits: sourceSkills.filter((skill) => keywordPresent(line, skill) && keywordPresent(jobText, skill)).length
    }))
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.index - b.index)
    .slice(0, 16)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.line);

  const relevantSourceSkills = matchedSkills.length ? matchedSkills : sourceSkills.slice(0, 12);
  const summary = [
    `Resume draft aligned to the ${job.role} opportunity at ${job.company}.`,
    relevantSourceSkills.length
      ? `Documented technical skills relevant to this role: ${relevantSourceSkills.join(", ")}.`
      : "The uploaded resume did not contain recognizable skills that could be matched to this posting.",
    "The complete extracted source resume is preserved at the end of this draft; verify formatting and dates before applying."
  ].join(" ");

  const evidence = relevantLines.length
    ? relevantLines.map((line) => `- ${markdownEscape(line)}`).join("\\n")
    : "- No sufficiently relevant bullet lines were extracted. Review the original resume and select relevant evidence manually.";

  // Preserve every non-empty extracted line, including short names, headings and contact details.
  const preservedSource = allSourceLines.map(markdownEscape).join("\\n");

  const markdown = [
    `# Resume draft — ${job.role} | ${job.company}`,
    "",
    "> Draft generated only from facts extracted from your master resume. Review every line, date, link and contact detail before using it.",
    "",
    "## Target role",
    `- **Role:** ${job.role}`,
    `- **Company:** ${job.company}`,
    `- **Location / work mode:** ${job.location || "Not specified"}`,
    `- **Employment type:** ${job.type || "Not specified"}`,
    `- **Original posting:** ${job.url}`,
    "",
    "## Professional summary draft",
    summary,
    "",
    "## Relevant documented skills",
    relevantSourceSkills.length ? relevantSourceSkills.join(" · ") : "No matched skills found in the extracted resume.",
    "",
    "## Selected evidence from your source resume",
    evidence,
    "",
    "## Skills requested by the job but not found in your resume",
    missingSkills.length
      ? missingSkills.map((skill) => `- ${skill} — do not add as a claimed skill unless you genuinely have this experience.`).join("\\n")
      : "- No missing requested skill tags were detected (based only on the listing's extracted tags).",
    "",
    "## Final review checklist",
    "- Restore or verify your original name, email, phone, education dates, links and section formatting.",
    "- Keep academic branch omitted unless the employer explicitly requests it. Never claim a Computer Science degree.",
    "- Add a missing skill only after confirming you can substantiate it in an interview.",
    "- Check that each selected evidence line still reflects your actual work and contribution.",
    "",
    "## Full original resume content (preserved)",
    "> The original extracted text is included below so that contact information, education, dates, links and experience are not silently dropped from this draft.",
    preservedSource || "No source text was available."
  ].join("\\n");

  const requiredMatched = required.filter((skill) => sourceSkills.some((known) => known.toLowerCase() === skill.toLowerCase()));
  return {
    markdown,
    fileName: `${safeFilename(job.role)}-${safeFilename(job.company)}-resume-draft.md`,
    analysis: {
      matchedSkills: requiredMatched,
      missingSkills,
      sourceSkills: relevantSourceSkills,
      evidenceLines: relevantLines.length,
      estimatedCoverage: required.length ? Math.round(requiredMatched.length / required.length * 100) : null,
      caveat: "Skill coverage compares extracted resume text with available job tags. It is a screening aid, not an assessment of your actual ability."
    }
  };
}
