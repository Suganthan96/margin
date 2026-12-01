/**
 * Margin pays the gas for agent registration, so a new agent needs no CCD for fees.
 *
 * The buyer signs the Agent Registry call with Margin named as sponsor. Margin co-signs it
 * only when it's exactly what registration needs, and nothing else:
 *   - a call to the CIS-8004 Agent Registry contract: register or setAgentURI
 *   - 0 CCD attached, energy capped, expiring within 15 minutes
 *   - the call succeeds in a dry run (a failing call would still cost Margin a fee)
 *   - at most a few per account per day, and a global daily cap
 */
import {
  AccountAddress,
  ContractAddress,
  Energy,
  Parameter,
  ReceiveName,
  Transaction,
  buildBasicAccountSigner,
} from "@concordium/web-sdk";
import { client } from "./concordium.ts";
import { db } from "./db.ts";
import { key, sponsorAddress } from "./payments.ts";

const [INDEX, SUBINDEX] = (process.env.CIS8004_CONTRACT ?? "12802,0").split(",").map(Number);
const ALLOWED = new Set(["CIS-8004.register", "CIS-8004.setAgentURI"]);
const MAX_ENERGY = 60_000;
const PER_ACCOUNT_PER_DAY = 6; // a full registration is 2 calls; this leaves room for retries
const GLOBAL_PER_DAY = 300;

db.exec(`CREATE TABLE IF NOT EXISTS sponsored (
  tx_hash TEXT PRIMARY KEY, sender TEXT NOT NULL, receive_name TEXT NOT NULL, time TEXT NOT NULL)`);

export class SponsorRefused extends Error {}

const refuse = (why: string): never => {
  throw new SponsorRefused(why);
};

const count = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n;

export async function sponsorRegistryCall(txJson: any): Promise<{ txHash: string }> {
  if (!sponsorAddress || !key) refuse("sponsoring is not configured on this server");
  const h = txJson?.header ?? {};
  const p = txJson?.payload ?? {};

  if (h.sponsor?.account !== sponsorAddress) refuse(`the transaction must name Margin (${sponsorAddress}) as sponsor`);
  if (typeof h.sender !== "string" || h.sender === sponsorAddress) refuse("Margin only sponsors other accounts");
  if (p.type !== "update") refuse("only contract calls are sponsored");
  if (Number(p.address?.index) !== INDEX || Number(p.address?.subindex) !== SUBINDEX) refuse("only Agent Registry calls are sponsored");
  if (!ALLOWED.has(p.receiveName)) refuse(`only ${[...ALLOWED].join(" and ")} are sponsored`);
  if (String(p.amount) !== "0") refuse("no CCD may be attached");
  const energy = Number(h.executionEnergyAmount);
  if (!Number.isInteger(energy) || energy <= 0 || energy > MAX_ENERGY) refuse(`energy must be at most ${MAX_ENERGY}`);
  const now = Math.floor(Date.now() / 1000);
  if (!(Number(h.expiry) > now && Number(h.expiry) <= now + 15 * 60)) refuse("the transaction must expire within 15 minutes");

  const day = new Date(Date.now() - 24 * 3600_000).toISOString();
  if (count("SELECT COUNT(*) AS n FROM sponsored WHERE sender = ? AND time > ?", h.sender, day) >= PER_ACCOUNT_PER_DAY) {
    refuse("daily sponsored registration limit reached for this account; try again tomorrow");
  }
  if (count("SELECT COUNT(*) AS n FROM sponsored WHERE time > ?", day) >= GLOBAL_PER_DAY) refuse("Margin's daily sponsoring budget is used up");

  // Dry run as the sender: a call that would fail is refused before it can cost a fee.
  const sim = await client.invokeContract({
    invoker: AccountAddress.fromBase58(h.sender),
    contract: ContractAddress.create(INDEX, SUBINDEX),
    method: ReceiveName.fromString(p.receiveName),
    parameter: Parameter.fromHexString(String(p.message ?? "")),
    energy: Energy.create(energy),
  });
  if (sim.tag !== "success") refuse("the Agent Registry would reject this call");

  let signable;
  try {
    signable = Transaction.signableFromJSON(txJson);
  } catch (e) {
    refuse(`not a valid signed transaction: ${(e as Error).message}`);
  }
  // The node checks the sender's signature on submit; a forged one is rejected without any fee.
  if (txJson.version !== 1) refuse("a sponsored transaction must be version 1");
  const sponsored = await Transaction.sponsor(signable as Parameters<typeof Transaction.sponsor>[0], buildBasicAccountSigner(key!));
  const hash = await client.sendTransaction(Transaction.finalize(sponsored));
  const txHash = Buffer.from(hash.buffer).toString("hex");
  db.prepare("INSERT INTO sponsored (tx_hash, sender, receive_name, time) VALUES (?, ?, ?, ?)").run(
    txHash,
    h.sender,
    p.receiveName,
    new Date().toISOString(),
  );
  return { txHash };
}
