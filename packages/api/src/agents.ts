/**
 * Who is buying: checks an agent against Concordium's Agent Registry before any sale.
 * A sale needs a valid Verified by Concordium badge, an Active agent, and a payment
 * that comes from the agent's own account (its owner, or its registered agentWallet).
 */
const REGISTRY = (process.env.AGENT_REGISTRY_URL ?? "https://agent-registry-mcp.concordium.com").replace(/\/$/, "");
const [CONTRACT_INDEX, CONTRACT_SUBINDEX] = (process.env.CIS8004_CONTRACT ?? "12802,0").split(",").map(Number);

async function tool<T = any>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${REGISTRY}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(30_000),
  });
  let raw = await res.text();
  if (raw.startsWith("event:") || raw.startsWith("data:")) raw = raw.split("\n").find((l) => l.startsWith("data:"))!.slice(5);
  const msg = JSON.parse(raw);
  const text = msg.result?.content?.[0]?.text ?? "";
  if (msg.error || msg.result?.isError) throw new Error(`${name}: ${msg.error?.message ?? text}`);
  try {
    return JSON.parse(text);
  } catch {
    return text as T;
  }
}

export interface VerifiedAgent {
  id: number;
  badge: string;
  name: string;
  description: string;
  owner: string;
  /** Accounts allowed to pay on this agent's behalf. */
  payers: string[];
}

const cache = new Map<number, { at: number; agent: VerifiedAgent }>();
const TTL = 5 * 60_000;

export class AgentRejected extends Error {}

export async function verifyAgent(id: number): Promise<VerifiedAgent> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.agent;

  const t = await tool<{ token_address: string } | string>("token_address", {
    contract_index: CONTRACT_INDEX,
    contract_subindex: CONTRACT_SUBINDEX,
    token_id: id,
  });
  const badge = typeof t === "string" ? t : t.token_address;

  const res = await fetch(`${REGISTRY}/v1/check-badge/${badge}`, { signal: AbortSignal.timeout(30_000) });
  if (res.status === 404) throw new AgentRejected(`agent #${id} is not in the Agent Registry`);
  if (res.status === 409) throw new AgentRejected(`agent #${id} has been revoked`);
  const check = await res.json();
  if (!res.ok) throw new Error(check?.message ?? `badge check returned ${res.status}`);
  if (!check.badge_valid || check.on_chain?.status !== "Active") {
    throw new AgentRejected(`agent #${id} has no valid Verified by Concordium badge: ${JSON.stringify(check.issues ?? [])}`);
  }

  const owner: string = check.on_chain.owner_account;
  const wallet = await tool<{ wallet?: string | null; agent_wallet?: string | null } | string | null>("get_agent_wallet", {
    network: "testnet",
    token_id: id,
  }).catch(() => null);
  const agentWallet = typeof wallet === "string" ? wallet : (wallet?.agent_wallet ?? wallet?.wallet ?? null);

  // Name and description come from the agent's own (hash-verified) card.
  let name = `Agent #${id}`;
  let description = "";
  try {
    const card = await (await fetch(check.agent_uri, { signal: AbortSignal.timeout(15_000) })).json();
    name = String(card.name ?? name).slice(0, 128);
    description = String(card.description ?? "").slice(0, 2048);
  } catch {
    /* the badge check already confirmed the card; naming is cosmetic */
  }

  const agent = { id, badge, name, description, owner, payers: [...new Set([owner, agentWallet].filter(Boolean) as string[])] };
  cache.set(id, { at: Date.now(), agent });
  return agent;
}
