import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { readPrivateJson } from "@/lib/private-store";
import { buildTailoredDraft } from "@/lib/tailor";

export const runtime = "nodejs";
export const maxDuration = 30;

type StoredResume = { fileName: string; extractedText: string; skills: string[] };
type JobInput = {
  role?: unknown; company?: unknown; location?: unknown; type?: unknown;
  url?: unknown; description?: unknown; skills?: unknown;
};

function inlineRuns(value: string): TextRun[] {
  const runs: TextRun[] = [];
  const pattern = /\\*\\*(.+?)\\*\\*/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) runs.push(new TextRun({ text: value.slice(cursor, match.index) }));
    runs.push(new TextRun({ text: match[1], bold: true }));
    cursor = match.index + match[0].length;
  }
  if (cursor < value.length) runs.push(new TextRun({ text: value.slice(cursor) }));
  return runs.length ? runs : [new TextRun({ text: value })];
}

function paragraphsFromMarkdown(markdown: string): Paragraph[] {
  return markdown.split("\n").map((line) => {
    if (!line.trim()) return new Paragraph({ text: "", spacing: { after: 70 } });
    if (line.startsWith("# ")) {
      return new Paragraph({
        text: line.slice(2),
        heading: HeadingLevel.TITLE,
        spacing: { before: 100, after: 180 }
      });
    }
    if (line.startsWith("## ")) {
      return new Paragraph({
        text: line.slice(3),
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 220, after: 80 },
        keepNext: true
      });
    }
    if (line.startsWith("### ")) {
      return new Paragraph({
        text: line.slice(4),
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 60 },
        keepNext: true
      });
    }
    if (line.startsWith("> ")) {
      return new Paragraph({
        children: [new TextRun({ text: line.slice(2), italics: true, color: "666666", size: 18 })],
        spacing: { after: 120 }
      });
    }
    if (line.startsWith("- ")) {
      return new Paragraph({
        children: inlineRuns(line.slice(2)),
        bullet: { level: 0 },
        indent: { left: 360, hanging: 240 },
        spacing: { after: 50 }
      });
    }
    if (line.startsWith("**") && line.endsWith("**")) {
      return new Paragraph({
        children: [new TextRun({ text: line.slice(2, -2), bold: true })],
        spacing: { after: 60 }
      });
    }
    return new Paragraph({
      children: inlineRuns(line),
      spacing: { after: 65 },
      widowControl: true
    });
  });
}

export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json() as { job?: JobInput };
    const job = body.job ?? {};
    const role = typeof job.role === "string" ? job.role.trim().slice(0,180) : "";
    const company = typeof job.company === "string" ? job.company.trim().slice(0,180) : "";
    const description = typeof job.description === "string" ? job.description.slice(0,12000) : "";
    const url = typeof job.url === "string" ? job.url.trim() : "";
    let validUrl = false;
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch { validUrl = false; }
    if (!role || !company || !validUrl) {
      return NextResponse.json({ error: "The selected job record is incomplete." }, { status: 400 });
    }
    const resume = await readPrivateJson<StoredResume | null>("workspace/default-resume.json", null);
    if (!resume?.extractedText) {
      return NextResponse.json({ error: "Upload your master resume before exporting." }, { status: 409 });
    }
    const requiredSkills = Array.isArray(job.skills)
      ? job.skills.filter((item): item is string => typeof item === "string").slice(0,20)
      : [];
    const result = buildTailoredDraft({
      role, company,
      location: typeof job.location === "string" ? job.location : "",
      type: typeof job.type === "string" ? job.type : "",
      url, description, requiredSkills
    }, resume);
    const document = new Document({
      creator: "CareerPilot AI",
      title: `Resume draft — ${role} — ${company}`,
      description: "Evidence-based resume draft. Review all details before use.",
      sections: [{
        properties: {
          page: { margin: { top: 720, right: 880, bottom: 720, left: 880 } }
        },
        children: paragraphsFromMarkdown(result.markdown)
      }]
    });
    const buffer = await Packer.toBuffer(document);
    const fileName = result.fileName.replace(/\.md$/i, ".docx");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${fileName.replace(/["\\r\\n]/g, "_")}"`,
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not export the resume document."
    }, { status: 503 });
  }
}
