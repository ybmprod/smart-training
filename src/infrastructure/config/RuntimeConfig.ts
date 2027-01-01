export function getCurrentTermsVersion(): string {
  return process.env.CURRENT_TERMS_VERSION?.trim() || "2026-12-31.1";
}

export function isLocalPilotMode(): boolean {
  return process.env.LOCAL_PILOT_MODE === "true" && process.env.NODE_ENV !== "production";
}

export function getAppUrl(): string {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

// Session cookies are always httpOnly and SameSite=Lax. Mark them Secure whenever
// the public app URL is HTTPS (or explicitly requested), while still allowing a
// plain-HTTP local production preview such as `npm run start` on localhost.
export function shouldUseSecureCookies(): boolean {
  const explicit = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) return appUrl.startsWith("https://");
  return process.env.NODE_ENV === "production";
}

export function getSeedDefaultPassword(): string | null {
  const configured = process.env.SEED_DEFAULT_PASSWORD?.trim();
  return configured && configured.length >= 10 ? configured : null;
}
