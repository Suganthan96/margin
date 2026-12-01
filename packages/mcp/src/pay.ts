/**
 * Buys one article with x402: ask, get 402 + price, sign the transfer locally, send it back.
 * The key never leaves this machine; Margin only receives the signed transaction,
 * adds its sponsor signature (it pays the gas) and submits it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { ExactConcordiumScheme } from "@x402/concordium/exact/client";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequired } from "@x402/core/types";
import { config } from "./config.js";
import type { Wallet } from "./wallet.js";

const SPEND_LOG = join(homedir(), ".margin", "spend.json");
const DAY = 24 * 60 * 60_000;

type Spend = { time: number; amount: number; articleId: number; txHash: string };

function spends(): Spend[] {
  if (!existsSync(SPEND_LOG)) return [];
  try {
    return JSON.parse(readFileSync(SPEND_LOG, "utf8"));
  } catch {
    return [];
  }
}

export function spentToday() {
  const since = Date.now() - DAY;
  return spends()
    .filter((s) => s.time > since)
    .reduce((t, s) => t + s.amount, 0);
}

function logSpend(s: Spend) {
  const recent = spends().filter((x) => x.time > Date.now() - 30 * DAY);
  writeFileSync(SPEND_LOG, JSON.stringify([...recent, s], null, 2) + "\n", { mode: 0o600 });
}

export interface Purchase {
  receipt?: { receipt: unknown; signature: string; signer: string } | null;
  article: { id: number; title: string; licence: string; words: number; body: string };
  author: { name: string; wallet: string };
  payment: { amount: number; txHash: string; explorer: string };
}

export class NotBought extends Error {}

export async function buy(wallet: Wallet, articleId: number, agentId: string): Promise<Purchase> {
  const url = `${config.apiUrl}/articles/${articleId}/content`;
  const headers = { "x-margin-agent": agentId };

  // 1. Ask. A verified agent gets 402 with the price.
  const first = await fetch(url, { headers });
  if (first.status !== 402) {
    const body = await first.json().catch(() => ({}));
    throw new NotBought(body.message ?? `Margin answered ${first.status}`);
  }
  const header = first.headers.get("payment-required");
  const required: PaymentRequired = header ? decodePaymentRequiredHeader(header) : await first.json();
  const req = required.accepts[0];
  if (!req || req.asset.toUpperCase() !== "CCD") throw new NotBought("Margin asked for an asset this wallet doesn't pay in");

  // 2. Spending limits, enforced here on the buyer's machine where the key is.
  const amount = Number(req.amount) / 1_000_000;
  if (amount > config.maxPrice) throw new NotBought(`${amount} CCD is above your limit of ${config.maxPrice} CCD per article`);
  const today = spentToday();
  if (today + amount > config.dailyLimit) {
    throw new NotBought(`buying would take today's spending to ${(today + amount).toFixed(2)} CCD, over your ${config.dailyLimit} CCD daily limit`);
  }

  // 3. Sign the transfer (buyer → author, Margin as sponsor). Nothing is broadcast here.
  const scheme = new ExactConcordiumScheme(
    { accountAddress: AccountAddress.fromBase58(wallet.address), signer: buildBasicAccountSigner(wallet.privateKey) },
    { grpcUrl: `${config.grpcHost}:${config.grpcPort}`, useTls: true },
  );
  const partial = await scheme.createPaymentPayload(required.x402Version, req);
  const payment: PaymentPayload = { ...partial, resource: required.resource, accepted: req } as PaymentPayload;

  // 4. Pay and receive the article.
  const paid = await fetch(url, { headers: { ...headers, "payment-signature": encodePaymentSignatureHeader(payment) } });
  const body = await paid.json().catch(() => ({}));
  if (!paid.ok) throw new NotBought(body.error ?? body.message ?? `payment failed (${paid.status})`);

  const receipt = paid.headers.get("payment-response");
  const txHash: string = body.payment?.txHash ?? (receipt ? decodePaymentResponseHeader(receipt).transaction : "");
  logSpend({ time: Date.now(), amount, articleId, txHash });
  // Keep the signed licence receipt: proof of what this agent may do with the text.
  if (body.receipt && txHash) {
    const dir = join(homedir(), ".margin", "receipts");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(dir, `${txHash}.json`), JSON.stringify(body.receipt, null, 2) + "\n", { mode: 0o600 });
  }
  return body as Purchase;
}
