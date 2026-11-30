import type { Licence } from "./types";

export const wrap = "mx-auto w-full max-w-5xl px-5 sm:px-10";

export function ccd(amount: number): string {
  return amount.toFixed(2);
}

export function shortHash(hash: string): string {
  return hash.length > 12 ? `${hash.slice(0, 4)}…${hash.slice(-4)}` : hash;
}

export function shortWallet(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

const EXPLORER =
  process.env.NEXT_PUBLIC_EXPLORER_TX_URL ?? "https://ccdexplorer.io/testnet/transaction/";

export function explorerTx(hash: string): string {
  return `${EXPLORER}${hash}`;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export function when(iso: string): string {
  const d = new Date(iso);
  return `${dateFmt.format(d)} · ${timeFmt.format(d)}`;
}

export function day(iso: string): string {
  return dateFmt.format(new Date(iso));
}

/** "<1m", "12m", "4h 12m", "1.2d" */
export function age(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  if (m < 24 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${(m / (24 * 60)).toFixed(1)}d`;
}

export function words(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

export const licenceLabel: Record<Licence, string> = {
  "summarise-only": "Summarise only",
  "quote-with-credit": "Quote with credit",
  "full-use": "Full use",
};
