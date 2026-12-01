/** Reads from Concordium testnet: account keys, for checking signatures made by an account's key. */
import { createPublicKey, verify } from "node:crypto";
import { credentials } from "@grpc/grpc-js";
import { AccountAddress } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";

export const client = new ConcordiumGRPCNodeClient(
  process.env.CONCORDIUM_GRPC_HOST ?? "grpc.testnet.concordium.com",
  Number(process.env.CONCORDIUM_GRPC_PORT ?? 20000),
  credentials.createSsl(),
  { timeout: 15_000 },
);

export function isAddress(s: unknown): s is string {
  if (typeof s !== "string") return false;
  try {
    AccountAddress.fromBase58(s);
    return true;
  } catch {
    return false;
  }
}

/** All ed25519 verify keys currently on the account. */
export async function accountKeys(address: string): Promise<string[]> {
  const info = await client.getAccountInfo(AccountAddress.fromBase58(address));
  const keys: string[] = [];
  for (const cred of Object.values(info.accountCredentials)) {
    const ks = (cred as any).value.contents.credentialPublicKeys.keys as Record<string, { verifyKey: string }>;
    for (const k of Object.values(ks)) keys.push(k.verifyKey);
  }
  return keys;
}

/** True if `signatureHex` is an ed25519 signature of `message` by one of the account's keys. */
export async function signedByAccount(address: string, message: string, signatureHex: string) {
  if (!/^[0-9a-fA-F]{128}$/.test(signatureHex)) return false;
  const sig = Buffer.from(signatureHex, "hex");
  for (const key of await accountKeys(address)) {
    const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(key, "hex")]);
    if (verify(null, Buffer.from(message), createPublicKey({ key: spki, format: "der", type: "spki" }), sig)) return true;
  }
  return false;
}
