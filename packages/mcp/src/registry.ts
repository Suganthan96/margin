/**
 * Client for Concordium's hosted Agent Registry MCP service.
 * It builds cards and sign-ready payloads; it never sees a key.
 */
const ENDPOINT = (process.env.AGENT_REGISTRY_URL ?? "https://agent-registry-mcp.concordium.com").replace(/\/$/, "");

let nextId = 1;

export async function registryTool<T = any>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${ENDPOINT}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(45_000),
  });
  let raw = await res.text();
  if (raw.startsWith("event:") || raw.startsWith("data:")) {
    raw = raw.split("\n").find((l) => l.startsWith("data:"))!.slice(5);
  }
  const msg = JSON.parse(raw);
  if (msg.error) throw new Error(`${name}: ${msg.error.message}`);
  const text: string = msg.result?.content?.[0]?.text ?? "";
  if (msg.result?.isError) throw new Error(`${name}: ${text}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
}

/** Plain GET on the REST twin, e.g. /v1/check-badge/{badge}. */
export async function registryGet<T = any>(path: string): Promise<T> {
  const res = await fetch(`${ENDPOINT}${path}`, { signal: AbortSignal.timeout(45_000) });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.message ?? `registry returned ${res.status}`);
  return body as T;
}

export interface CardResult {
  agent_card_json: string;
  metadata_hash_hex: string;
  token_address: string | null;
}

export interface Payload {
  contract_address: { index: number; subindex: number };
  receive_name: string;
  parameter_hex: string;
  suggested_energy: number;
}
