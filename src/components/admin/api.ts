import { adminErrorText } from "@/lib/i18n/admin-messages";

/** Calls a super admin API and returns the JSON, or throws an Error with a readable message. */
export async function callSuperApi<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = (data as { error?: unknown }).error;
    throw new Error(adminErrorText(code));
  }
  return data as T;
}
