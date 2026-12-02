import { createHash, randomBytes } from "node:crypto";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import { AgentRejected, verifyAgent } from "./agents.ts";
import { isAddress, signedByAccount } from "./concordium.ts";
import { NotVerified, checkKeySignature, newChallenge, newKeyMessage, verifyAuthor } from "./identity.ts";
import { EXPLORER_TX, facilitator, payerOf, requirementsFor, sponsorAddress, verifyAndSettle } from "./payments.ts";
import { db } from "./db.ts";
import { SponsorRefused, sponsorRegistryCall } from "./sponsor.ts";
import { receiptFor, verifyReceipt } from "./receipts.ts";
import * as store from "./store.ts";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const id = (req: Request) => {
  const n = Number(req.params.id);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const notFound = (res: Response, what: string) => res.status(404).json({ error: "not_found", message: `${what} not found` });
const bad = (res: Response, message: string) => res.status(400).json({ error: "bad_request", message });

/** Where this API is reachable from the internet; agent cards must be fetchable by anyone. */
const publicUrl = (process.env.MARGIN_PUBLIC_URL ?? `http://localhost:${Number(process.env.PORT) || 4000}`).replace(/\/$/, "");

app.get("/health", (_req, res) => {
  res.json({ ok: true, network: "concordium-testnet", publicUrl, payments: Boolean(facilitator), sponsor: facilitator ? sponsorAddress : null });
});

/** Margin pays the gas for agent registration calls (see sponsor.ts for exactly what it will co-sign). */
app.post("/sponsor/registry", async (req, res, next) => {
  try {
    res.status(201).json(await sponsorRegistryCall(req.body?.transaction));
  } catch (e) {
    if (e instanceof SponsorRefused) return res.status(403).json({ error: "not_sponsored", message: e.message });
    next(e);
  }
});

// ---------- Agent Cards (hosted for buyer agents) ----------

/** The exact text a card owner signs to upload a card. */
export const cardUploadMessage = (path: string, sha: string) => `margin-agent-card:${path}:${sha}`;

app.post("/agent-cards", async (req, res, next) => {
  try {
    const { owner, version, card, signature } = req.body ?? {};
    if (!isAddress(owner)) return bad(res, "owner must be a Concordium account address");
    if (!Number.isInteger(version) || version < 1 || version > 99) return bad(res, "version must be 1–99");
    if (typeof card !== "string" || card.length > 64_000) return bad(res, "card must be a JSON string under 64 KB");
    try {
      JSON.parse(card);
    } catch {
      return bad(res, "card is not valid JSON");
    }
    const path = `${owner}/card-${version}.json`;
    const sha = createHash("sha256").update(card).digest("hex");

    // Only the account's own key may publish under its address.
    if (typeof signature !== "string" || !(await signedByAccount(owner, cardUploadMessage(path, sha), signature))) {
      return res.status(403).json({ error: "forbidden", message: "signature is not from this account's key" });
    }

    const existing = db.prepare("SELECT sha256 FROM agent_cards WHERE path = ?").get(path) as { sha256: string } | undefined;
    if (existing && existing.sha256 !== sha) {
      return res.status(409).json({ error: "conflict", message: `${path} already holds a different card; use a new version` });
    }
    if (!existing) {
      db.prepare("INSERT INTO agent_cards (path, owner, body, sha256, created_at) VALUES (?, ?, ?, ?, ?)").run(
        path,
        owner,
        card,
        sha,
        new Date().toISOString(),
      );
    }
    res.status(existing ? 200 : 201).json({ url: `${publicUrl}/agent-cards/${path}`, sha256: sha });
  } catch (e) {
    next(e);
  }
});

app.get("/agent-cards/:owner/:file", (req, res) => {
  const row = db.prepare("SELECT body FROM agent_cards WHERE path = ?").get(`${req.params.owner}/${req.params.file}`) as
    | { body: string }
    | undefined;
  if (!row) return notFound(res, "card");
  // Served byte-for-byte: verifiers hash exactly this body. Immutable, so it can be cached forever.
  res.set("cache-control", "public, max-age=31536000, immutable").type("application/json").send(row.body);
});

// ---------- public reads (used by the website) ----------

app.get("/articles", (_req, res) => {
  res.json(store.listArticles());
});

app.get("/articles/:id", (req, res) => {
  const n = id(req);
  const view = n && store.getArticle(n);
  if (!view) return notFound(res, "article");
  res.json(view);
});

app.get("/sales/recent", (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 5));
  res.json(store.recentSales(limit));
});

app.get("/authors/:id/dashboard", (req, res) => {
  const n = id(req);
  const data = n && store.authorDashboard(n);
  if (!data) return notFound(res, "author");
  res.json(data);
});

app.get("/agents/:id/dashboard", (req, res) => {
  const n = id(req);
  const data = n && store.agentDashboard(n);
  if (!data) return notFound(res, "agent");
  res.json(data);
});

// ---------- full text: paid ----------

/**
 * The full article, for verified agents only, paid per read with x402.
 *   1. The agent names itself:  X-Margin-Agent: <Agent Registry id>
 *   2. Margin checks its Verified by Concordium badge.
 *   3. Without payment → 402 + PAYMENT-REQUIRED (price, author's wallet as payTo, Margin as fee payer).
 *   4. With PAYMENT-SIGNATURE → the payer must be the agent's own account; then verify, sponsor, settle.
 *   5. 200 + the article + PAYMENT-RESPONSE (the on-chain transaction).
 */
app.get("/articles/:id/content", async (req, res, next) => {
  try {
    const n = id(req);
    const art = n && store.getArticleBody(n);
    if (!art) return notFound(res, "article");
    const author = store.getAuthor(art.authorId)!;

    const agentId = Number(req.get("x-margin-agent"));
    if (!Number.isInteger(agentId) || agentId < 0) {
      return res.status(401).json({
        error: "agent_required",
        message: "Full articles are sold to registered agents. Send X-Margin-Agent: <your Agent Registry id>.",
      });
    }
    let agent;
    try {
      agent = await verifyAgent(agentId);
    } catch (e) {
      if (e instanceof AgentRejected) return res.status(403).json({ error: "agent_not_verified", message: e.message });
      throw e;
    }

    const requirements = requirementsFor(art.price, author.wallet);
    const paymentRequired = {
      x402Version: 2,
      resource: { url: `${publicUrl}/articles/${art.id}/content`, description: art.title, mimeType: "application/json" },
      accepts: [requirements],
    };

    const header = req.get("payment-signature");
    if (!header) {
      res.set("PAYMENT-REQUIRED", encodePaymentRequiredHeader(paymentRequired as never));
      return res.status(402).json({ ...paymentRequired, error: "payment_required" });
    }

    let payment;
    try {
      payment = decodePaymentSignatureHeader(header);
    } catch {
      return bad(res, "PAYMENT-SIGNATURE header is not a valid x402 payment");
    }
    // The money must come from the agent itself, not from some other wallet using its badge.
    const payer = payerOf(payment);
    if (!agent.payers.includes(payer)) {
      return res.status(403).json({
        error: "payer_not_agent",
        message: `Payment is signed by ${payer}, but agent #${agent.id} pays from ${agent.payers.join(" or ")}.`,
      });
    }

    const result = await verifyAndSettle(payment, requirements);
    if (!result.ok) {
      res.set("PAYMENT-REQUIRED", encodePaymentRequiredHeader({ ...paymentRequired, error: result.reason } as never));
      return res.status(402).json({ ...paymentRequired, error: result.reason });
    }
    const txHash = result.settled.transaction;

    store.upsertAgent({
      id: agent.id,
      badge: agent.badge,
      name: agent.name,
      description: agent.description,
      wallet: payer,
      badgeValid: true,
      ownerVerified: true, // every Concordium account is created from a verified identity
    });
    store.recordSale({ articleId: art.id, agentId: agent.id, amount: art.price, txHash });

    res.set("PAYMENT-RESPONSE", encodePaymentResponseHeader(result.settled));
    const receipt = receiptFor(txHash);
    res.json({
      receipt,
      article: { id: art.id, title: art.title, licence: art.licence, words: art.words, body: art.body },
      author: { id: author.id, name: author.name, wallet: author.wallet },
      payment: { amount: art.price, asset: "CCD", txHash, explorer: `${EXPLORER_TX}${txHash}`, feePaidBy: "Margin" },
    });
  } catch (e) {
    next(e);
  }
});

// ---------- publishing (used by the MCP package) ----------

// ---------- Licence receipts and audit log ----------

/** The signed licence receipt for a sale, by its payment transaction hash. */
app.get("/receipts/:txHash", (req, res) => {
  const r = /^[0-9a-f]{64}$/i.test(req.params.txHash) ? receiptFor(req.params.txHash.toLowerCase()) : null;
  if (!r) return notFound(res, "receipt");
  res.json(r);
});

/** Anyone can check a receipt an agent shows them. */
app.post("/receipts/verify", async (req, res, next) => {
  try {
    const { receipt, signature } = req.body ?? {};
    if (!receipt || typeof signature !== "string") return bad(res, "send { receipt, signature }");
    res.json(await verifyReceipt(receipt, signature));
  } catch (e) {
    next(e);
  }
});

/** Every sale, newest first: who bought what, under which licence, with which payment. */
app.get("/audit", (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  res.json(store.recentSales(limit).map((x) => ({ ...x, receiptUrl: `${publicUrl}/receipts/${x.sale.txHash}` })));
});

// ---------- Author verification (Concordium identity, zero-knowledge) ----------

const keyHash = (k: string) => createHash("sha256").update(k).digest("hex");

/** Step 1: the website asks for a one-time challenge and the statement to prove. */
app.post("/authors/verify/challenge", (req, res) => {
  const { wallet } = req.body ?? {};
  if (!isAddress(wallet)) return bad(res, "wallet must be a Concordium account address");
  res.json(newChallenge(wallet));
});

/**
 * Step 2: the wallet's proof comes back. On success the author is verified and gets a
 * publishing key, shown once. Only its hash is stored.
 */
app.post("/authors/verify", async (req, res, next) => {
  try {
    const { wallet, presentation, name } = req.body ?? {};
    if (!isAddress(wallet)) return bad(res, "wallet must be a Concordium account address");
    if (typeof presentation !== "string") return bad(res, "presentation must be the wallet's proof, as a JSON string");
    if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.length > 60)) {
      return bad(res, "name must be 2–60 characters");
    }
    let proof;
    try {
      proof = await verifyAuthor(wallet, presentation);
    } catch (e) {
      if (e instanceof NotVerified) return res.status(403).json({ error: "not_verified", message: e.message });
      throw e;
    }
    const publishingKey = `mpk_${randomBytes(24).toString("base64url")}`;
    const author = store.markAuthorVerified(store.upsertAuthor(wallet).id, name?.trim() || null, keyHash(publishingKey));
    res.status(201).json({ author, proved: proof.proved, publishingKey });
  } catch (e) {
    next(e);
  }
});

/** Whether an account already belongs to a verified author (public: the dashboard shows the same). */
app.get("/authors/status/:wallet", (req, res) => {
  if (!isAddress(req.params.wallet)) return bad(res, "not a Concordium account address");
  const a = store.findAuthorByWallet(req.params.wallet);
  res.json(a ? { verified: a.verified, authorId: a.id, name: a.name, verifiedAt: a.verifiedAt } : { verified: false });
});

/** Returning author, step 1: a one-time message to sign in the wallet. */
app.post("/authors/key/challenge", (req, res) => {
  const { wallet } = req.body ?? {};
  if (!isAddress(wallet)) return bad(res, "wallet must be a Concordium account address");
  if (!store.findAuthorByWallet(wallet)?.verified) {
    return res.status(403).json({ error: "not_verified", message: "This account isn't a verified author yet. Verify first." });
  }
  res.json({ message: newKeyMessage(wallet) });
});

/** Returning author, step 2: the wallet signature proves control of the verified account; issue a new key. */
app.post("/authors/key", async (req, res, next) => {
  try {
    const { wallet, message, signature } = req.body ?? {};
    if (!isAddress(wallet) || typeof message !== "string" || !signature) return bad(res, "send { wallet, message, signature }");
    const author = store.findAuthorByWallet(wallet);
    if (!author?.verified) return res.status(403).json({ error: "not_verified", message: "This account isn't a verified author yet." });
    try {
      await checkKeySignature(wallet, message, signature);
    } catch (e) {
      if (e instanceof NotVerified) return res.status(403).json({ error: "bad_signature", message: e.message });
      throw e;
    }
    const publishingKey = `mpk_${randomBytes(24).toString("base64url")}`;
    const updated = store.rotatePublishKey(author.id, keyHash(publishingKey));
    res.status(201).json({ author: updated, proved: "already verified with your Concordium identity", publishingKey });
  } catch (e) {
    next(e);
  }
});

/** Publishing needs the key a verified author received; payments go to that author's proven account. */
app.post("/articles", (req, res) => {
  const { title, body, price, licence, authorWallet } = req.body ?? {};
  const key = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const author = key ? store.findAuthorByPublishKey(keyHash(key)) : null;
  if (!author) {
    return res.status(401).json({
      error: "author_not_verified",
      message: "Publishing is for verified authors. Verify with your Concordium Wallet on the Margin website to get a publishing key.",
    });
  }
  if (authorWallet !== undefined && authorWallet !== author.wallet) {
    return res.status(403).json({ error: "wrong_wallet", message: `This key belongs to the author paid at ${author.wallet}.` });
  }
  if (typeof title !== "string" || title.trim().length < 3 || title.length > 200) return bad(res, "title must be 3–200 characters");
  if (typeof body !== "string" || body.trim().length < 50) return bad(res, "body must be at least 50 characters");
  if (typeof price !== "number" || !(price > 0) || price > 100) return bad(res, "price must be a number between 0 and 100 CCD");
  if (!store.LICENCES.includes(licence)) return bad(res, `licence must be one of ${store.LICENCES.join(", ")}`);

  const article = store.publishArticle({ authorId: author.id, title: title.trim(), body: body.trim(), price, licence });
  res.status(201).json({ article, author });
});

app.use((_req, res) => notFound(res, "route"));
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "internal", message: "something went wrong" });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`Margin API on http://localhost:${port}`));
