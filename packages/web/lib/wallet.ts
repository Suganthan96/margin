"use client";
/**
 * Concordium wallet connections for the author pages, through Concordium's official
 * @concordium/wallet-connectors: the Concordium Wallet browser extension, or the Concordium
 * Wallet mobile app over WalletConnect (QR code). Both give the same two things Margin needs:
 * an identity proof (verifiable presentation) and a message signature.
 */
import type { BrowserWalletConnector, WalletConnectConnector, WalletConnection, WalletConnectionDelegate } from "@concordium/wallet-connectors";

export type WalletKind = "browser" | "mobile";

let active: { kind: WalletKind; conn: WalletConnection; account: string } | null = null;
let mobile: Promise<WalletConnectConnector> | null = null;

const delegate: WalletConnectionDelegate = {
  onChainChanged() {},
  onAccountChanged(_c, address) {
    if (active && address) active.account = address;
  },
  onConnected() {},
  onDisconnected(c) {
    if (active?.conn === c) active = null;
  },
};

const lib = () => import("@concordium/wallet-connectors");

function mobileConnector() {
  mobile ??= lib().then((wc) =>
    wc.WalletConnectConnector.create(
      {
        projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || wc.CONCORDIUM_WALLET_CONNECT_PROJECT_ID,
        metadata: {
          name: "Margin",
          description: "Verified humans write. Verified agents pay.",
          url: window.location.origin,
          icons: [`${window.location.origin}/icon.svg`],
        },
      },
      delegate,
      wc.TESTNET,
      undefined,
      wc.createWalletConnectModalConfig(wc.TESTNET, [wc.CONCORDIUM_WALLET_TESTNET]),
    ),
  );
  mobile.catch(() => (mobile = null));
  return mobile;
}

/** Connects a wallet and returns the account it chose. */
export async function connectWallet(kind: WalletKind): Promise<string> {
  const wc = await lib();
  if (kind === "browser") {
    let c: BrowserWalletConnector;
    try {
      c = await wc.BrowserWalletConnector.create(delegate);
    } catch {
      throw new Error("No Concordium Wallet extension found in this browser. Install it and reload, or connect with the mobile wallet instead.");
    }
    // requestAccounts shows the wallet's "allow this site" prompt when Margin isn't on its list yet.
    const accounts = await c.client.requestAccounts();
    const account = (await c.getConnectedAccount()) ?? accounts[0];
    if (!account) throw new Error("No account was connected.");
    active = { kind, conn: c, account };
    return account;
  }
  const conn = await (await mobileConnector()).connect();
  if (!conn) throw new Error("The mobile wallet connection was cancelled.");
  active = { kind, conn, account: conn.getConnectedAccount() };
  return active.account;
}

export const connectedKind = () => active?.kind ?? null;

/** The live connection for `wallet`, re-checked just before the wallet is asked for anything. */
async function connectionFor(wallet: string) {
  if (!active || active.account !== wallet) throw new Error("The wallet is no longer connected. Connect it again, then try once more.");
  if (active.kind === "browser") {
    // The extension only answers sites on its connected list; this re-shows its prompt if needed.
    const accounts = await (active.conn as BrowserWalletConnector).client.requestAccounts();
    if (!accounts.includes(wallet)) throw new Error("That account isn't connected to Margin in your wallet. Connect it, then try again.");
  }
  return active.conn;
}

/** Asks the wallet for a zero-knowledge identity proof; returns it as JSON for the API. */
export async function proveIdentity(wallet: string, challenge: string, statements: unknown): Promise<string> {
  const c = await connectionFor(wallet);
  const vp = await c.requestVerifiablePresentation(challenge, statements as never);
  return vp.toString();
}

/** Asks the wallet to sign a text message with the account's key; moves no funds. */
export async function signText(wallet: string, message: string) {
  const c = await connectionFor(wallet);
  const { stringMessage } = await lib();
  return c.signMessage(wallet, stringMessage(message));
}
