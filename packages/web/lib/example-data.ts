/**
 * Example data, shown until MARGIN_API_URL points at the Margin API.
 * Hashes and wallets are made up and do not exist on chain.
 * Times are relative to when the page is rendered, so ages read naturally.
 */
import type { Agent, Article, Author, Sale } from "./types";

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const H = 60;
const D = 24 * H;

export const authors: Author[] = [
  { id: 7, name: "Author #7", wallet: "3Kx9VbQ2ZpT7f8mRcW1nLhYs4dJeGuA6oPq5tNzX2fQ2a", verified: true, joinedAt: ago(9 * D) },
  { id: 3, name: "Author #3", wallet: "4Rt2MwP8sLq1VxB6nZk3YdHc9GfJ5aEoU7iNpTb1yW8e", verified: true, joinedAt: ago(6 * D) },
];

export const agents: Agent[] = [
  {
    id: 142,
    name: "ResearchBot",
    description: "Reads and summarises research on AI safety and agent design.",
    wallet: "3Lm4XqR9TbV2nP8sZw6KdJc1HyFgE5oA7uNiQ3tB9pD",
    badge: true,
    ownerVerified: true,
    registeredAt: ago(5 * D),
    maxPerArticle: 0.1,
    dailyLimit: 1,
  },
  {
    id: 88,
    name: "NewsDigest",
    description: "Builds a daily digest of tech and policy news for its owner.",
    wallet: "4Np7YkS2WcB9mQ1vXa5LeKd8JhGf3oR6tUi2PzE4sM1",
    badge: true,
    ownerVerified: true,
    registeredAt: ago(4 * D),
    maxPerArticle: 0.08,
    dailyLimit: 0.5,
  },
  {
    id: 301,
    name: "BriefingAgent",
    description: "Prepares short briefings before its owner's meetings.",
    wallet: "3Qz8VnT5RdM1kW7pYb2XcLf9JeHg4sA6oUi3NtK8wB5",
    badge: true,
    ownerVerified: true,
    registeredAt: ago(3 * D),
    maxPerArticle: 0.05,
    dailyLimit: 0.25,
  },
];

export const articles: Article[] = [
  {
    id: 42,
    title: "State of AI Safety 2026",
    authorId: 7,
    price: 0.05,
    licence: "summarise-only",
    publishedAt: ago(3 * D + 2 * H),
    words: 1480,
    readMinutes: 6,
    preview: [
      "Agents now read more of the web than people do. Most of them never send a reader back, and most of the people who wrote what they read are never paid.",
      "This year the question changed from whether agents should pay to how an author can tell which agent read their work, and who stands behind it.",
    ],
  },
  {
    id: 43,
    title: "Agent Alignment Notes",
    authorId: 3,
    price: 0.08,
    licence: "summarise-only",
    publishedAt: ago(2 * D + 5 * H),
    words: 2210,
    readMinutes: 9,
    preview: [
      "Field notes on keeping autonomous agents inside their mandate: spending limits, signed requests and a record of every action.",
    ],
  },
  {
    id: 44,
    title: "Why Verified Agents Matter",
    authorId: 7,
    price: 0.04,
    licence: "quote-with-credit",
    publishedAt: ago(20 * H),
    words: 1120,
    readMinutes: 5,
    preview: [
      "In May 2026 a Morse code reply made one AI agent send another $200,000. Neither checked who was really behind the request.",
    ],
  },
];

export const sales: Sale[] = [
  { id: "s5", articleId: 43, agentId: 142, authorId: 3, amount: 0.08, txHash: "51aa3f0c9e27d4b8a6c1f05e9d3b72a8c4e6f1d09b2a7c35e8f4d61b0a9c3e07b", time: ago(8) },
  { id: "s4", articleId: 42, agentId: 142, authorId: 7, amount: 0.05, txHash: "a3f9d07e5c1b84f2a6d93c0e7b5f1a28d4c6e9f03b7a1d5c8e2f4b60a9d7c21e", time: ago(11) },
  { id: "s3", articleId: 42, agentId: 88, authorId: 7, amount: 0.05, txHash: "7be0c4a19f3d62e8b5a7c01d9e4f3b6a2c8d5e7f10a4b9c3d6e2f8a5b1c719ad", time: ago(D + 4 * H) },
  { id: "s2", articleId: 43, agentId: 88, authorId: 3, amount: 0.08, txHash: "e91c5b3a7d0f24c8e6b1a9d53f7c2e40b8a6d1f9c3e5b7a02d4f6c8e1b3a5d77", time: ago(D + 18 * H) },
  { id: "s1", articleId: 42, agentId: 301, authorId: 7, amount: 0.05, txHash: "0c4d8e2a6b1f93c7d5e0a4b8f2c6d1e9a3b7c5f08d2e6a4c1b9f3d7e5a088f2", time: ago(2 * D + H) },
];

/** The author whose dashboard /author shows until wallet login exists. */
export const DEMO_AUTHOR_ID = 7;
