/**
 * Signs and sends contract calls with the local wallet.
 * Each call is simulated first, so a call that would fail never costs a fee.
 */
import {
  AccountAddress,
  CcdAmount,
  ContractAddress,
  Energy,
  Parameter,
  ReceiveName,
  Transaction,
  TransactionHash,
  buildBasicAccountSigner,
} from "@concordium/web-sdk";
import type { Payload } from "./registry.js";
import { client, type Wallet } from "./wallet.js";

const toHex = (v: unknown): string | null => {
  if (v instanceof Uint8Array) return Buffer.from(v).toString("hex");
  if (v && typeof v === "object" && "buffer" in v && (v as any).buffer instanceof Uint8Array) {
    return Buffer.from((v as any).buffer).toString("hex");
  }
  return null;
};

/** Every byte string found in a transaction summary, as hex (used to read contract events). */
export function hexValues(node: unknown, out: string[] = []): string[] {
  const h = toHex(node);
  if (h) out.push(h);
  else if (typeof node === "string" && /^[0-9a-f]+$/i.test(node)) out.push(node.toLowerCase());
  else if (Array.isArray(node)) node.forEach((n) => hexValues(n, out));
  else if (node && typeof node === "object") Object.values(node).forEach((n) => hexValues(n, out));
  return out;
}

export async function simulate(wallet: Wallet, p: Payload) {
  const r = await client().invokeContract({
    invoker: AccountAddress.fromBase58(wallet.address),
    contract: ContractAddress.create(p.contract_address.index, p.contract_address.subindex),
    method: ReceiveName.fromString(p.receive_name),
    parameter: Parameter.fromHexString(p.parameter_hex),
    energy: Energy.create(p.suggested_energy),
  });
  if (r.tag !== "success") {
    const reason = JSON.stringify(r.reason, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    throw new Error(`the contract would reject this call: ${reason}`);
  }
}

export async function sendUpdate(wallet: Wallet, p: Payload) {
  await simulate(wallet, p);
  const c = client();
  const sender = AccountAddress.fromBase58(wallet.address);
  const { nonce } = await c.getNextAccountNonce(sender);
  const tx = Transaction.updateContract(
    {
      amount: CcdAmount.zero(),
      address: ContractAddress.create(p.contract_address.index, p.contract_address.subindex),
      receiveName: ReceiveName.fromString(p.receive_name),
      message: Parameter.fromHexString(p.parameter_hex),
    },
    Energy.create(p.suggested_energy),
  )
    .addMetadata({ sender, nonce })
    .build();
  const signed = await Transaction.signAndFinalize(tx, buildBasicAccountSigner(wallet.privateKey));
  const hash = await c.sendTransaction(signed);
  const outcome = await c.waitForTransactionFinalization(hash, 180_000);
  const summary: any = outcome.summary;
  const failed = summary?.transactionType === "failed" || summary?.rejectReason;
  if (failed) {
    const reason = JSON.stringify(summary.rejectReason ?? summary, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    throw new Error(`transaction ${TransactionHash.toHexString(hash)} was rejected: ${reason}`);
  }
  return { txHash: TransactionHash.toHexString(hash), summary };
}

/**
 * The new agent's token id, from the register transaction's events:
 * CIS-8004 Registered (tag 0xf0) or CIS-2 Mint (tag 0xfe), each followed by
 * the token id as u8 length (8) + u64 little-endian.
 */
export function mintedTokenId(summary: unknown): bigint | null {
  for (const h of hexValues(summary)) {
    if ((h.startsWith("f008") || h.startsWith("fe08")) && h.length >= 4 + 16) {
      return Buffer.from(h.slice(4, 20), "hex").readBigUInt64LE(0);
    }
  }
  return null;
}
