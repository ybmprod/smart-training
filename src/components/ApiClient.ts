export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function postJson<T = unknown>(url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiRequestError("Network unavailable. Check your connection and try again.", 0, "NETWORK_ERROR");
  }
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    details?: unknown;
  };
  if (!response.ok) {
    throw new ApiRequestError(
      data.error || "The request could not be completed. Please try again.",
      response.status,
      data.code,
      data.details
    );
  }
  return data as T;
}

export function fieldErrorsFrom(error: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (error instanceof ApiRequestError && Array.isArray(error.details)) {
    for (const detail of error.details) {
      if (
        detail &&
        typeof detail === "object" &&
        "field" in detail &&
        "message" in detail &&
        typeof (detail as { field: unknown }).field === "string" &&
        typeof (detail as { message: unknown }).message === "string"
      ) {
        const field = (detail as { field: string }).field.split(".")[0];
        if (!map[field]) map[field] = (detail as { message: string }).message;
      }
    }
  }
  return map;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError || error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
