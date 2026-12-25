/** Shared helpers for outbound provider calls: timeouts and secret-safe error text. */

export const PROVIDER_TIMEOUT_MS = 20_000;

/** Nemotron 3.5 Super VL spends part of its budget on reasoning tokens, so vision calls get a longer window. */
export const NEBIUS_TIMEOUT_MS = 45_000;

/** Redact any configured secret values (and bearer-like tokens) from text before it is returned to clients. */
export function redactSecrets(text: string, secrets: Array<string | undefined>): string {
  let out = text;
  for (const s of secrets) {
    const v = s?.trim();
    if (v && v.length >= 6) out = out.split(v).join("[REDACTED]");
  }
  return out
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [REDACTED]")
    .replace(/(api[_-]?key["'=:\s]+)[A-Za-z0-9._\-]{6,}/gi, "$1[REDACTED]");
}

/** Short, secret-free description of a thrown error (timeouts included). */
export function describeError(err: unknown, secrets: Array<string | undefined> = [], timeoutMs: number = PROVIDER_TIMEOUT_MS): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") return "timeout after " + timeoutMs / 1000 + "s";
    return redactSecrets(err.message, secrets).slice(0, 120) || "network error";
  }
  return "network error";
}

export function timeoutSignal(timeoutMs: number = PROVIDER_TIMEOUT_MS): AbortSignal {
  return AbortSignal.timeout(timeoutMs);
}
