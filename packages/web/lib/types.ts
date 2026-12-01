export type Licence = "summarise-only" | "quote-with-credit" | "full-use";

export interface Author {
  id: number;
  name: string;
  wallet: string;
  verified: boolean;
  joinedAt: string;
}

export interface Agent {
  /** Agent Registry ID */
  id: number;
  name: string;
  description: string;
  wallet: string;
  /** Carries the Verified by Concordium badge */
  badge: boolean;
  /** The badge string (CIS-2 token address of the agent NFT), when known */
  badgeAddress?: string | null;
  /** The human behind the agent verified with Concordium ID */
  ownerVerified: boolean;
  registeredAt: string;
  /** Spending limits from the agent's MCP config, in CCD */
  maxPerArticle: number;
  dailyLimit: number;
}

export interface Article {
  id: number;
  title: string;
  authorId: number;
  /** Price per read, in CCD */
  price: number;
  licence: Licence;
  publishedAt: string;
  words: number;
  readMinutes: number;
  preview: string[];
}

export interface Sale {
  id: string;
  articleId: number;
  agentId: number;
  authorId: number;
  /** Amount paid, in CCD */
  amount: number;
  txHash: string;
  time: string;
}

export type SaleWithAgent = Sale & { agent: Agent };

export interface SaleView {
  sale: Sale;
  article: Article;
  agent: Agent;
  author: Author;
}

export interface ArticleView {
  article: Article;
  author: Author;
  reads: number;
  earned: number;
}

export interface ArticleDetail extends ArticleView {
  sales: SaleWithAgent[];
}

export type ActivityItem =
  | { kind: "sale"; time: string; sale: Sale; agent: Agent; article: Article }
  | { kind: "published"; time: string; article: Article };

export interface AuthorDashboard {
  author: Author;
  total: number;
  articles: { article: Article; sales: SaleWithAgent[]; earned: number }[];
  buyers: { agent: Agent; reads: number; spent: number; lastRead: string }[];
  activity: ActivityItem[];
}

export interface AgentDashboard {
  agent: Agent;
  total: number;
  spentToday: number;
  purchases: { sale: Sale; article: Article; author: Author }[];
}
