"use client";

import { useState } from "react";
import Link from "next/link";
import { requestChallenge, submitProof } from "@/app/author/verify/actions";
import { CopyCommand } from "@/components/copy-command";
import { Verified } from "@/components/ui";
import { shortWallet } from "@/lib/format";

type Step =
  | { kind: "start" }
  | { kind: "busy"; label: string }
  | { kind: "connected"; wallet: string }
  | { kind: "done"; wallet: string; authorId: number; name: string; proved: string; key: string }
  | { kind: "error"; message: string; wallet?: string };

const WALLET_URL = "https://chromewebstore.google.com/search/concordium%20wallet";

export function VerifyAuthor() {
  const [step, setStep] = useState<Step>({ kind: "start" });
  const [name, setName] = useState("");

  async function provider() {
    const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
    try {
      return await detectConcordiumProvider(2000);
    } catch {
      throw new Error("No Concordium Wallet found in this browser. Install the extension, then reload this page.");
    }
  }

  async function connect() {
    setStep({ kind: "busy", label: "Waiting for your wallet…" });
    try {
      const p = await provider();
      const accounts = await p.requestAccounts();
      const wallet = (await p.getMostRecentlySelectedAccount()) ?? accounts[0];
      if (!wallet) throw new Error("No account was connected.");
      setStep({ kind: "connected", wallet });
    } catch (e) {
      setStep({ kind: "error", message: (e as Error).message || "The wallet didn't connect." });
    }
  }

  async function verify(wallet: string) {
    setStep({ kind: "busy", label: "Asking Margin for a one-time challenge…" });
    try {
      const c = await requestChallenge(wallet);
      if (!c.ok) throw new Error(c.message);
      setStep({ kind: "busy", label: "Approve the proof in your wallet…" });
      const p = await provider();
      const presentation = await p.requestVerifiablePresentation(c.data.challenge, c.data.statements as never);
      setStep({ kind: "busy", label: "Margin is checking the proof on Concordium…" });
      const r = await submitProof(wallet, presentation.toString(), name);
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
      const msg = (e as Error).message || "The proof wasn't completed.";
      setStep({ kind: "error", message: msg, wallet });
    }
  }

  if (step.kind === "done") {
    const config = JSON.stringify(
      { mcpServers: { margin: { command: "npx", args: ["-y", "margin402-mcp"], env: { MARGIN_AUTHOR_KEY: step.key } } } },
      null,
      2,
    );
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
          <h3 className="font-display text-2xl font-medium">Your publishing key</h3>
          <p className="mt-2 text-grey">
            Shown once. It lets Claude publish under your name, so keep it private. Verifying again gives you a new one and
            retires this one.
          </p>
          <div className="mt-4">
            <CopyCommand command={step.key} tone="soft" />
          </div>
        </div>

        <div>
          <h3 className="font-display text-2xl font-medium">Add it to Claude</h3>
          <p className="mt-2 text-grey">Put this in your Claude MCP settings, then ask Claude to publish an article on Margin.</p>
          <pre className="mt-4 overflow-x-auto rounded-3xl bg-soft p-6 font-mono text-[13px] leading-relaxed">{config}</pre>
        </div>

        <Link href={`/author?id=${step.authorId}`} className="inline-flex rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700">
          Open your dashboard →
        </Link>
      </div>
    );
  }

  const wallet = step.kind === "connected" ? step.wallet : step.kind === "error" ? step.wallet : undefined;
  const busy = step.kind === "busy";

  return (
    <div className="max-w-2xl">
      <ol className="space-y-8">
        <li className="flex gap-5">
          <Num n={1} done={!!wallet} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-medium">Connect your payout account</h2>
            <p className="mt-1 text-grey">
              Choose the account in the Concordium Wallet (testnet) that should receive your earnings.
            </p>
            {wallet ? (
              <p className="mt-3 font-mono text-sm">{wallet}</p>
            ) : (
              <button
                type="button"
                onClick={connect}
                disabled={busy}
                className="mt-4 rounded-full bg-red px-5 py-3 text-sm font-medium text-paper hover:bg-red-700 disabled:opacity-60"
              >
                Connect Concordium Wallet
              </button>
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
            {/No Concordium Wallet/.test(step.message) && (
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
