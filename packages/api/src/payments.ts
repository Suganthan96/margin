/**
 * x402 payments on Concordium, with Margin's account as the sponsor (gas payer).
 *
 * The buyer signs a CCD transfer straight to the author's wallet, naming Margin as sponsor.
 * Margin's facilitator checks it (exact amount, right recipient, valid signature, expiry, …),
 * adds the sponsor signature, submits it and waits for finality. Margin never holds the money.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CONCORDIUM_TESTNET_CAIP2, toConcordiumFacilitatorSigner } from "@x402/concordium";
import { ExactConcordiumScheme } from "@x402/concordium/exact/facilitator";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";

export const NETWORK = CONCORDIUM_TESTNET_CAIP2;
export const EXPLORER_TX = "https://ccdexplorer.io/testnet/transaction/";

function sponsorKey(): string | null {
  if (process.env.SPONSOR_PRIVATE_KEY) return process.env.SPONSOR_PRIVATE_KEY.trim();
  const p = process.env.SPONSOR_KEY_PATH?.replace(/^~\//, `${homedir()}/`) ?? join(homedir(), ".margin", "sponsor-key.json");
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")).privateKey ?? null;
}

export const sponsorAddress = process.env.SPONSOR_ADDRESS ?? "";
export const key = sponsorKey();

/** Null when the sponsor isn't configured: the API still serves previews, but can't sell. */
export const facilitator =
  sponsorAddress && key
    ? new ExactConcordiumScheme({
        signer: toConcordiumFacilitatorSigner(sponsorAddress, key, {
          host: process.env.CONCORDIUM_GRPC_HOST ?? "grpc.testnet.concordium.com",
          port: Number(process.env.CONCORDIUM_GRPC_PORT ?? 20000),
          useTls: true,
        }),
        requireFinalization: true,
        finalizationTimeoutMs: 60_000,
      })
    : null;

export const microCcd = (ccd: number) => String(Math.round(ccd * 1_000_000));

export function requirementsFor(price: number, payTo: string): PaymentRequirements {
  return {
    scheme: "exact",
    network: NETWORK,
    asset: "CCD",
    amount: microCcd(price),
    payTo,
    maxTimeoutSeconds: 300,
    extra: { feePayer: sponsorAddress, ...(facilitator?.getExtra(NETWORK) ?? {}) },
  };
}

/**
 * The account sending the money: the transaction header's sender. The sender's signature
 * covers this header, and the facilitator checks that signature against the account's
 * on-chain keys before anything is settled.
 */
export const payerOf = (p: PaymentPayload) => {
  const tx = (p.payload as { signedTransaction?: { header?: { sender?: unknown } }; sender?: unknown }) ?? {};
  return String(tx.signedTransaction?.header?.sender ?? tx.sender ?? "");
};

export async function verifyAndSettle(payment: PaymentPayload, req: PaymentRequirements) {
  if (!facilitator) throw new Error("payments are not configured on this server (sponsor key missing)");
  const verified = await facilitator.verify(payment, req);
  if (!verified.isValid) return { ok: false as const, reason: verified.invalidReason ?? "invalid payment" };
  const settled = await facilitator.settle(payment, req);
  if (!settled.success) return { ok: false as const, reason: settled.errorReason ?? "settlement failed" };
  return { ok: true as const, settled };
}
