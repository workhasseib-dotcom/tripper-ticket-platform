/**
 * Session cookie: `__Host-` prefix (Secure, Path=/, no Domain, so subdomains cannot overwrite it), HttpOnly (no script
 * access), SameSite=Strict. The value is the opaque session token; nothing else is ever put in a cookie.
 */
export const SESSION_COOKIE = '__Host-tt_session';

export function serializeSessionCookie(token: string, expiresAt: Date, now: Date = new Date()): string {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
  return `${SESSION_COOKIE}=${token}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Strict`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict`;
}

/** Returns the session token from a Cookie header; a repeated cookie name is ambiguous and yields nothing. */
export function readSessionCookie(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const values: string[] = [];
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === SESSION_COOKIE) values.push(part.slice(eq + 1).trim());
  }
  return values.length === 1 ? values[0] : undefined;
}
