/**
 * Reads and writes, returning the exact shapes the web app expects
 * (see packages/web/lib/types.ts).
 */
import { db } from "./db.ts";

export type Licence = "summarise-only" | "quote-with-credit" | "full-use";
export const LICENCES: Licence[] = ["summarise-only", "quote-with-credit", "full-use"];

type Row = Record<string, unknown>;
const now = () => new Date().toISOString();
const round = (n: number) => Math.round(n * 1e6) / 1e6;

// ---------- row → API shape ----------

const author = (r: Row) => ({
  id: r.id as number,
  name: (r.name as string | null) || `Author #${r.id}`,
  wallet: r.wallet as string,
  verified: Boolean(r.verified),
  verifiedAt: (r.verified_at as string | null) ?? null,
  joinedAt: r.joined_at as string,
});

const agent = (r: Row) => ({
  id: r.id as number,
  name: r.name as string,
  description: r.description as string,
  wallet: r.wallet as string,
  badge: Boolean(r.badge_valid),
  badgeAddress: (r.badge as string | null) ?? null,
  ownerVerified: Boolean(r.owner_verified),
  registeredAt: r.registered_at as string,
  maxPerArticle: r.max_per_article as number,
  dailyLimit: r.daily_limit as number,
});

function paragraphs(body: string) {
  return body
    .split(/\n\s*\n/)
    .filter((p) => !/^\s*#/.test(p)) // headings aren't preview text
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const article = (r: Row) => {
  const body = r.body as string;
  const words = body.split(/\s+/).filter(Boolean).length;
  return {
    id: r.id as number,
    title: r.title as string,
    authorId: r.author_id as number,
    price: r.price as number,
    licence: r.licence as Licence,
    publishedAt: r.published_at as string,
    words,
    readMinutes: Math.max(1, Math.ceil(words / 230)),
    // The public preview: the first two paragraphs, never the whole article.
    preview: paragraphs(body).slice(0, 2),
  };
};

const sale = (r: Row) => ({
  id: String(r.id),
  articleId: r.article_id as number,
  agentId: r.agent_id as number,
  authorId: r.author_id as number,
  amount: r.amount as number,
  txHash: r.tx_hash as string,
  time: r.time as string,
});

const one = (sql: string, ...p: (string | number | null)[]) => db.prepare(sql).get(...p) as Row | undefined;
const all = (sql: string, ...p: (string | number | null)[]) => db.prepare(sql).all(...p) as Row[];

const getAuthor = (id: number) => { const r = one("SELECT * FROM authors WHERE id = ?", id); return r && author(r); };
const getAgent = (id: number) => { const r = one("SELECT * FROM agents WHERE id = ?", id); return r && agent(r); };
const getArticleRow = (id: number) => one("SELECT * FROM articles WHERE id = ?", id);

// ---------- reads ----------

function articleView(r: Row) {
  const stats = one("SELECT COUNT(*) AS reads, COALESCE(SUM(amount),0) AS earned FROM sales WHERE article_id = ?", r.id as number)!;
  return {
    article: article(r),
    author: getAuthor(r.author_id as number)!,
    reads: stats.reads as number,
    earned: round(stats.earned as number),
  };
}

export function listArticles() {
  return all("SELECT * FROM articles ORDER BY published_at DESC").map(articleView);
}

export function getArticle(id: number) {
  const r = getArticleRow(id);
  if (!r) return null;
  const sales = all("SELECT * FROM sales WHERE article_id = ? ORDER BY time DESC", id).map((s) => ({
    ...sale(s),
    agent: getAgent(s.agent_id as number)!,
  }));
  return { ...articleView(r), sales };
}

/** Full text. Only call after a payment has been settled for this agent. */
export function getArticleBody(id: number) {
  const r = getArticleRow(id);
  return r ? { ...article(r), body: r.body as string } : null;
}

export function recentSales(limit: number) {
  return all("SELECT * FROM sales ORDER BY time DESC LIMIT ?", limit).map((s) => ({
    sale: sale(s),
    article: article(getArticleRow(s.article_id as number)!),
    agent: getAgent(s.agent_id as number)!,
    author: getAuthor(s.author_id as number)!,
  }));
}

export function authorDashboard(id: number) {
  const a = getAuthor(id);
  if (!a) return null;

  const mySales = all("SELECT * FROM sales WHERE author_id = ? ORDER BY time DESC", id).map(sale);
  const mine = all("SELECT * FROM articles WHERE author_id = ?", id).map(article);

  const articles = mine
    .map((art) => {
      const sales = mySales.filter((s) => s.articleId === art.id).map((s) => ({ ...s, agent: getAgent(s.agentId)! }));
      return { article: art, sales, earned: round(sales.reduce((t, s) => t + s.amount, 0)) };
    })
    .sort((x, y) => y.earned - x.earned);

  const buyers = [...new Set(mySales.map((s) => s.agentId))].map((agentId) => {
    const theirs = mySales.filter((s) => s.agentId === agentId);
    return {
      agent: getAgent(agentId)!,
      reads: theirs.length,
      spent: round(theirs.reduce((t, s) => t + s.amount, 0)),
      lastRead: theirs[0].time,
    };
  });

  const activity = [
    ...mySales.map((s) => ({
      kind: "sale" as const,
      time: s.time,
      sale: s,
      agent: getAgent(s.agentId)!,
      article: mine.find((m) => m.id === s.articleId)!,
    })),
    ...mine.map((art) => ({ kind: "published" as const, time: art.publishedAt, article: art })),
  ].sort((x, y) => y.time.localeCompare(x.time));

  return { author: a, total: round(articles.reduce((t, x) => t + x.earned, 0)), articles, buyers, activity };
}

export function agentDashboard(id: number) {
  const ag = getAgent(id);
  if (!ag) return null;
  const purchases = all("SELECT * FROM sales WHERE agent_id = ? ORDER BY time DESC", id).map((s) => ({
    sale: sale(s),
    article: article(getArticleRow(s.article_id as number)!),
    author: getAuthor(s.author_id as number)!,
  }));
  return {
    agent: ag,
    total: round(purchases.reduce((t, p) => t + p.sale.amount, 0)),
    spentToday: spentSince(id, Date.now() - 24 * 60 * 60_000),
    purchases,
  };
}

export function spentSince(agentId: number, since: number) {
  const r = one("SELECT COALESCE(SUM(amount),0) AS s FROM sales WHERE agent_id = ? AND time > ?", agentId, new Date(since).toISOString())!;
  return round(r.s as number);
}

export function findAuthorByWallet(wallet: string) {
  const r = one("SELECT * FROM authors WHERE wallet = ?", wallet);
  return r && author(r);
}

export { getAgent, getAuthor };

// ---------- writes ----------

export function upsertAuthor(wallet: string) {
  db.prepare("INSERT INTO authors (wallet, joined_at) VALUES (?, ?) ON CONFLICT(wallet) DO NOTHING").run(wallet, now());
  return findAuthorByWallet(wallet)!;
}

/** After a successful identity proof. Re-verifying replaces the publishing key. */
export function markAuthorVerified(id: number, name: string | null, publishKeyHash: string) {
  db.prepare("UPDATE authors SET verified = 1, verified_at = ?, name = COALESCE(?, name), publish_key_hash = ? WHERE id = ?").run(
    now(),
    name,
    publishKeyHash,
    id,
  );
  return getAuthor(id)!;
}

/** A new publishing key for an already-verified author; the old one stops working. */
export function rotatePublishKey(id: number, publishKeyHash: string) {
  db.prepare("UPDATE authors SET publish_key_hash = ? WHERE id = ? AND verified = 1").run(publishKeyHash, id);
  return getAuthor(id)!;
}

export function findAuthorByPublishKey(hash: string) {
  const r = one("SELECT * FROM authors WHERE publish_key_hash = ? AND verified = 1", hash);
  return r && author(r);
}

export function publishArticle(input: { authorId: number; title: string; body: string; price: number; licence: Licence }) {
  const res = db
    .prepare("INSERT INTO articles (author_id, title, body, price, licence, published_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(input.authorId, input.title, input.body, input.price, input.licence, now());
  return article(getArticleRow(Number(res.lastInsertRowid))!);
}

/** Saves the result of a badge check against the Agent Registry. */
export function upsertAgent(a: {
  id: number;
  badge: string | null;
  name: string;
  description: string;
  wallet: string;
  badgeValid: boolean;
  ownerVerified: boolean;
}) {
  db.prepare(
    `INSERT INTO agents (id, badge, name, description, wallet, badge_valid, owner_verified, registered_at, checked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET badge = excluded.badge, name = excluded.name, description = excluded.description,
       wallet = excluded.wallet, badge_valid = excluded.badge_valid, owner_verified = excluded.owner_verified,
       checked_at = excluded.checked_at`,
  ).run(a.id, a.badge, a.name, a.description, a.wallet, a.badgeValid ? 1 : 0, a.ownerVerified ? 1 : 0, now(), now());
  return getAgent(a.id)!;
}

export function setAgentLimits(id: number, maxPerArticle: number, dailyLimit: number) {
  db.prepare("UPDATE agents SET max_per_article = ?, daily_limit = ? WHERE id = ?").run(maxPerArticle, dailyLimit, id);
}

/** Records a settled payment. The tx hash is unique, so a payment can't be counted twice. */
export function recordSale(s: { articleId: number; agentId: number; amount: number; txHash: string }) {
  const art = getArticleRow(s.articleId);
  if (!art) throw new Error(`article ${s.articleId} not found`);
  db.prepare("INSERT INTO sales (article_id, agent_id, author_id, amount, tx_hash, time) VALUES (?, ?, ?, ?, ?, ?)").run(
    s.articleId,
    s.agentId,
    art.author_id as number,
    s.amount,
    s.txHash,
    now(),
  );
}
