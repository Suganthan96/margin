"use server";

/** Server-side calls to the Margin API for author verification (keeps the API address server-side). */
const API = (process.env.MARGIN_API_URL ?? "").replace(/\/$/, "");

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

async function post<T>(path: string, body: unknown): Promise<Result<T>> {
  if (!API) return { ok: false, message: "The Margin API isn't configured for this site." };
  try {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: json.message ?? `Margin answered ${res.status}` };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, message: "Couldn't reach Margin. Try again in a moment." };
  }
}

export async function requestChallenge(wallet: string) {
  return post<{ challenge: string; statements: unknown }>("/authors/verify/challenge", { wallet });
}

export async function submitProof(wallet: string, presentation: string, name: string) {
  return post<{
    author: { id: number; name: string; wallet: string };
    proved: string;
    publishingKey: string;
  }>("/authors/verify", { wallet, presentation, name: name.trim() || undefined });
}
