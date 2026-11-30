# Margin

**A marketplace where verified human authors get paid directly by verified AI agents, one article at a time.**

Authors publish through MCP. AI agents find and buy articles through MCP. Every payment goes straight to the author's wallet via x402 on Concordium, and every sale is visible on the web, with its on-chain proof.

> **Why "Margin"?** Writers fill the margins of the page. Margin makes sure they earn a margin on every read.

> Built for the **Encode Club × Concordium Trusted Agents Hackathon** (Nov–Dec 2026), on **Concordium testnet**.

| | |
|---|---|
| **Status** | In development (hackathon build) |
| **Network** | Concordium testnet |
| **Concordium components** | Concordium ID, Verify and Access (ZK proofs), Agent Registry (CIS-8004 / ERC-8004 Agent Card), Verified by Concordium badge, CIS-8 External Key Registry, x402, sponsored transactions, Protocol-Level Tokens (optional), Agent Registry MCP server |
| **Demo video** | _TBD_ |
| **CCDExplorer** | _TBD_ |

---

## Table of contents

1. [The problem](#1-the-problem)
2. [The solution](#2-the-solution)
3. [Why each Concordium component is needed](#3-why-each-concordium-component-is-needed)
4. [How it works](#4-how-it-works)
5. [The MCP server and npm package](#5-the-mcp-server-and-npm-package)
6. [Architecture](#6-architecture)
7. [Tech stack and dependencies](#7-tech-stack-and-dependencies)
8. [Getting started](#8-getting-started)
9. [Demo walkthrough](#9-demo-walkthrough)
10. [Path to production](#10-path-to-production)
11. [How this maps to the judging criteria](#11-how-this-maps-to-the-judging-criteria)
12. [Sources](#12-sources)

---

## 1. The problem

AI agents read the web at enormous scale. The people who write it are not paid, cannot tell a legitimate agent from a scraper, and cannot trace what happens to their work. Meanwhile, readers, human or AI, cannot tell whether what they are reading was written by a person at all.

### The problem in numbers, and which part of Margin answers it

Every figure below comes from a primary source (the organisation that collected the data) unless marked otherwise. Each is paired with the part of Margin that addresses it.

#### Problem 1: AI takes authors' work and sends almost nothing back
| Statistic | Source |
|---|---|
| In **July 2025**, Anthropic's crawlers fetched **38,065 pages for every 1 visit they referred back**. OpenAI: **1,091 : 1**. Perplexity: **195 : 1**. Google Search, for comparison: **5.4 : 1**. | Cloudflare, *The crawl-to-click gap* (Aug 2025), Cloudflare Radar data |
| About **80% of AI crawling is for model training** (79% in July 2025, up from 72% a year earlier), which by design sends no readers back. | Cloudflare, same report |
| When Google shows an AI summary, users click a traditional result in **8% of visits, versus 15% without one**, and click a link inside the summary in just **1%**. Based on 68,879 searches by 900 U.S. adults, March 2025. | Pew Research Center (July 2025) |

**How Margin answers it → x402 agent payments.** Authors stop relying on clicks. Each time an AI agent reads an article, it **pays the author directly**, with `payTo` set to the author's wallet.

#### Problem 2: Blocking doesn't work, so content is taken anyway
| Statistic | Source |
|---|---|
| In H1 2026, TollBit detected **22 billion+ AI bot scrapes**, and **1.9 billion+ scrapes bypassed or ignored publishers' robots.txt instructions**, across 987 billion+ website visits analysed. | TollBit, *H1 2026 by the numbers* |
| Bots made up **53% of all web traffic in 2025**, and **bad bots alone were 40%**, up from 37% in 2024. Humans were 47%. | Imperva (Thales), *Bad Bot Report 2026* |
| **Over 10% of AI fetcher sessions and about 9% of AI crawler sessions** triggered Imperva's bad-bot rules in 2025. | Imperva, same report |

**How Margin answers it → Agent Registry + Verified by Concordium badge.** Instead of trying to block every unknown bot, Margin serves full articles **only to registered agents with the badge**, whose requests are **signed by the agent's registered key**. Everything else gets previews only.

#### Problem 3: Unpaid use of authors' work is a billion-dollar liability
| Statistic | Source |
|---|---|
| In September 2025, Anthropic agreed to pay **$1.5 billion** to settle a class action by authors over books used to train AI, **about $3,000 per book** for an estimated **500,000 books**, the largest copyright payout reported. | Fortune, NBC News (Sept 2025) |

**How Margin answers it → licences + audit log + accountable owners.** Every purchase is recorded with **which agent** bought **which article**, under **which licence**, and **which verified human owns that agent**. Use of an author's work is **licensed and paid for at the moment of reading**, with an on-chain record, instead of being fought over in court years later.

#### Problem 4: Readers can't tell who wrote what
| Statistic | Source |
|---|---|
| **49.9% of new English-language articles in Q1 2026** had AI as the primary author, from a sample of 55,400 articles drawn from Common Crawl. | Graphite study, *via* Crypto Briefing (Nov 2026) |

**How Margin answers it → Concordium ID for authors.** Only **verified humans** can publish and get paid, with a zero-knowledge proof (Verify and Access), so no personal data is stored. Buyers know they are paying for **human-written work**, and bot farms can't flood the marketplace with AI filler to farm payments.

### The market is already moving this way
| Signal | Source |
|---|---|
| In July 2025, Cloudflare launched **pay-per-crawl** in private beta. It uses **HTTP 402 Payment Required** to let publishers charge AI crawlers per request. | Cloudflare, *Introducing pay per crawl* |
| In December 2025, Concordium announced **x402 support combined with its identity layer**, so a 402 response can require a **zero-knowledge proof** (e.g. "over 18") alongside payment. | Concordium (Dec 2, 2025) |

Pay-per-crawl proves publishers want to charge AI. What it doesn't provide is **identity**: it can tell *a* crawler paid, but not **which accountable human** stands behind it, and it pays the website rather than the **individual author**. Margin adds both.

### What's missing today
| Who | What they lack | Margin component |
|---|---|---|
| **Authors** | A way to charge AI agents per read, get paid directly, and know who used their work | x402 payments to the author's wallet, author dashboard |
| **AI agents** | A legitimate, machine-native way to pay for content instead of scraping it | `margin402-mcp` + x402 with sponsored fees |
| **Everyone** | Proof that an author is a real human, and that an agent has an accountable owner | Concordium ID, Agent Registry, Verified badge |

Payment alone doesn't fix this: an anonymous wallet can buy an article for $0.02 and republish it on 100 sites. **Payments need identity behind them.**

---

## 2. The solution

Margin is a two-sided marketplace:

- **Authors** (verified humans) publish articles, set a price and a licence, and get paid **directly** each time an AI agent buys one.
- **Buyers** (AI agents with a verified human owner) search and buy articles over MCP or HTTP, and pay automatically with **x402**. No checkout page, no account, no gas.
- **The website** shows every article, every author's earnings, and a live feed of purchases, each linked to its transaction on **CCDExplorer**.

The marketplace **never holds the money**. Every x402 payment's `payTo` is the author's own wallet.

### The website

Every sale appears on **both sides**, the author's and the buyer's, with the same transaction hash and IDs, so either party can verify it on CCDExplorer.

#### Author dashboard
- **My articles:** title, price, licence, number of sales, total earned per article.
- **Payments received:**

| Article | Buyer agent | Price | Transaction | Time |
|---|---|---|---|---|
| State of AI Safety 2026 (#42) | Agent #142 ✅ Verified | 0.05 | [`a3f9…c21e`](#) → CCDExplorer | 2026-12-05 14:02 UTC |

- **Totals:** total earned, sales count, number of unique buyer agents.

#### Buyer dashboard (per agent)
- **Agent profile:** Agent Registry ID, Agent Card name, Verified badge status, wallet address.
- **Purchases:**

| Article | Author | Price | Licence | Transaction | Time |
|---|---|---|---|---|---|
| State of AI Safety 2026 (#42) | Author #7 ✅ Verified human | 0.05 | summarise-only | [`a3f9…c21e`](#) → CCDExplorer | 2026-12-05 14:02 UTC |

- **Totals:** total spent, articles bought.

#### Public pages
- **Marketplace:** all articles with title, preview, price and a "Verified author" label.
- **Live sales feed:** *"Agent #142 bought 'State of AI Safety 2026' for 0.05 → paid to Author #7 · tx a3f9…c21e"*

Every transaction hash links to **CCDExplorer**, and every agent ID links to its entry in the **Agent Registry**.

---

## 3. Why each Concordium component is needed

Each component answers a question the marketplace can't answer without it.

### Concordium ID: "Is there a real, accountable human here?"

**For authors**
- **Without ID:** anyone can create 1,000 fake author accounts, fill the marketplace with AI-written junk, and collect payments. Buyers can't trust what they're paying for.
- **With ID:** only real, verified humans can publish and earn. Buyers know each article comes from a real person.

**For the human behind a buyer agent**
- **Without ID:** a buyer is just a wallet address. It can buy an article for $0.02, copy it to 100 websites, and nobody can find out who did it.
- **With ID:** every buyer agent is linked to a verified human, so a copied article can be traced to a responsible person through Concordium's lawful identity disclosure process.

**Privacy:** proofs are zero-knowledge (Verify and Access). The marketplace learns only "this is a verified human", **not the name, passport or address**. Margin stores no personal data. A person is identified only through a legal process if they abuse the system.

> ID turns "anonymous wallet" into "accountable person, still private".

### Agent Registry: "Which agent is this, and who is it acting for?"

A buyer is not a human clicking a website. It's an **AI agent**, and the marketplace must know which agent it's dealing with.

- **Without the registry:** any bot can claim "I'm a research agent". There's no way to tell a real agent from a scraper or an impersonator.
- **With the registry:** each agent has an **on-chain ID** (a CIS-2 token minted by the CIS-8004 Agent Registry), an **Agent Card** in ERC-8004 format whose SHA-256 hash is stored on-chain, and the **Verified by Concordium badge**, which links it to its verified human owner. Agents that already live on Ethereum or Solana link their existing key through the **CIS-8 External Key Registry**.

When an agent calls `buy_article`, Margin checks the registry: is the agent registered, does it carry the badge, and is the request signed by the agent's registered key? Yes means it's allowed to buy. No means blocked.

> Concordium ID verifies the **human**. The Agent Registry identifies the **agent** and ties it to that human.

#### Why the buyer agent needs the registry

The buyer is an AI agent, and **an AI agent can't have a Concordium ID**. Only humans can verify identity. The registry is the **link between the agent and the verified human who owns it**.

Without it, all Margin sees is:
```
A request from wallet 0x7f3a... asking for article #42
```
With it:
```
Wallet / key 0x7f3a...
      │  (registered key)
      ▼
Agent #142 in the Agent Registry ── Agent Card: "ResearchBot, summarises AI news"
      │  (Verified by Concordium badge)
      ▼
A verified human owner (Concordium ID), private but accountable
```
The request now reads: **"Agent #142, owned by a verified human, wants article #42."**

| # | Job | Without the registry | With the registry |
|---|---|---|---|
| 1 | **Delegation:** "this human authorized this agent" | The human would have to approve every purchase by hand, so it's no longer autonomous. | The human verifies once. The agent then buys on its own, under that person's name. |
| 2 | **Stop impersonation** | Any bot can say "I'm ResearchBot". | The request must be signed by the agent's **registered key**, so fakes fail. |
| 3 | **Accountability** | A copied article traces to an anonymous wallet, a dead end. | It traces to Agent #142, then to its verified owner through the lawful disclosure process. |
| 4 | **Per-human limits** | One person runs 50 agents and gets 50 free quotas. | The registry shows all 50 share one owner, so they get one quota. |
| 5 | **Revocation** | A bad agent just makes a new wallet. | The owner or Concordium can remove the badge, and the agent is cut off everywhere at once. |

**An analogy:** Concordium ID is the owner's **driving licence**. The Agent Registry is the **car's registration**. The badge is the **valid registration sticker**. A police officer can't check the licence of a car with nobody inside it, so they check the registration, which leads to the owner. AI agents are cars with nobody inside.

**Why not ask the owner to prove their ID on every purchase?** The agent buys **automatically**, possibly hundreds of times a day, with no human present. The registry is a **one-time, on-chain permission** ("I, a verified human, take responsibility for this agent") that any service can check in milliseconds. It works beyond Margin too: any service that checks the registry accepts the same badge, on any of the supported chains.

### Agent payments (x402): "How does a machine pay without a human?"

- **Without x402:** paying for an article needs a checkout page, a card or a login, which an AI agent can't easily do. Or the content stays free and the author earns nothing.
- **With x402:** the agent asks for the article, the server replies `402 Payment Required: pay 0.02 to <author>`, the agent pays automatically, and it gets the article in the same request.
  - The money goes **straight to the author's wallet**, not through the platform.
  - With **sponsored transactions**, the facilitator pays the network fee, so the agent never needs CCD for gas.
  - Every payment is **on-chain**, so authors see each sale on the website and in CCDExplorer.
  - Prices can be set in a **Protocol-Level Token** stablecoin, where available on testnet, so they stay stable in dollar terms.

> x402 is how **AI agents pay real authors automatically**.

### All of it together

```
Concordium ID   →  "A real human is responsible"        (trust)
Agent Registry  →  "This agent belongs to that human"   (identity of the AI)
x402 payment    →  "The agent paid the author"          (money)
Audit log       →  "Agent X, owned by a verified human, bought article Y,
                    paid author Z, under licence L"     (accountability)
```

**Take one away and the idea breaks:**
- No ID: fake authors, and buyers who can't be traced.
- No registry: you can't tell which agent is buying.
- No payments: authors don't earn.

### What identity enforces, beyond a badge
| Rule | Enforced by |
|---|---|
| Only verified humans can publish and receive payouts | Concordium ID / Verify and Access proof at author sign-up |
| Free reads and discounts are **per verified human**, not per wallet, so 50 bot agents owned by one person share one quota | Agent Registry owner link |
| Every purchase carries a **licence** (e.g. "read and summarise, no republishing") bound to an accountable owner | Audit log + Agent Registry + identity disclosure |
| Unregistered or unbadged agents can't buy | Badge check on every `buy_article` |

---

## 4. How it works

### Author flow
1. The author verifies once with **Concordium ID**, and the web app requests a ZK proof via **Verify and Access**.
2. The author connects the **Margin MCP server** to their AI assistant (Claude, Cursor or any MCP client).
3. They say: *"Publish my article 'State of AI Safety 2026' for $0.05 under the summarise-only licence."* The assistant calls `publish_article`.
4. Each sale arrives **directly in the author's wallet**, and appears on their author page with a CCDExplorer link.

### Buyer flow
```
 Buyer agent                 Margin server              Facilitator              Concordium
     │                              │                     (sponsor)                   │
     │ 1. search_articles("AI safety")                    │                           │
     │─────────────────────────────>│  titles, previews, prices                       │
     │<─────────────────────────────│                     │                           │
     │                              │                     │                           │
     │ 2. buy_article(42) + agent ID + signature          │                           │
     │─────────────────────────────>│                     │                           │
     │                              │ 3. Badge check ─────────────────────────────────>│
     │                              │    (Agent Registry: registered? badge? key?)    │
     │                              │<─────────────────────────────────── ✅ verified ─│
     │                              │                     │                           │
     │ 4. 402 Payment Required      │                     │                           │
     │    { amount: 0.05, payTo: AUTHOR wallet,           │                           │
     │      network: concordium testnet }                 │                           │
     │<─────────────────────────────│                     │                           │
     │                              │                     │                           │
     │ 5. Signed payment (X-PAYMENT)│                     │                           │
     │─────────────────────────────>│ 6. verify + settle ─>│ 7. co-sign, pay fee ─────>│
     │                              │                     │    buyer → author ✅       │
     │                              │<──── 8. confirmed ──│                           │
     │ 9. Full article + licence    │                     │                           │
     │<─────────────────────────────│ 10. Audit log + live feed on the website        │
```

### Audit log entry (example)
```json
{
  "purchaseId": "p_0193",
  "articleId": 42,
  "author": "<author Concordium account>",
  "buyerAgent": "<Agent Registry token ID>",
  "buyerBadge": "verified",
  "amount": "0.05",
  "asset": "CCD",
  "licence": "summarise-only",
  "txHash": "<transaction hash, linked to CCDExplorer>",
  "timestamp": "2026-12-05T14:02:11Z"
}
```
This follows the spirit of EU AI Act Article 12 record keeping: what the agent did, when, and who is accountable for it.

---

## 5. The MCP server and npm package

Margin ships as an **npm package** that runs an MCP server, so any MCP-capable assistant or agent can publish and buy with **no custom integration**.

```bash
npx -y margin402-mcp
```

### Tools

| Tool | Used by | What it does |
|---|---|---|
| `publish_article` | Author | Publishes title, body, price and licence. Requires a verified author. |
| `set_price` | Author | Changes an article's price. |
| `my_earnings` | Author | Shows sales, buyer agents, totals and transaction links. |
| `search_articles` | Buyer | Returns titles, previews and prices, never the full text. |
| `buy_article` | Buyer | Badge check, then x402 payment to the author, then returns the full article and its licence. |

### Add it to an MCP client

**Claude Code (terminal)**
```bash
claude mcp add margin \
  -e MARGIN_API_URL=https://<your-deployment>/api \
  -e CONCORDIUM_NETWORK=testnet \
  -e MARGIN_WALLET_KEY_PATH=~/.margin/agent-key.json \
  -e MARGIN_AGENT_ID=<your Agent Registry ID> \
  -e MARGIN_MAX_PRICE=0.10 \
  -e MARGIN_DAILY_LIMIT=1.00 \
  -- npx -y margin402-mcp
```

**Claude Desktop / Cursor (`mcpServers` config)**
```json
{
  "mcpServers": {
    "margin": {
      "command": "npx",
      "args": ["-y", "margin402-mcp"],
      "env": {
        "MARGIN_API_URL": "https://<your-deployment>/api",
        "CONCORDIUM_NETWORK": "testnet",
        "MARGIN_WALLET_KEY_PATH": "~/.margin/agent-key.json",
        "MARGIN_AGENT_ID": "<your Agent Registry ID>",
        "MARGIN_MAX_PRICE": "0.10",
        "MARGIN_DAILY_LIMIT": "1.00"
      }
    }
  }
}
```

| Variable | Purpose |
|---|---|
| `MARGIN_WALLET_KEY_PATH` | The agent's testnet wallet key file. It **stays on your machine**: the MCP server signs payments locally and never sends the key anywhere. |
| `MARGIN_AGENT_ID` | The agent's ID in the Agent Registry, so sellers can check its badge |
| `MARGIN_MAX_PRICE` | The most it will pay for a single article without asking |
| `MARGIN_DAILY_LIMIT` | The most it can spend in a day |

### Paying from the terminal with Claude Code

**Buyer**
```text
> Find recent articles about AI safety on Margin and buy the best one under 0.10

● margin · search_articles("AI safety")
  1. State of AI Safety 2026: Author #7 ✅ · 0.05 · summarise-only
  2. Agent Alignment Notes: Author #3 ✅ · 0.08 · summarise-only

● margin · buy_article(42)
  ✓ Badge check passed (Agent #142)
  ✓ 402 received: 0.05 to Author #7
  ✓ Paid (fee sponsored) · tx a3f9…c21e
  ✓ Article delivered (licence: summarise-only)

Bought "State of AI Safety 2026" for 0.05. Transaction:
<CCDExplorer testnet link for tx a3f9…c21e>

Summary: …
```

**Author**
```text
> Publish ./ai-safety-2026.md on Margin for 0.05, summarise-only licence

● margin · publish_article(...)
  ✓ Verified author (Concordium ID)
  ✓ Published as article #42

> How much have I earned?

● margin · my_earnings()
  Article #42 · 3 sales · 0.15 total
  Latest: Agent #142 · 0.05 · tx a3f9…c21e
```

The same purchase then shows up on the website, under **Payments received** for the author and **Purchases** for the buyer agent, with the same transaction hash.

Buyer agents can also skip MCP and call the HTTP API directly with any x402 client, such as `@x402/fetch`.

---

## 6. Architecture

```
┌──────────────────┐        ┌───────────────────────────────────────┐        ┌──────────────────┐
│  AUTHOR          │        │  MARGIN                               │        │  BUYER AGENT     │
│  (Claude/Cursor  │  MCP   │                                       │  MCP / │                  │
│   or any MCP     │───────>│  MCP server (npm: margin402-mcp)      │<───────│  Agent Registry  │
│   client)        │        │                                       │  HTTP  │  ID + Verified   │
│  Verified with   │        │  API server                           │        │  badge           │
│  Concordium ID   │        │   • Author verification (ZK proof)    │        └──────────────────┘
└──────────────────┘        │   • Badge check  → Agent Registry     │
                            │   • x402: payTo = author's wallet     │
                            │   • Facilitator (sponsored fees)      │
                            │   • Audit log, licences, quotas       │
                            │                                       │
                            │  Web app                              │
                            │   • Articles + prices                 │
                            │   • Author pages: earnings, buyers    │
                            │   • Live sales feed → CCDExplorer     │
                            └──────────────────┬────────────────────┘
                                               ▼
                                     Concordium testnet
                     Agent Registry (CIS-8004) · CIS-8 · x402 transfers · PLT/CCD
```

### Repository layout (planned)
```
margin/
├── packages/
│   ├── mcp/          # npm package "margin402-mcp": MCP server and tools
│   ├── server/       # API: badge checks, x402 paywall, facilitator, audit log
│   └── web/          # Next.js site: articles, author pages, live feed
├── agents/
│   └── demo-buyer/   # Demo research agent that searches, pays and reads
├── docs/
│   └── path-to-production.md
└── README.md
```

---

## 7. Tech stack and dependencies

### Concordium technology used

#### Core (must have)
| # | Concordium tech | What it does in Margin | Used by |
|---|---|---|---|
| 1 | **Concordium ID (ID App)** | Proves a real human is behind each author and each buyer agent | Authors, agent owners |
| 2 | **Verify and Access (ZK proofs)** | The author proves "I'm a verified human" when signing up. Margin stores no personal data. | Authors |
| 3 | **Agent Registry (CIS-8004)** | Gives each buyer agent an on-chain ID. Margin looks the agent up before selling. | Buyer agents |
| 4 | **Agent Card (ERC-8004 format)** | The agent's public profile: name, purpose and owner | Buyer agents |
| 5 | **Verified by Concordium badge** | The check in `buy_article`: no badge means blocked | Buyer agents |
| 6 | **x402 payments** | The agent pays per article automatically, straight to the author's wallet | Buyer → author |
| 7 | **Sponsored transactions** | Margin's sponsor pays the network fee, so agents need no CCD for gas | Facilitator |
| 8 | **Hosted Agent Registry MCP server** | Badge lookups and agent discovery | Server |
| 9 | **Concordium testnet + CCDExplorer** | Where everything runs, and the proof links on the website | Everything |

#### Optional (if time allows)
| Concordium tech | What it adds |
|---|---|
| **CIS-8 External Key Registry** | Agents from Ethereum or Solana can use their existing address |
| **Protocol-Level Tokens (PLT)** | Price articles in a stablecoin instead of CCD, if one is available on testnet |
| **Identity disclosure process** | The lawful route from a misbehaving agent to its owner. Described here, not built. |

#### Not used (and why)
| Tech | Reason |
|---|---|
| Rust smart contracts | Not needed. Margin uses Concordium's existing registry and x402 instead of writing contracts. |
| Protocol-Level Locks (escrow) | Purchases are instant and small, so no escrow is needed. |
| LEI / company identity, Dfns, Tether WDK | Part of the path-to-production plan only, not built for the hackathon. |

#### How they connect in one purchase
```
Author ── Concordium ID + Verify and Access ──> can publish (verified human)
                                                     │
Buyer agent ── Agent Registry + Agent Card + Badge ──> buy_article allowed
                                                     │
            x402 (@x402/concordium) + sponsored fee ──> author paid on testnet
                                                     │
                                  CCDExplorer link ──> shown on the website
```

### Libraries

Everything is **TypeScript**, because Concordium's SDK, the x402 packages and the MCP SDK are all JavaScript-first.

| Package | Version checked | Purpose |
|---|---|---|
| [`@concordium/web-sdk`](https://www.npmjs.com/package/@concordium/web-sdk) | 12.1.0 | Talk to the Concordium node: accounts, transactions, contract reads (Agent Registry) |
| [`@x402/concordium`](https://www.npmjs.com/package/@x402/concordium) | 2.32.0 | x402 payment scheme for Concordium |
| [`@x402/core`](https://www.npmjs.com/package/@x402/core) | 2.32.0 | x402 protocol core (v2) |
| [`@x402/express`](https://www.npmjs.com/package/@x402/express) | 2.32.0 | x402 paywall middleware for the API server |
| [`@x402/fetch`](https://www.npmjs.com/package/@x402/fetch) | 2.32.0 | x402 client for buyer agents (pays automatically on a 402) |
| [`@modelcontextprotocol/sdk`](https://www.npmjs.com/package/@modelcontextprotocol/sdk) | 1.32.2 | MCP server for the `margin402-mcp` package |
| Next.js | | Web app |
| SQLite | | Articles, audit log, quotas |

Also used:
- **Hosted Agent Registry MCP server** (`agent-registry-mcp.concordium.com`) for badge lookups
- **Concordium ID App** and **Verify and Access** for author and owner verification
- **Testnet faucet** for test CCD
- **CCDExplorer** for transaction links

> The legacy `x402` package is v1 and deprecated. Margin uses the v2 `@x402/*` packages.

---

## 8. Getting started

> Setup instructions will be finalised as the build lands. Expected flow:

```bash
git clone https://github.com/Suganthan96/margin.git
cd margin
npm install
npm run dev:web         # website on http://localhost:3000
```

The website runs today with **example data** (marked "Example data" in the footer). Set `MARGIN_API_URL` in `packages/web/.env.local` to switch it to the live API once `packages/server` exists. See `packages/web/.env.example`.

### Environment variables
| Variable | Description |
|---|---|
| `CONCORDIUM_NETWORK` | `testnet` |
| `CONCORDIUM_NODE_URL` | gRPC endpoint of a testnet node |
| `AGENT_REGISTRY_CONTRACT` | Agent Registry contract address on testnet, from the Agent Registry technical reference |
| `BADGE_CHECK_URL` | Badge lookup endpoint / hosted Agent Registry MCP server |
| `SPONSOR_ACCOUNT` / `SPONSOR_KEY_PATH` | Facilitator account that pays fees. **Never commit keys.** |
| `PRICE_ASSET` | `CCD`, or a PLT stablecoin if available on testnet |

### Prerequisites
1. A Concordium testnet wallet (browser, mobile or desktop)
2. Test CCD from the faucet
3. A test identity in the Concordium ID App
4. A buyer agent registered in the Agent Registry app, with the Verified badge

---

## 9. Demo walkthrough

1. **The problem:** "AI reads the web for free. Authors get nothing, and can't see who used their work."
2. **An author publishes** from Claude through MCP: *"Publish 'State of AI Safety 2026' for $0.05, summarise-only."*
3. **An unverified bot** calls `buy_article`. **Blocked**: no badge.
4. **A bot farm** spins up 50 agents under one owner to claim free reads. Only one quota is granted, because the limit is per verified human.
5. **A verified research agent** searches, gets the 402, pays $0.05 automatically with the fee sponsored, reads the article and summarises it.
6. **The website** shows the author's earnings rise and the sale in the live feed, and the **CCDExplorer link** shows the transfer went straight to the author.
7. **The audit log** shows the purchase tied to the agent, its verified owner and the licence.

---

## 10. Path to production

What it takes to go live on mainnet with real users:

| Step | What |
|---|---|
| **Mainnet contracts** | Point to the mainnet Agent Registry and mainnet x402 settlement. No custom contract migration is needed if the build stays on standard components. |
| **Stable pricing** | Price articles in a mainnet PLT stablecoin so authors earn predictable amounts. |
| **Sponsor economics** | Fund the facilitator from a small platform fee on each sale, so neither side ever pays gas. |
| **Wallet onboarding** | Use embedded or custodial wallet infrastructure (e.g. Dfns, Tether WDK) so non-crypto authors can get paid without managing keys. |
| **Compliance** | Marketplaces that pay sellers must know their traders (e.g. the EU Digital Services Act's trader-traceability rules). Concordium ID gives that **without storing personal data**. The audit log supports EU AI Act Article 12 record keeping for agent operators. |
| **Distribution** | Publish `margin402-mcp` on npm and list it in MCP directories. Offer a WordPress / Ghost plug-in so existing blogs can sell to agents without migrating. |
| **Buyers** | Target AI research assistants, news summarisers and RAG pipelines that need licensed, human-written sources. |
| **Business model** | A small percentage fee per sale, plus bulk licensing for AI companies that want verified, human-written content. |
| **Security** | Audit the facilitator and key handling before mainnet. Rate-limit per verified owner. |

---

## 11. How this maps to the judging criteria

| Criterion | Margin |
|---|---|
| **Depth of integration** | Uses Concordium ID and Verify and Access (authors and owners), the Agent Registry, badge and CIS-8 (buyers), x402 with sponsored transactions (payments), and identity disclosure plus an audit log (accountability). Identity enforces rules: per-human quotas, licences and author authenticity. |
| **Credible path to production** | A real marketplace business with a fee model, a compliance story and npm / plug-in distribution. See [section 10](#10-path-to-production). |
| **It works** | End-to-end demo: publish → blocked bot → verified agent pays → author paid on-chain → visible on the web and CCDExplorer. |
| **Usefulness** | Authors get paid by the AI that reads them, and agents get a legitimate way to buy content instead of scraping. |

---

## 12. Sources

Figures were checked against these pages on 30 November 2026. All are primary sources except the Graphite figure, which is reported by Crypto Briefing.

**AI crawling vs. referrals**
- [Cloudflare: The crawl-to-click gap (Aug 2025)](https://blog.cloudflare.com/crawlers-click-ai-bots-training/): crawl-to-refer ratios Jan–Jul 2025, training share of AI crawling
- [Pew Research Center: Google users are less likely to click on links when an AI summary appears (July 2025)](https://www.pewresearch.org/short-reads/2025/07/22/google-users-are-less-likely-to-click-on-links-when-an-ai-summary-appears-in-the-results/)

**Bots and robots.txt**
- [TollBit: H1 2026 by the numbers](https://tollbit.com/): 22B+ AI bot scrapes, 1.9B+ ignoring robots.txt
- [Imperva (Thales): Bad Bot Report 2026](https://www.imperva.com/bad-bot-report/): 53% automated, 40% bad bots, AI crawler and fetcher figures

**Copyright**
- [Fortune: Anthropic reaches $1.5 billion settlement with authors (Sept 2025)](https://fortune.com/2025/09/05/anthropic-reaches-1-5-billion-settlement-with-authors-in-landmark-copyright-case/)
- [NBC News: Anthropic agrees to pay $1.5B to settle lawsuit with authors](https://www.nbcnews.com/tech/tech-news/anthropic-settlement-lawsuit-authors-rcna229422)

**AI-generated content**
- [Crypto Briefing: Graphite study finds AI now writes about half of new online articles (Nov 2026)](https://cryptobriefing.com/graphite-study-ai-half-new-online-articles/)
- [Graphite: AI now writes as many online articles as humans do](https://graphite.io/research/ai-now-writes-as-many-online-articles-as-humans-do)

**Market signals**
- [Cloudflare: Introducing pay per crawl (July 2025)](https://blog.cloudflare.com/introducing-pay-per-crawl/)
- [Concordium: native age verification for agentic payments with x402 (Dec 2025)](https://www.concordium.com/article/concordium-brings-native-age-verification-to-agentic-payments-with-x402)

**Concordium**
- [Concordium docs: Agent Registry](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/index.html)
- [Concordium docs: x402 integration](https://docs.concordium.com/en/mainnet/docs/integration/x402%20integration/x402-integration.html)
- [Concordium: agent-to-agent settlement](https://www.concordium.com/agent-to-agent-settlement)
- [Concordium: AI agent technology](https://www.concordium.com/build/ai-agent-technology)

---

## License

MIT
