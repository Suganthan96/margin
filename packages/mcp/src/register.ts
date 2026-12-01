/**
 * Registers the buyer as an agent in Concordium's Agent Registry. Runs automatically
 * on the first purchase, or by hand with `margin402-mcp register`.
 *
 * The docs require two passes, because the badge needs a token id that only exists after minting:
 *   1. card without badge → host it → register (mints the agent NFT, anchors the card hash)
 *   2. card with badge    → host it → setAgentURI (anchors the new hash) → check-badge
 *
 * Margin's API hosts the cards. Each upload is signed with the buyer key, so only the
 * account itself can publish a card under its address. Progress is saved after every
 * step, so an interrupted registration resumes instead of starting again.
 */
import { createHash, createPrivateKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { mintedTokenId, sendUpdate } from "./chain.js";
import { config } from "./config.js";
import { registryGet, registryTool, type CardResult, type Payload } from "./registry.js";
import type { Wallet } from "./wallet.js";

const STATE = join(homedir(), ".margin", "agent.json");
export const SCAN = "https://ccdexplorer.io/testnet/transaction";
const fee = (sponsored: boolean, why: string | null) =>
  sponsored ? " (fee paid by Margin)" : ` (fee paid by your wallet: ${why})`;
const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");

export interface AgentState {
  owner: string;
  name: string;
  description: string;
  step: "start" | "card1" | "registered" | "card2" | "pinned" | "done";
  card1?: { url: string; hash: string; json: string };
  registerTx?: string;
  tokenId?: string;
  card2?: { url: string; hash: string };
  pinTx?: string;
  badge?: string;
}

export function loadAgent(owner?: string): AgentState | null {
  if (!existsSync(STATE)) return null;
  const s = JSON.parse(readFileSync(STATE, "utf8")) as AgentState;
  return owner && s.owner !== owner ? null : s;
}
const save = (s: AgentState) => {
  mkdirSync(dirname(STATE), { recursive: true, mode: 0o700 });
  writeFileSync(STATE, JSON.stringify(s, null, 2) + "\n", { mode: 0o600 });
};

async function marginApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${config.apiUrl}${path}`, { ...init, headers: { "content-type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Margin API: ${(body as any).message ?? res.status}`);
  return body as T;
}

/** Signs the upload with the buyer key, so the API knows the card comes from this account. */
function signUpload(w: Wallet, path: string, sha: string) {
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(w.privateKey, "hex")]);
  const key = createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  return sign(null, Buffer.from(`margin-agent-card:${path}:${sha}`), key).toString("hex");
}

async function hostCard(w: Wallet, version: 1 | 2, card: CardResult) {
  if (sha256(card.agent_card_json) !== card.metadata_hash_hex.toLowerCase()) {
    throw new Error("the registry's card hash doesn't match the card bytes; stopping");
  }
  const path = `${w.address}/card-${version}.json`;
  const r = await marginApi<{ url: string; sha256: string }>("/agent-cards", {
    method: "POST",
    body: JSON.stringify({ owner: w.address, version, card: card.agent_card_json, signature: signUpload(w, path, card.metadata_hash_hex) }),
  });
  // Check what a verifier will see: the public URL must return exactly these bytes.
  const served = await fetch(r.url, { cache: "no-store" }).then((x) => x.arrayBuffer());
  if (sha256(Buffer.from(served)) !== card.metadata_hash_hex.toLowerCase()) {
    throw new Error(`${r.url} doesn't serve the card that was uploaded`);
  }
  return r.url;
}

/** The URL cards will live at, which goes inside card 1, so it has to be known first. */
async function cardUrl(w: Wallet, version: 1 | 2) {
  const { publicUrl } = await marginApi<{ publicUrl: string }>("/health");
  if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(publicUrl)) {
    throw new Error(
      `Margin's API is at ${publicUrl}, which only this computer can reach. ` +
        "Agent Cards must be public, so registration needs the API's public address (MARGIN_PUBLIC_URL on the server).",
    );
  }
  return `${publicUrl}/agent-cards/${w.address}/card-${version}.json`;
}

/**
 * Makes sure the wallet is a registered agent with a valid badge.
 * Returns immediately when it already is; otherwise does (or resumes) the registration.
 */
export async function ensureRegistered(
  w: Wallet,
  opts: { name?: string; description?: string; log?: (line: string) => void } = {},
): Promise<AgentState> {
  const log = opts.log ?? (() => {});
  let s = loadAgent(w.address) ?? {
    owner: w.address,
    name: opts.name ?? process.env.MARGIN_AGENT_NAME ?? "Margin buyer",
    description:
      opts.description ??
      process.env.MARGIN_AGENT_DESCRIPTION ??
      "Finds and buys licensed articles from verified human authors on Margin, paying each author per read.",
    step: "start" as const,
  };
  if (s.step === "done") return s;

  if (s.step === "start") {
    const url = await cardUrl(w, 1);
    const card = await registryTool<CardResult>("build_agent_card", {
      network: config.network,
      name: s.name,
      description: s.description,
      agent_uri: url,
      owner_account: w.address,
      skills: [
        {
          id: "buy-articles",
          name: "Buy articles",
          description: "Buys articles on Margin with x402, paying the author directly for each read.",
          tags: ["margin", "x402", "articles"],
        },
      ],
      provider: { organization: "Margin", url: "https://github.com/Suganthan96/margin" },
    });
    await hostCard(w, 1, card);
    s = { ...s, step: "card1", card1: { url, hash: card.metadata_hash_hex.toLowerCase(), json: card.agent_card_json } };
    save(s);
    log("✓ Agent Card built and published");
  }

  if (s.step === "card1") {
    const payload = await registryTool<Payload>("build_register", {
      network: config.network,
      sender: w.address,
      agent_uri: s.card1!.url,
      metadata_hash_hex: s.card1!.hash,
    });
    const { txHash, summary, sponsored, notSponsoredBecause } = await sendUpdate(w, payload);
    const tokenId = mintedTokenId(summary);
    if (tokenId === null) throw new Error(`registered in ${txHash}, but couldn't read the new agent id from its events`);
    s = { ...s, step: "registered", registerTx: txHash, tokenId: tokenId.toString() };
    save(s);
    log(`✓ Registered as agent #${s.tokenId}${fee(sponsored, notSponsoredBecause)}  ${SCAN}/${txHash}`);
  }

  if (s.step === "registered") {
    const url = await cardUrl(w, 2);
    const card = await registryTool<CardResult>("build_agent_badge", {
      network: config.network,
      card_json: s.card1!.json.split(s.card1!.url).join(url),
      owner_account: w.address,
      token_id: s.tokenId,
    });
    await hostCard(w, 2, card);
    s = { ...s, step: "card2", card2: { url, hash: card.metadata_hash_hex.toLowerCase() } };
    save(s);
    log("✓ Verified by Concordium badge added to the card");
  }

  if (s.step === "card2") {
    const payload = await registryTool<Payload>("build_set_agent_uri", {
      network: config.network,
      token_id: s.tokenId,
      agent_uri: s.card2!.url,
      metadata_hash_hex: s.card2!.hash,
      sender: w.address,
    });
    const { txHash, sponsored, notSponsoredBecause } = await sendUpdate(w, payload);
    const t = await registryTool<{ token_address: string } | string>("token_address", {
      contract_index: payload.contract_address.index,
      contract_subindex: payload.contract_address.subindex,
      token_id: s.tokenId,
    });
    s = { ...s, step: "pinned", pinTx: txHash, badge: typeof t === "string" ? t : t.token_address };
    save(s);
    log(`✓ Badged card pinned on chain${fee(sponsored, notSponsoredBecause)}  ${SCAN}/${txHash}`);
  }

  // pinned → confirm with the same public check any service would run
  const check = await registryGet<any>(`/v1/check-badge/${s.badge}`);
  const c = check.checks ?? {};
  if (!(check.badge_valid && c.extension_conformant && c.verification_present)) {
    throw new Error(`badge check failed: ${JSON.stringify(check.issues ?? check)}`);
  }
  s = { ...s, step: "done" };
  save(s);
  log(`✓ Badge ${s.badge} verified: registered, active, card intact`);
  return s;
}
