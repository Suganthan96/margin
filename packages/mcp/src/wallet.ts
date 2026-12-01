/**
 * The local wallet: a Concordium account address plus its private key,
 * stored only on this machine in a file readable by the owner alone.
 */
import { createPrivateKey, createPublicKey } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { credentials } from "@grpc/grpc-js";
import { AccountAddress, CcdAmount } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { config } from "./config.js";

export interface Wallet {
  address: string;
  privateKey: string; // 64 hex chars, ed25519
}

const HEX_KEY = /^[0-9a-fA-F]{64}$/;

export function isAddress(s: string) {
  try {
    AccountAddress.fromBase58(s);
    return true;
  } catch {
    return false;
  }
}

export const isPrivateKey = (s: string) => HEX_KEY.test(s);

/** Accepts a raw hex key, or the JSON exported by the Concordium wallet. */
export function parseKeyInput(input: string): { privateKey: string; address?: string } | null {
  const s = input.trim();
  if (HEX_KEY.test(s)) return { privateKey: s.toLowerCase() };
  try {
    const j = JSON.parse(s);
    const keys = j?.value?.accountKeys ?? j?.accountKeys;
    const signKey = keys?.keys?.["0"]?.keys?.["0"]?.signKey;
    if (typeof signKey === "string" && HEX_KEY.test(signKey)) {
      return { privateKey: signKey.toLowerCase(), address: j?.value?.address ?? j?.address };
    }
  } catch {
    /* not JSON */
  }
  return null;
}

export function publicKeyOf(privateKeyHex: string) {
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(privateKeyHex, "hex")]);
  const spki = createPublicKey(createPrivateKey({ key: der, format: "der", type: "pkcs8" })).export({ format: "der", type: "spki" });
  return spki.subarray(-32).toString("hex");
}

export function client() {
  return new ConcordiumGRPCNodeClient(config.grpcHost, config.grpcPort, credentials.createSsl(), { timeout: 15_000 });
}

/** Confirms on chain that the key is a signing key of the account, and returns the balance. */
export async function checkOnChain(w: Wallet) {
  const info = await client().getAccountInfo(AccountAddress.fromBase58(w.address));
  const pub = publicKeyOf(w.privateKey);
  let match: { credential: string; key: string } | null = null;
  for (const [ci, cred] of Object.entries(info.accountCredentials)) {
    const keys = (cred as any).value.contents.credentialPublicKeys.keys as Record<string, { verifyKey: string }>;
    for (const [ki, k] of Object.entries(keys)) if (k.verifyKey === pub) match = { credential: ci, key: ki };
  }
  return {
    match,
    threshold: Number(info.accountThreshold),
    balance: Number(CcdAmount.toCcd(info.accountAmount).toString()),
  };
}

export function loadWallet(): Wallet | null {
  if (!existsSync(config.walletPath)) return null;
  const j = JSON.parse(readFileSync(config.walletPath, "utf8"));
  if (!isAddress(j.address) || !isPrivateKey(j.privateKey)) return null;
  return { address: j.address, privateKey: j.privateKey };
}

export function saveWallet(w: Wallet) {
  mkdirSync(dirname(config.walletPath), { recursive: true, mode: 0o700 });
  writeFileSync(config.walletPath, JSON.stringify({ address: w.address, privateKey: w.privateKey }, null, 2) + "\n", { mode: 0o600 });
  chmodSync(config.walletPath, 0o600);
}
