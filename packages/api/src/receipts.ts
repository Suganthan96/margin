/**
 * Signed licence receipts: proof that an agent bought a licence to an article.
 *
 * Margin signs each receipt with the key of its Concordium account (the sponsor account).
 * Anyone can verify the signature against that account's public keys on chain, so the
 * receipt doesn't depend on trusting Margin's server. The receipt names the exact text
 * bought (SHA-256 of the article), the licence, the agent and its badge, and the on-chain
 * payment, so the agent can show what it is allowed to do with that text, and why.
 *
 * Receipts are rebuilt from the sale record and signed deterministically (ed25519), so
 * the same sale always gives the same receipt and signature.
 */
import { createHash, createPrivateKey, sign } from "node:crypto";
import { signedByAccount } from "./concordium.ts";
import { NETWORK, key, sponsorAddress } from "./payments.ts";
import { db } from "./db.ts";

export const RECEIPT_PREFIX = "margin-licence-receipt:v1:";

const LICENCE_TERMS: Record<string, string> = {
  "summarise-only": "May summarise. May not quote or republish the text.",
  "quote-with-credit": "May summarise and quote short passages, crediting the author.",
  "full-use": "May use the full text, crediting the author.",
};

export interface Receipt {
  type: "MarginLicenceReceipt";
  version: 1;
  issuer: string;
  network: string;
  issuedAt: string;
  article: { id: number; title: string; sha256: string };
  licence: { id: string; terms: string };
  buyer: { agentId: number; badge: string | null; account: string };
  author: { id: number; name: string; account: string; verified: boolean };
  payment: { amount: string; asset: "CCD"; txHash: string };
}

/** The exact bytes that are signed: a fixed prefix plus the receipt as JSON in a fixed key order. */
export const receiptMessage = (r: Receipt) => RECEIPT_PREFIX + JSON.stringify(r);

function signMessage(message: string) {
  if (!key) throw new Error("receipts are not configured on this server (Margin key missing)");
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(key, "hex")]);
  return sign(null, Buffer.from(message), createPrivateKey({ key: der, format: "der", type: "pkcs8" })).toString("hex");
}

/** Builds and signs the receipt for a recorded sale, or null if there's no such sale. */
export function receiptFor(txHash: string) {
  const row = db
    .prepare(
      `SELECT s.time, s.amount, s.tx_hash, s.agent_id,
              a.id AS article_id, a.title, a.body, a.licence,
              au.id AS author_id, au.name AS author_name, au.wallet AS author_wallet, au.verified,
              ag.badge, ag.wallet AS agent_wallet
         FROM sales s
         JOIN articles a ON a.id = s.article_id
         JOIN authors au ON au.id = s.author_id
         JOIN agents ag ON ag.id = s.agent_id
        WHERE s.tx_hash = ?`,
    )
    .get(txHash) as Record<string, any> | undefined;
  if (!row) return null;

  const receipt: Receipt = {
    type: "MarginLicenceReceipt",
    version: 1,
    issuer: sponsorAddress,
    network: NETWORK,
    issuedAt: row.time,
    article: { id: row.article_id, title: row.title, sha256: createHash("sha256").update(row.body).digest("hex") },
    licence: { id: row.licence, terms: LICENCE_TERMS[row.licence] ?? row.licence },
    buyer: { agentId: row.agent_id, badge: row.badge ?? null, account: row.agent_wallet },
    author: { id: row.author_id, name: row.author_name || `Author #${row.author_id}`, account: row.author_wallet, verified: Boolean(row.verified) },
    payment: { amount: String(row.amount), asset: "CCD", txHash: row.tx_hash },
  };
  return { receipt, signature: signMessage(receiptMessage(receipt)), signer: sponsorAddress, signedMessagePrefix: RECEIPT_PREFIX };
}

/**
 * Checks a receipt someone shows you: the signature must come from the issuer account's
 * on-chain key, and the issuer must be this Margin. Optionally the sale must exist here too.
 */
export async function verifyReceipt(receipt: Receipt, signature: string) {
  if (receipt?.type !== "MarginLicenceReceipt" || receipt.version !== 1) return { valid: false, reason: "not a Margin licence receipt" };
  if (receipt.issuer !== sponsorAddress) return { valid: false, reason: `issued by ${receipt.issuer}, not by Margin (${sponsorAddress})` };
  // Re-serialise in the canonical order, so key order in the submitted JSON doesn't matter.
  const canonical: Receipt = {
    type: receipt.type,
    version: receipt.version,
    issuer: receipt.issuer,
    network: receipt.network,
    issuedAt: receipt.issuedAt,
    article: { id: receipt.article.id, title: receipt.article.title, sha256: receipt.article.sha256 },
    licence: { id: receipt.licence.id, terms: receipt.licence.terms },
    buyer: { agentId: receipt.buyer.agentId, badge: receipt.buyer.badge, account: receipt.buyer.account },
    author: { id: receipt.author.id, name: receipt.author.name, account: receipt.author.account, verified: receipt.author.verified },
    payment: { amount: receipt.payment.amount, asset: receipt.payment.asset, txHash: receipt.payment.txHash },
  };
  const signatureValid = await signedByAccount(receipt.issuer, receiptMessage(canonical), signature);
  if (!signatureValid) return { valid: false, reason: "the signature doesn't match the Margin account's on-chain key" };
  const recorded = receiptFor(receipt.payment.txHash);
  const matchesRecord = recorded !== null && receiptMessage(recorded.receipt) === receiptMessage(canonical);
  return { valid: true, matchesRecord, reason: null };
}
