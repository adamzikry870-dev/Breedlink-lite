/**
 * Validates a user-supplied post-login destination. Accepts only in-app
 * paths: must start with "/" but not "//" (a protocol-relative URL such as
 * //evil.com would otherwise redirect off-site).
 */
export function safeNextPath(next: string, fallback = "/dashboard"): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
