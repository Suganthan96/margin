import { readFileSync } from "node:fs";
/**
 * The MCP server Claude talks to over stdio.
 * Never write to stdout here except through the transport: stdout is the protocol channel.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { config } from "./config.js";
import { NotBought, buy, spentToday } from "./pay.js";
import { ensureRegistered, loadAgent } from "./register.js";
import { checkOnChain, isAddress, loadWallet } from "./wallet.js";

/** This package's own version, as published on npm. */
const VERSION: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

const text = (s: string) => ({ content: [{ type: "text" as const, text: s }] });
const fail = (s: string) => ({ content: [{ type: "text" as const, text: s }], isError: true });

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${config.apiUrl}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { message?: string }).message ?? `Margin API returned ${res.status}`);
  return body as T;
}

function agentLine(address: string) {
  const a = loadAgent(address);
  if (a?.step === "done") return `#${a.tokenId} ${a.name} · badge ${a.badge} ✓`;
  if (a) return `registration in progress (${a.step}); it finishes on the next purchase`;
  return "not registered yet; registers automatically on the first purchase";
}

type ArticleView = {
  article: { id: number; title: string; price: number; licence: string; words: number; preview: string[]; publishedAt: string };
  author: { id: number; name: string; verified: boolean };
  reads: number;
};

export async function startServer() {
  const server = new McpServer({ name: "margin", version: VERSION });

  server.registerTool(
    "search_articles",
    {
      title: "Search Margin articles",
      description:
        "Search articles for sale on Margin, written by verified human authors. Returns id, title, author, price per read (CCD) and licence. Use buy_article to read one in full.",
      inputSchema: { query: z.string().optional().describe("Words to look for in the title or preview. Omit to list everything.") },
    },
    async ({ query }) => {
      const all = await api<ArticleView[]>("/articles");
      const q = query?.toLowerCase().trim();
      const hits = q
        ? all.filter((v) => `${v.article.title} ${v.article.preview.join(" ")}`.toLowerCase().includes(q))
        : all;
      if (!hits.length) return text(q ? `No articles match "${query}".` : "No articles on Margin yet.");
      const lines = hits.map(
        (v) =>
          `#${v.article.id} · ${v.article.title} · ${v.author.name}${v.author.verified ? " ✓" : ""} · ${v.article.price} CCD · ${v.article.licence} · ${v.article.words} words · ${v.reads} reads`,
      );
      return text(`${hits.length} article(s):\n${lines.join("\n")}\n\nYour limit: ${config.maxPrice} CCD per article.`);
    },
  );

  server.registerTool(
    "get_article_preview",
    {
      title: "Preview a Margin article",
      description: "Free preview of one article: title, author, price, licence and the opening paragraphs.",
      inputSchema: { id: z.number().int().positive().describe("Article id, e.g. 42") },
    },
    async ({ id }) => {
      try {
        const v = await api<ArticleView>(`/articles/${id}`);
        return text(
          `${v.article.title}\nby ${v.author.name}${v.author.verified ? " (verified human)" : ""}\n` +
            `${v.article.price} CCD per read · ${v.article.licence} · ${v.article.words} words\n\n` +
            `${v.article.preview.join("\n\n")}\n\n[Preview ends. buy_article(${id}) for the full text.]`,
        );
      } catch (e) {
        return fail((e as Error).message);
      }
    },
  );

  server.registerTool(
    "buy_article",
    {
      title: "Buy a Margin article",
      description:
        "Pay the author for one read and get the full text. Payment goes straight to the author's wallet, signed locally with your buyer key; the network fee is sponsored. Refuses anything above your per-article limit.",
      inputSchema: { id: z.number().int().positive().describe("Article id to buy") },
    },
    async ({ id }) => {
      const wallet = loadWallet();
      if (!wallet) return fail("No buyer wallet yet. Run `npx margin402-mcp setup` in a terminal first.");
      let v: ArticleView;
      try {
        v = await api<ArticleView>(`/articles/${id}`);
      } catch (e) {
        return fail((e as Error).message);
      }
      if (v.article.price > config.maxPrice) {
        return fail(`Not bought: ${v.article.price} CCD is above your limit of ${config.maxPrice} CCD per article.`);
      }

      // First purchase: register this wallet as an agent so it carries the Verified by Concordium badge.
      const steps: string[] = [];
      let agent;
      try {
        const before = loadAgent(wallet.address);
        agent = await ensureRegistered(wallet, { log: (l) => steps.push(l) });
        if (before?.step !== "done") steps.unshift("First purchase: registering your agent in the Concordium Agent Registry.");
      } catch (e) {
        return fail(
          [...steps, `Registration stopped: ${(e as Error).message}`, "Call buy_article again to continue from here."].join("\n"),
        );
      }

      try {
        const p = await buy(wallet, id, agent.tokenId!);
        return text(
          [
            ...steps,
            `Bought "${p.article.title}" by ${p.author.name} for ${p.payment.amount} CCD (paid straight to the author; fee sponsored by Margin).`,
            `Transaction: ${p.payment.explorer}`,
            `Licence: ${p.article.licence}. Respect it when you use this text.`,
            p.receipt
              ? `Signed licence receipt: ${config.apiUrl}/receipts/${p.payment.txHash} (saved to ~/.margin/receipts/)`
              : "",
            "",
            p.article.body,
          ].join("\n"),
        );
      } catch (e) {
        const msg = e instanceof NotBought ? `Not bought: ${e.message}` : `Purchase failed: ${(e as Error).message}`;
        return fail([...steps, msg].join("\n"));
      }
    },
  );

  server.registerTool(
    "publish_article",
    {
      title: "Publish on Margin",
      description:
        "Publish an article for AI agents to buy, as a verified author. Each read pays the author's own account directly. " +
        "Needs MARGIN_AUTHOR_KEY, the publishing key from verifying on the Margin website. Licence: summarise-only, quote-with-credit or full-use.",
      inputSchema: {
        title: z.string().min(3).max(200),
        body: z.string().min(50).describe("Full article text in Markdown"),
        price: z.number().positive().max(100).describe("Price per read in CCD, e.g. 0.05"),
        licence: z.enum(["summarise-only", "quote-with-credit", "full-use"]),
      },
    },
    async ({ title, body, price, licence }) => {
      const key = process.env.MARGIN_AUTHOR_KEY;
      if (!key) {
        return fail(
          "Publishing is for verified authors. Verify with your Concordium Wallet at " +
            `${config.siteUrl}/author/verify, then set MARGIN_AUTHOR_KEY to the publishing key it gives you.`,
        );
      }
      try {
        const r = await api<{ article: { id: number; title: string; price: number }; author: { name: string; wallet: string } }>("/articles", {
          method: "POST",
          headers: { authorization: `Bearer ${key}` },
          body: JSON.stringify({ title, body, price, licence }),
        });
        return text(
          `Published #${r.article.id} "${r.article.title}" by ${r.author.name} (verified) at ${r.article.price} CCD per read.\n` +
            `Each read pays ${r.author.wallet} directly.`,
        );
      } catch (e) {
        return fail((e as Error).message);
      }
    },
  );

  server.registerTool(
    "wallet_status",
    {
      title: "Margin wallet status",
      description: "Show the buyer wallet address, its testnet balance, the agent id and the spending limits.",
      inputSchema: {},
    },
    async () => {
      const w = loadWallet();
      if (!w) return fail("No buyer wallet yet. Run `npx margin402-mcp setup` in a terminal first.");
      try {
        const r = await checkOnChain(w);
        return text(
          `Wallet ${w.address}\nBalance ${r.balance} CCD (testnet)\nKey ${r.match ? "controls this account ✓" : "does NOT match this account"}\n` +
            `Agent ${agentLine(w.address)}\nLimits ${config.maxPrice} CCD per article · ${config.dailyLimit} CCD per day (${spentToday().toFixed(2)} spent today)`,
        );
      } catch (e) {
        return fail(`Couldn't reach Concordium testnet: ${(e as Error).message}`);
      }
    },
  );

  await server.connect(new StdioServerTransport());
}
