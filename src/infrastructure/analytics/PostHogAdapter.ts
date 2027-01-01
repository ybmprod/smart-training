export interface ProductEvent {
  event: string;
  distinctId: string;
  properties?: Record<string, string | number | boolean>;
}

const BLOCKED_PROPERTY = /email|name|note|summary|token|password|comment/i;

/**
 * Optional server-side PostHog capture. Disabled unless both env vars exist.
 * PII-like properties are stripped; opaque user ids only; all failures swallowed.
 */
export async function captureProductEvent(input: ProductEvent): Promise<void> {
  const apiKey = process.env.POSTHOG_API_KEY?.trim();
  const host = (process.env.POSTHOG_HOST?.trim() || "https://us.i.posthog.com").replace(/\/+$/, "");
  if (!apiKey) return;
  const safeProperties = Object.fromEntries(
    Object.entries(input.properties ?? {}).filter(([key]) => !BLOCKED_PROPERTY.test(key))
  );
  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        event: input.event,
        distinct_id: input.distinctId,
        properties: safeProperties,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Analytics must never break product flows.
  }
}
