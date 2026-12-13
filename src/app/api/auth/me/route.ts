import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: hasValidSession(request) });
}
