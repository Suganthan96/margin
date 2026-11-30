import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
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

// Concordium account addresses are base58, 50 characters, starting with 3 or 4.
const isAddress = (s: unknown): s is string => typeof s === "string" && /^[34][1-9A-HJ-NP-Za-km-z]{49}$/.test(s);

app.get("/health", (_req, res) => {
  res.json({ ok: true, network: "concordium-testnet" });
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

app.get("/articles/:id/content", (req, res) => {
  const n = id(req);
  const art = n && store.getArticleBody(n);
  if (!art) return notFound(res, "article");
  // Next step: the badge check and x402 payment sit in front of this.
  res.status(402).json({
    error: "payment_required",
    message: "Payments are not switched on yet.",
    price: art.price,
    payTo: store.getAuthor(art.authorId)!.wallet,
  });
});

// ---------- publishing (used by the MCP package) ----------

app.post("/articles", (req, res) => {
  const { title, body, price, licence, authorWallet } = req.body ?? {};
  if (typeof title !== "string" || title.trim().length < 3 || title.length > 200) return bad(res, "title must be 3–200 characters");
  if (typeof body !== "string" || body.trim().length < 50) return bad(res, "body must be at least 50 characters");
  if (typeof price !== "number" || !(price > 0) || price > 100) return bad(res, "price must be a number between 0 and 100 CCD");
  if (!store.LICENCES.includes(licence)) return bad(res, `licence must be one of ${store.LICENCES.join(", ")}`);
  if (!isAddress(authorWallet)) return bad(res, "authorWallet must be a Concordium account address");

  // Next step: require the author's Concordium ID proof before publishing.
  const author = store.upsertAuthor(authorWallet);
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
