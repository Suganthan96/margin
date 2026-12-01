/**
 * Data access for the web app.
 * With MARGIN_API_URL set, every call goes to the Margin API.
 * Without it, the same shapes are built from the example data.
 */
import * as ex from "./example-data";
import type {
  ActivityItem,
  Agent,
  AgentDashboard,
  ArticleDetail,
  ArticleView,
  Author,
  AuthorDashboard,
  SaleView,
} from "./types";

const API = process.env.MARGIN_API_URL?.replace(/\/$/, "");

export const usingExampleData = !API;

async function get<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API}${path}`, { next: { revalidate: 5 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Margin API ${path} returned ${res.status}`);
  return (await res.json()) as T;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const sum = (xs: number[]) => round(xs.reduce((t, x) => t + x, 0));
const newest = <T extends { time: string }>(a: T, b: T) => b.time.localeCompare(a.time);
const findAuthor = (id: number) => ex.authors.find((a) => a.id === id) as Author;
const findAgent = (id: number) => ex.agents.find((a) => a.id === id) as Agent;
const findArticle = (id: number) => ex.articles.find((a) => a.id === id)!;

function articleView(id: number): ArticleView | null {
  const article = ex.articles.find((a) => a.id === id);
  if (!article) return null;
  const sales = ex.sales.filter((s) => s.articleId === id);
  return { article, author: findAuthor(article.authorId), reads: sales.length, earned: sum(sales.map((s) => s.amount)) };
}

export async function listArticles(): Promise<ArticleView[]> {
  if (API) return (await get<ArticleView[]>("/articles")) ?? [];
  return [...ex.articles]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .map((a) => articleView(a.id)!);
}

export async function getArticle(id: number): Promise<ArticleDetail | null> {
  if (API) return get<ArticleDetail>(`/articles/${id}`);
  const view = articleView(id);
  if (!view) return null;
  const sales = ex.sales
    .filter((s) => s.articleId === id)
    .sort(newest)
    .map((s) => ({ ...s, agent: findAgent(s.agentId) }));
  return { ...view, sales };
}

export async function recentSales(limit = 5): Promise<SaleView[]> {
  if (API) return (await get<SaleView[]>(`/sales/recent?limit=${limit}`)) ?? [];
  return [...ex.sales]
    .sort(newest)
    .slice(0, limit)
    .map((sale) => ({
      sale,
      article: findArticle(sale.articleId),
      agent: findAgent(sale.agentId),
      author: findAuthor(sale.authorId),
    }));
}

export async function getAuthorDashboard(id: number): Promise<AuthorDashboard | null> {
  if (API) return get<AuthorDashboard>(`/authors/${id}/dashboard`);
  const author = ex.authors.find((a) => a.id === id);
  if (!author) return null;

  const mine = ex.articles.filter((a) => a.authorId === id);
  const mySales = ex.sales.filter((s) => s.authorId === id).sort(newest);

  const articles = mine
    .map((article) => {
      const sales = mySales.filter((s) => s.articleId === article.id).map((s) => ({ ...s, agent: findAgent(s.agentId) }));
      return { article, sales, earned: sum(sales.map((s) => s.amount)) };
    })
    .sort((a, b) => b.earned - a.earned);

  const buyers = [...new Set(mySales.map((s) => s.agentId))].map((agentId) => {
    const theirs = mySales.filter((s) => s.agentId === agentId);
    return { agent: findAgent(agentId), reads: theirs.length, spent: sum(theirs.map((s) => s.amount)), lastRead: theirs[0].time };
  });

  const activity: ActivityItem[] = [
    ...mySales.map((sale) => ({
      kind: "sale" as const,
      time: sale.time,
      sale,
      agent: findAgent(sale.agentId),
      article: findArticle(sale.articleId),
    })),
    ...mine.map((article) => ({ kind: "published" as const, time: article.publishedAt, article })),
  ].sort(newest);

  return { author, total: sum(articles.map((a) => a.earned)), articles, buyers, activity };
}

export async function getAgentDashboard(id: number): Promise<AgentDashboard | null> {
  if (API) return get<AgentDashboard>(`/agents/${id}/dashboard`);
  const agent = ex.agents.find((a) => a.id === id);
  if (!agent) return null;
  const purchases = ex.sales
    .filter((s) => s.agentId === id)
    .sort(newest)
    .map((sale) => ({ sale, article: findArticle(sale.articleId), author: findAuthor(sale.authorId) }));
  const dayAgo = Date.now() - 24 * 60 * 60_000;
  return {
    agent,
    total: sum(purchases.map((p) => p.sale.amount)),
    spentToday: sum(purchases.filter((p) => Date.parse(p.sale.time) > dayAgo).map((p) => p.sale.amount)),
    purchases,
  };
}

/** Whose dashboard /author shows until wallet login exists. */
export const DEMO_AUTHOR_ID = usingExampleData ? ex.DEMO_AUTHOR_ID : Number(process.env.MARGIN_AUTHOR_ID ?? 1);

export type AuditEntry = SaleView & { receiptUrl: string | null };

/** Every sale, newest first, with the link to its signed licence receipt. */
export async function getAudit(limit = 200): Promise<AuditEntry[]> {
  if (API) return (await get<AuditEntry[]>(`/audit?limit=${limit}`)) ?? [];
  return (await recentSales(limit)).map((x) => ({ ...x, receiptUrl: null }));
}

/** Where receipts can be verified (the public API), when running against the live API. */
export const receiptVerifyUrl = API ? `${API}/receipts/verify` : null;
