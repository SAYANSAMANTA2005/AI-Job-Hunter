import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "careerpilot_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
function constantTimeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function verifyPassword(candidate: string): boolean {
  const expected = process.env.APP_ACCESS_PASSWORD;
  if (!expected || !candidate) return false;
  return constantTimeEqual(candidate, expected);
}
export function createSessionToken(): string {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret) throw new Error("APP_SESSION_SECRET is not configured");
  const payload = Buffer.from(JSON.stringify({
    sub: "owner",
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  })).toString("base64url");
  return `${payload}.${signature(payload, secret)}`;
}
export function hasValidSession(request: NextRequest | Request): boolean {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret) return false;
  const cookieHeader = request.headers.get("cookie") ?? "";
  const raw = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (!raw) return false;
  const [payload, supplied, extra] = raw.split(".");
  if (!payload || !supplied || extra) return false;
  if (!constantTimeEqual(signature(payload, secret), supplied)) return false;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string; exp?: number };
    return session.sub === "owner" && typeof session.exp === "number" && session.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
export const SESSION_MAX_AGE = SESSION_SECONDS;
