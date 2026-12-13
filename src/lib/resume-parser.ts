import mammoth from "mammoth";

const SKILLS = [
  "C++", "Python", "Java", "JavaScript", "TypeScript", "React", "Next.js",
  "Node.js", "Express", "SQL", "PostgreSQL", "MySQL", "SQLite", "Docker",
  "Linux", "Git", "REST API", "Redis", "Kafka", "Go", "Kubernetes", "AWS",
  "CI/CD", "Machine Learning", "TensorFlow", "PyTorch", "NLP",
  "Distributed Systems", "System Design", "Data Structures", "HTML", "CSS"
];

export async function extractResume(buffer: Buffer, extension: "pdf" | "docx") {
  let text = "";
  let pageCount: number | null = null;
  if (extension === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    text = result.value;
  } else {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      isEvalSupported: false,
      maxImageSize: 16_777_216
    });
    const document = await task.promise;
    try {
      pageCount = document.numPages;
      if (document.numPages > 20) throw new Error("Please upload a resume with no more than 20 pages.");
      const pageTexts: string[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const rows = new Map<number, Array<{ x: number; text: string }>>();
        for (const raw of content.items) {
          if (!("str" in raw) || typeof raw.str !== "string" || !raw.str.trim()) continue;
          const item = raw as { str: string; transform?: number[]; width?: number };
          const x = item.transform?.[4] ?? 0;
          const y = item.transform?.[5] ?? 0;
          // Text fragments on the same PDF baseline are joined; rows are emitted top-to-bottom.
          const rowKey = Math.round(y / 2) * 2;
          const row = rows.get(rowKey) ?? [];
          row.push({ x, text: item.str.trim() });
          rows.set(rowKey, row);
        }
        const orderedRows = [...rows.entries()]
          .sort((a, b) => b[0] - a[0])
          .map(([, row]) => row.sort((a, b) => a.x - b.x).map((item) => item.text).join(" "));
        pageTexts.push(orderedRows.join("\n"));
      }
      text = pageTexts.join("\n\n");
    } finally {
      await document.destroy();
    }
  }
  text = text.replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 80) throw new Error("We could not extract enough text. The file may be scanned or image-only; please upload a text-based PDF or DOCX.");
  if (text.length > 40000) text = text.slice(0, 40000);
  const normalized = text.toLowerCase();
  const skills = SKILLS.filter((skill) => normalized.includes(skill.toLowerCase()));
  return { text, pageCount, skills };
}
