/** Browser-side calls for author verification, through the site's own /api/author routes. */
type Result<T> = { ok: true; data: T } | { ok: false; message: string };
type Issued = { author: { id: number; name: string; wallet: string }; proved: string; publishingKey: string };

async function call<T>(path: string, body?: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(`/api/author/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: json.message ?? `Margin answered ${res.status}` };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, message: "Couldn't reach Margin. Check your connection and try again." };
  }
}

export const authorStatus = (wallet: string) =>
  call<{ verified: boolean; authorId?: number; name?: string; verifiedAt?: string }>(`status/${wallet}`);
export const requestChallenge = (wallet: string) => call<{ challenge: string; statements: unknown }>("verify/challenge", { wallet });
export const submitProof = (wallet: string, presentation: string, name: string) =>
  call<Issued>("verify", { wallet, presentation, name: name.trim() || undefined });
export const requestKeyMessage = (wallet: string) => call<{ message: string }>("key/challenge", { wallet });
export const issueKey = (wallet: string, message: string, signature: unknown) => call<Issued>("key", { wallet, message, signature });
