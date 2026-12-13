import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
import { extractResume } from "@/lib/resume-parser";
import { readPrivateJson, writePrivateJson } from "@/lib/private-store";
import { recordActivity } from "@/lib/activity";

export const runtime = "nodejs";
export const maxDuration = 30;
const PROFILE_PATH = "workspace/default-resume.json";
type ResumeProfile = {
  pathname: string; fileName: string; size: number; mimeType: string;
  uploadedAt: string; pageCount: number | null; skills: string[]; extractedText: string;
};

export async function GET(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const profile = await readPrivateJson<ResumeProfile | null>(PROFILE_PATH, null);
    if (!profile) return NextResponse.json({ resume: null });
    return NextResponse.json({
      resume: {
        fileName: profile.fileName,
        size: profile.size,
        mimeType: profile.mimeType,
        uploadedAt: profile.uploadedAt,
        pageCount: profile.pageCount,
        skills: profile.skills,
        extractedCharacters: profile.extractedText.length
      }
    });
  } catch {
    return NextResponse.json({ error: "Private resume storage is unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Select a PDF or DOCX file." }, { status: 400 });
    if (file.size < 80 || file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "The resume must be between 80 bytes and 4 MB." }, { status: 400 });
    const extension = file.name.toLowerCase().endsWith(".pdf") ? "pdf" : file.name.toLowerCase().endsWith(".docx") ? "docx" : null;
    if (!extension) return NextResponse.json({ error: "Only PDF and DOCX files are supported." }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const validMagic = extension === "pdf"
      ? buffer.subarray(0, 5).toString("ascii") === "%PDF-"
      : buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    if (!validMagic) return NextResponse.json({ error: "File contents do not match the selected file type." }, { status: 400 });

    const parsed = await extractResume(buffer, extension);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-90);
    const pathname = `resumes/${randomUUID()}-${safeName}`;
    const mimeType = extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    await put(pathname, buffer, { access: "private", addRandomSuffix: false, contentType: mimeType });
    const previous = await readPrivateJson<ResumeProfile | null>(PROFILE_PATH, null);
    const profile: ResumeProfile = {
      pathname, fileName: file.name, size: file.size, mimeType, uploadedAt: new Date().toISOString(),
      pageCount: parsed.pageCount, skills: parsed.skills, extractedText: parsed.text
    };
    await writePrivateJson(PROFILE_PATH, profile);
    if (previous?.pathname && previous.pathname !== pathname) {
      try { await del(previous.pathname); } catch { /* old copy is harmless; metadata points to the new resume */ }
    }
    await recordActivity({ kind: "resume_uploaded", title: "Master resume uploaded", description: `${profile.fileName} was parsed and saved as the active master resume.`, resumeFileName: profile.fileName, metadata: { size: profile.size, extractedCharacters: profile.extractedText.length, skillCount: profile.skills.length } }).catch(() => undefined);
    return NextResponse.json({
      success: true,
      resume: { fileName: profile.fileName, size: profile.size, mimeType, uploadedAt: profile.uploadedAt, pageCount: profile.pageCount, skills: profile.skills, extractedCharacters: profile.extractedText.length }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resume upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!hasValidSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const profile = await readPrivateJson<ResumeProfile | null>(PROFILE_PATH, null);
    if (profile?.pathname) await del(profile.pathname);
    await writePrivateJson(PROFILE_PATH, null);
    await recordActivity({ kind: "resume_removed", title: "Master resume removed", description: "The active master resume was removed from private storage." }).catch(() => undefined);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to remove the stored resume." }, { status: 503 });
  }
}
