"use client";

import { useState } from "react";
import Link from "next/link";
import { authorStatus, issueKey, requestChallenge, requestKeyMessage, submitProof } from "@/lib/author-client";
import { CopyCommand } from "@/components/copy-command";
import { Verified } from "@/components/ui";
import { shortWallet } from "@/lib/format";
import { connectWallet, connectedKind, proveIdentity, signText, type WalletKind } from "@/lib/wallet";

type Step =
  | { kind: "start" }
  | { kind: "busy"; label: string }
  | { kind: "connected"; wallet: string; known?: { name: string; authorId: number } }
  | { kind: "done"; wallet: string; authorId: number; name: string; proved: string; key: string }
  | { kind: "error"; message: string; wallet?: string };

const WALLET_URL = "https://chromewebstore.google.com/search/concordium%20wallet";

export function VerifyAuthor() {
  const [step, setStep] = useState<Step>({ kind: "start" });
  const [name, setName] = useState("");

  const where = () => (connectedKind() === "mobile" ? "on your phone" : "in your wallet");

  async function connect(kind: WalletKind) {
    setStep({ kind: "busy", label: kind === "mobile" ? "Scan the QR code with the Concordium Wallet app on your phone…" : "Waiting for your wallet…" });
    try {
      const wallet = await connectWallet(kind);
      setStep({ kind: "busy", label: "Checking whether this account is already verified…" });
      const st = await authorStatus(wallet);
      const known = st.ok && st.data.verified && st.data.authorId ? { name: st.data.name ?? "", authorId: st.data.authorId } : undefined;
      setStep({ kind: "connected", wallet, known });
    } catch (e) {
      setStep({ kind: "error", message: (e as Error).message || "The wallet didn't connect." });
    }
  }

  /** Already verified: one wallet signature proves control of the account, then Margin issues a new key. */
  async function getKey(wallet: string) {
    setStep({ kind: "busy", label: "Asking Margin for a one-time message…" });
    try {
      const m = await requestKeyMessage(wallet);
      if (!m.ok) throw new Error(m.message);
      setStep({ kind: "busy", label: `Sign the message ${where()} (it doesn't move any funds)…` });
      const signature = await signText(wallet, m.data.message);
      setStep({ kind: "busy", label: "Margin is checking the signature on Concordium…" });
      const r = await issueKey(wallet, m.data.message, JSON.parse(JSON.stringify(signature)));
      if (!r.ok) throw new Error(r.message);
      setStep({ kind: "done", wallet, authorId: r.data.author.id, name: r.data.author.name, proved: r.data.proved, key: r.data.publishingKey });
    } catch (e) {
      const raw = (e as Error).message || "The signature wasn't completed.";
      setStep({
        kind: "error",
        wallet,
        message: /not whitelisted|not allowlisted/i.test(raw)
          ? "Your Concordium Wallet hasn't allowed this site. Open the wallet, approve the connection to Margin, then try again."
          : /reject|denied|cancel/i.test(raw)
            ? "The request was declined in the wallet. Try again when you're ready."
            : raw,
      });
    }
  }

  async function verify(wallet: string) {
    setStep({ kind: "busy", label: "Asking Margin for a one-time challenge…" });
    try {
      const c = await requestChallenge(wallet);
      if (!c.ok) throw new Error(c.message);
      setStep({ kind: "busy", label: `Approve the proof ${where()}…` });
      const presentation = await proveIdentity(wallet, c.data.challenge, c.data.statements);
      setStep({ kind: "busy", label: "Margin is checking the proof on Concordium…" });
      const r = await submitProof(wallet, presentation, name);
      if (!r.ok) throw new Error(r.message);
      setStep({
        kind: "done",
        wallet,
        authorId: r.data.author.id,
        name: r.data.author.name,
        proved: r.data.proved,
        key: r.data.publishingKey,
      });
    } catch (e) {
      const raw = (e as Error).message || "The proof wasn't completed.";
      const msg = /not whitelisted|not allowlisted/i.test(raw)
        ? "Your Concordium Wallet hasn't allowed this site. Open the wallet, approve the connection to Margin, then click Verify again."
        : /reject|denied|cancel/i.test(raw)
          ? "The request was declined in the wallet. Click Verify to try again."
          : raw;
      setStep({ kind: "error", message: msg, wallet });
    }
  }

  if (step.kind === "done") {
    const removeCommand = "claude mcp remove margin -s user";
    const addCommand = `claude mcp add margin -s user -e MARGIN_AUTHOR_KEY=${step.key} -- npx -y margin402-mcp`;
    return (
      <div className="max-w-2xl space-y-8">
        <div className="rounded-[2rem] bg-red-50 p-8">
          <Verified>Verified with your Concordium identity</Verified>
          <h2 className="mt-3 font-display text-3xl font-medium">{step.name}</h2>
          <p className="mt-2 text-grey">
            Proved: {step.proved}. Earnings go straight to <span className="font-mono text-ink">{shortWallet(step.wallet)}</span>.
          </p>
        </div>

        <div>
          <h3 className="font-display text-2xl font-medium">Add Margin to Claude</h3>
          <p className="mt-2 text-grey">Run these in your terminal. Your publishing key is already in the second one.</p>
          <p className="mt-5 text-sm text-grey">
            1. Only if you added Margin to Claude before (for example as a buyer). Your saved buyer wallet keeps working.
          </p>
          <div className="mt-2">
            <CopyCommand command={removeCommand} />
          </div>
          <p className="mt-5 text-sm text-grey">2. Add Margin with your publishing key</p>
          <div className="mt-2">
            <CopyCommand command={addCommand} />
          </div>
          <p className="mt-4 text-grey">
            Then restart Claude Code and ask: <span className="text-ink">&ldquo;Publish this on Margin at 0.05 CCD, summarise-only licence: …&rdquo;</span>
          </p>
        </div>

        <div className="rounded-3xl bg-soft p-6">
          <h3 className="font-medium">Keep this key private</h3>
          <p className="mt-1 text-sm text-grey">
            It&rsquo;s shown only once and lets Claude publish under your name, so don&rsquo;t share it or post screenshots
            of it. Lost it, or shared it by mistake? Verify again to get a new key; the old one stops working.
          </p>
          <div className="mt-4">
            <CopyCommand command={step.key} tone="soft" />
          </div>
        </div>

        <Link href={`/author?id=${step.authorId}`} className="inline-flex rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700">
          Open your dashboard →
        </Link>
      </div>
    );
  }

  const wallet = step.kind === "connected" ? step.wallet : step.kind === "error" ? step.wallet : undefined;
  const busy = step.kind === "busy";

  const known = step.kind === "connected" ? step.known : undefined;
  if (known && wallet) {
    return (
      <div className="max-w-2xl">
        <div className="rounded-[2rem] bg-red-50 p-8">
          <Verified>Already verified with your Concordium identity</Verified>
          <h2 className="mt-3 font-display text-3xl font-medium">Welcome back, {known.name}</h2>
          <p className="mt-2 text-grey">
            <span className="font-mono text-ink">{shortWallet(wallet)}</span> is a verified author account. Sign one message
            in your wallet to get a publishing key. It doesn&rsquo;t move any funds, and any older key stops working.
          </p>
          <button
            type="button"
            onClick={() => getKey(wallet)}
            className="mt-6 rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700"
          >
            Get my publishing key
          </button>
        </div>
        <p className="mt-6 text-sm text-grey">
          <Link href={`/author?id=${known.authorId}`} className="underline decoration-red-100 underline-offset-4 hover:text-red">
            Open your dashboard
          </Link>
          {" · "}
          <button
            type="button"
            onClick={() => setStep({ kind: "connected", wallet })}
            className="underline decoration-red-100 underline-offset-4 hover:text-red"
          >
            verify again with a new proof instead
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <ol className="space-y-8">
        <li className="flex gap-5">
          <Num n={1} done={!!wallet} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-medium">Connect your payout account</h2>
            <p className="mt-1 text-grey">
              Choose the account in the Concordium Wallet (testnet) that should receive your earnings: the browser
              extension on this computer, or the mobile app by scanning a QR code.
            </p>
            {wallet ? (
              <p className="mt-3 font-mono text-sm">{wallet}</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => connect("browser")}
                  disabled={busy}
                  className="rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700 disabled:opacity-60"
                >
                  Browser extension
                </button>
                <button
                  type="button"
                  onClick={() => connect("mobile")}
                  disabled={busy}
                  className="rounded-full bg-soft px-5 py-3 text-sm font-medium text-ink hover:bg-red-50 disabled:opacity-60"
                >
                  Mobile wallet (QR code)
                </button>
              </div>
            )}
          </div>
        </li>

        <li className="flex gap-5">
          <Num n={2} done={false} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-medium">Prove you&rsquo;re a real person</h2>
            <p className="mt-1 text-grey">
              Your wallet proves &ldquo;over 18, verified by a Concordium identity provider&rdquo;, and nothing else.
            </p>
            <label className="mt-4 block text-sm text-grey" htmlFor="pen-name">
              Pen name shown to readers (optional)
            </label>
            <input
              id="pen-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Ada Writes"
              className="mt-2 w-full max-w-sm rounded-full bg-soft px-5 py-3 text-base outline-none focus:ring-2 focus:ring-red-100"
            />
            <div>
              <button
                type="button"
                onClick={() => wallet && verify(wallet)}
                disabled={!wallet || busy}
                className="mt-4 rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700 disabled:opacity-40"
              >
                Verify with Concordium
              </button>
            </div>
          </div>
        </li>
      </ol>

      <div aria-live="polite" className="mt-8 min-h-6">
        {busy && <p className="text-grey">{step.label}</p>}
        {step.kind === "error" && (
          <div className="rounded-3xl bg-red-50 p-5">
            <p className="text-ink">{step.message}</p>
            {/No Concordium Wallet extension/.test(step.message) && (
              <a href={WALLET_URL} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-red underline underline-offset-4">
                Get the Concordium Wallet ↗
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Num({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex size-9 shrink-0 items-center justify-center rounded-full font-mono text-sm ${
        done ? "bg-red text-paper" : "bg-red-50 text-red"
      }`}
    >
      {done ? "✓" : n}
    </span>
  );
}
