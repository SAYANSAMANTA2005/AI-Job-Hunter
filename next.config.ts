import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  // PDF.js loads its worker through a runtime dynamic import. Keeping the
  // package external avoids Turbopack rewriting that import into a missing
  // .next/server chunk.
  serverExternalPackages: ["pdfjs-dist"],

  // The runtime import is invisible to Next's static file tracer, so ship the
  // exact worker file alongside the /api/resume function.
  outputFileTracingIncludes: {
    "/api/resume": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"
    ]
  }
};

export default nextConfig;
