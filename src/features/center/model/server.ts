import { request } from "@/shared/desktop";

/**
 * Finds the Mockito server behind the address a person typed, with or without
 * `https://` and `/api`. Null when no Mockito server answers there.
 */
export async function findServer(address: string): Promise<string | null> {
  const text = address.trim().replace(/\/+$/, "");
  const scheme = /^localhost(:|$)/i.test(text) ? "http" : "https";
  const base = /^https?:\/\//i.test(text) ? text : `${scheme}://${text}`;
  const found = await Promise.all([base, `${base}/api`].map(isMockito));
  return found.find((url) => url !== null) ?? null;
}

async function isMockito(url: string): Promise<string | null> {
  try {
    const response = await request(`${url}/health/live`, { signal: AbortSignal.timeout(10_000) });
    const body = (await response.json()) as { service?: string };
    return body.service === "ielts-backend" ? url : null;
  } catch {
    return null;
  }
}
