import { createHmac, timingSafeEqual } from "node:crypto";
import { getAdminPassword, getSessionSecret, getSiteUrl } from "./env";

export const SESSION_COOKIE = "cv_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

function sign(value: string): string {
  return createHmac("sha256", getSessionSecret()).update(value).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function passwordsMatch(candidate: string): boolean {
  const expected = getAdminPassword();
  const candidateHash = createHmac("sha256", getSessionSecret())
    .update(candidate)
    .digest("hex");
  const expectedHash = createHmac("sha256", getSessionSecret())
    .update(expected)
    .digest("hex");
  return safeEqual(candidateHash, expectedHash);
}

export function createSessionCookie(): string {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = String(expires);
  return `${payload}.${sign(payload)}`;
}

export function isValidSession(cookieValue: string | undefined): boolean {
  if (!cookieValue) {
    return false;
  }

  const [payload, signature] = cookieValue.split(".");
  if (!payload || !signature) {
    return false;
  }

  if (!safeEqual(signature, sign(payload))) {
    return false;
  }

  const expires = Number(payload);
  return Number.isFinite(expires) && expires > Date.now();
}

export function sessionCookieHeader(value: string, maxAgeSeconds: number): string {
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (getSiteUrl().startsWith("https://")) {
    parts.push("Secure");
  }

  return parts.join("; ");
}

export function clearSessionCookieHeader(): string {
  return sessionCookieHeader("", 0);
}

export function readCookie(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      return rest.join("=");
    }
  }

  return undefined;
}

export function isAdminRequest(request: Request): boolean {
  return isValidSession(readCookie(request.headers.get("cookie"), SESSION_COOKIE));
}
