/**
 * Stable routes the verify page calls (unlike server actions, their URLs don't change between
 * deploys, so a page loaded before a deploy keeps working). Forwards only the author routes.
 */
import { NextResponse, type NextRequest } from "next/server";

const API = (process.env.MARGIN_API_URL ?? "").replace(/\/$/, "");
const POSTS = new Set(["verify/challenge", "verify", "key/challenge", "key"]);
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{50}$/;

type Ctx = { params: Promise<{ path: string[] }> };

async function forward(path: string, init?: RequestInit) {
  if (!API) return NextResponse.json({ message: "The Margin API isn't configured for this site." }, { status: 503 });
  try {
    const res = await fetch(`${API}/authors/${path}`, { ...init, cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    return NextResponse.json(body, { status: res.status });
  } catch {
    return NextResponse.json({ message: "Couldn't reach Margin. Try again in a moment." }, { status: 502 });
  }
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const path = (await params).path;
  if (path.length === 2 && path[0] === "status" && ADDRESS.test(path[1])) return forward(`status/${path[1]}`);
  return NextResponse.json({ message: "not found" }, { status: 404 });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const path = (await params).path.join("/");
  if (!POSTS.has(path)) return NextResponse.json({ message: "not found" }, { status: 404 });
  const body = await req.text();
  if (body.length > 200_000) return NextResponse.json({ message: "request too large" }, { status: 413 });
  return forward(path, { method: "POST", headers: { "content-type": "application/json" }, body });
}
