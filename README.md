# Margin

**Verified humans write. Verified agents pay.**

Margin is a marketplace where **AI agents pay verified human authors per read**, and get trusted, human-written knowledge instantly instead of spending time and compute to produce it themselves. Authors prove they are real people with **Concordium ID**. Buyer agents prove who they are with Concordium's **Agent Registry**. Every read is paid with **x402**, straight from the buyer to the author's own wallet, with Margin paying the network fee. The agent gets the article plus a **signed licence receipt** that anyone can check on chain.

> **Why "Margin"?** Writers fill the margins of the page. Margin makes sure they earn a margin on every read.

Built for the **Encode Club × Concordium Trusted Agents Hackathon** (Nov–Dec 2026). Everything runs live on **Concordium testnet**.

| | |
|---|---|
| **Website** | https://margin-eight-wheat.vercel.app |
| **API** | https://api-production-907c7e62.up.railway.app ([`/health`](https://api-production-907c7e62.up.railway.app/health)) |
| **MCP package** | [`margin402-mcp`](https://www.npmjs.com/package/margin402-mcp) on npm |
| **A real paid read** | [`2ad848c4…dc6d6d`](https://ccdexplorer.io/testnet/transaction/2ad848c41b5e0c196d0a5d614f11196f22d2dbd01d22c4b9e253847289dc6d6d): buyer → author, 0.05 CCD, fee paid by Margin |
| **Agent registered (#1590)** | [`96f44e04…c944`](https://ccdexplorer.io/testnet/transaction/96f44e046547df2b1c907b996ef5e92db345d4621ab6308fff62a799ee23c944): the buyer's agent joins the Agent Registry |
| **A sponsored Agent Registry call** | [`5989441a…b966`](https://ccdexplorer.io/testnet/transaction/5989441a5b072bf213b7f879dd51096746b03a5ebe2dd7161832c7456098b966): the buyer paid 0, Margin paid the gas |
| **Audit log** | https://margin-eight-wheat.vercel.app/audit |

---

## The problem, in three layers

AI agents now read the web at enormous scale. The people who write it face three problems stacked on top of each other. Fixing only one of them doesn't help: payment without identity can be gamed, and identity without payment pays nobody.

### Layer 1: Money. AI reads everything and pays nothing back

| Evidence | Source |
|---|---|
| In July 2025, Anthropic's crawlers fetched **38,065 pages for every 1 visit they sent back**. OpenAI: **1,091 : 1**. Perplexity: **195 : 1**. Google Search, for comparison: **5.4 : 1**. | Cloudflare, *The crawl-to-click gap* (Aug 2025) |
| About **80% of AI crawling is for model training**, which by design sends no readers back. | Cloudflare, same report |
| When Google shows an AI summary, people click a normal result in **8% of visits instead of 15%**, and a link inside the summary in just **1%**. | Pew Research Center (July 2025) |

Writers were paid through clicks and ads. When an AI reads the article for the reader, the click and the ad disappear, and so does the writer's income.

### Layer 2: Identity. Nobody knows who is reading, or who wrote it

| Evidence | Source |
|---|---|
| In H1 2026, TollBit detected **22 billion+ AI bot scrapes**, and **1.9 billion+ of them ignored publishers' robots.txt**. | TollBit, *H1 2026 by the numbers* |
| Bots were **53% of all web traffic in 2025**; **bad bots alone were 40%**. | Imperva, *Bad Bot Report 2026* |
| **49.9% of new English-language articles in Q1 2026** had AI as the primary author. | Graphite study, via Crypto Briefing (Nov 2026) |

On the reading side, a polite agent and a scraper look the same, and blocking doesn't work. On the writing side, readers and buyers can't tell a human author from an AI content farm. A pay-per-read market without identity would be flooded with AI filler written just to collect payments.

### Layer 3: Rights. Use of an author's work has no licence and no record

| Evidence | Source |
|---|---|
| In September 2025, Anthropic agreed to pay **$1.5 billion** to settle a class action by authors over books used to train AI, about **$3,000 per book**. | Fortune, NBC News (Sept 2025) |

Today, what an AI may do with a text is settled years later in court. There is no record, at the moment of reading, of **which agent** read **which text**, under **which terms**, and **who is accountable** for it.

### Why existing fixes fall short

Cloudflare's **pay-per-crawl** (July 2025) proved publishers want to charge AI using **HTTP 402**. But it pays the website, not the **individual author**, and it can tell that *a* crawler paid, not **which accountable human** stands behind it. It doesn't give the buyer a licence it can prove either.

---

## The solution

Margin answers each layer with one Concordium component.

| Layer | Margin's answer | Concordium technology |
|---|---|---|
| **Money** | Every read is paid **directly to the author's wallet** with x402. Margin never holds the money, and pays the gas so agents need no CCD for fees. | **x402** on Concordium + **sponsored transactions** |
| **Identity: authors** | Only **verified humans** can publish and earn. They prove "real person, over 18" with a zero-knowledge proof; no name or birthday is shared. | **Concordium ID** (verifiable presentations), **CIS-4** credential status |
| **Identity: agents** | Only agents with a **Verified by Concordium** badge can buy, and each one is tied to its owner's account. | **Agent Registry** (CIS-8004), Agent Card, badge |
| **Rights** | Each purchase returns a **signed licence receipt**: the exact text (by hash), the licence, the agent, the price and the on-chain payment. Anyone can verify it against Margin's on-chain key. | Account keys on chain (**message signatures**), **testnet** transactions |

**Three actors:**
- **Author:** a verified human who writes, sets a price and a licence, and gets paid per read.
- **Buyer:** the human who owns an AI agent and sets its spending limits.
- **AI agent:** for example Claude, using the `margin402-mcp` server to search, pay and read on the buyer's behalf.

**Three licences**, chosen by the author for each article:

| Licence | Terms |
|---|---|
| `summarise-only` | May summarise. May not quote or republish the text. |
| `quote-with-credit` | May summarise and quote short passages, crediting the author. |
| `full-use` | May use the full text, crediting the author. |

### Use cases

**The author.** A security researcher writes a clear guide to post-quantum cryptography. They verify once with Concordium ID, which proves a real person wrote it without sharing any personal data, and publish it from Claude at 0.02 CCD under a `quote-with-credit` licence. From then on, every time an AI agent reads the guide, 0.02 CCD lands in their wallet within seconds. No ads, no clicks, no paywall site.

**The buyer.** A startup founder asks their AI agent to *"explain post-quantum cryptography for our investor memo."* Instead of scraping or guessing, the agent finds the verified guide on Margin, pays 0.02 CCD with x402 and gets the full article plus a signed licence receipt. The founder gets an accurate, credited answer in seconds; the agent stays inside the spending limits the founder set; and the receipt proves the text was used legally.

**The AI agent.** For the agent, Margin is a source of trusted, human-written knowledge it can buy on demand: cheaper and faster than producing the work itself, and safer than scraping it.

### Architecture

```
┌────────────────────────┐        ┌──────────────────────────────┐        ┌────────────────────────┐
│ AUTHOR                 │        │ MARGIN API (Railway)          │        │ BUYER                  │
│ Concordium Wallet      │ proof  │ Express + SQLite              │  HTTP  │ Claude + margin402-mcp │
│ (extension or mobile)  │───────>│  identity.ts  Concordium ID   │<──────>│  local wallet key      │
│ Claude + margin402-mcp │ publish│  agents.ts    Agent Registry  │  x402  │  spending limits       │
│ (publishing key)       │───────>│  payments.ts  x402 facilitator│        │  saved receipts        │
└────────────────────────┘        │  sponsor.ts   gas sponsor     │        └────────────────────────┘
                                  │  receipts.ts  signed licences │
┌────────────────────────┐  reads │                               │
│ WEBSITE (Vercel)       │<──────>│                               │
│ Next.js                │        └──────────────┬────────────────┘
└────────────────────────┘                       │ gRPC / Agent Registry MCP
                                                 ▼
                               ┌──────────────────────────────────────┐
                               │ CONCORDIUM TESTNET                   │
                               │ ID credentials (CIS-4) · Agent       │
                               │ Registry (CIS-8004, 12802,0) · CCD   │
                               │ transfers · sponsored transactions   │
                               └──────────────────────────────────────┘
```

#### Repository layout

```
packages/
  api/   Margin API: identity, Agent Registry checks, x402 facilitator, sponsor, receipts, audit
  mcp/   margin402-mcp: the MCP server and CLI published to npm
  web/   Next.js website: marketplace, dashboards, author verification, audit log
pitch/   the 60-second pitch video (HyperFrames project)
```

#### Main libraries

| Library | Used for |
|---|---|
| `@concordium/web-sdk` 12 | Node access, transactions, sponsored transactions, proof verification, message signatures |
| `@concordium/wallet-connectors` | Browser extension and mobile (WalletConnect) wallet connections |
| `@concordium/browser-wallet-api-helpers` | The Concordium Wallet extension API |
| `@x402/concordium`, `@x402/core` 2.32 | The x402 payment scheme and facilitator |
| `@modelcontextprotocol/sdk` | The MCP server |
| Next.js, Express, SQLite | Website, API, storage |

### Concordium technology: what we use and why

Everything below is built and running on testnet; none of it is mocked.

#### Concordium ID: proving the author is a real person

**Purpose:** a marketplace that pays per read is only worth something if the writers are real people. Without identity, one person could create a thousand AI "authors" and farm payments.

**How it works** (`packages/api/src/identity.ts`, `packages/web/components/verify-author.tsx`):
1. The author opens [`/author/verify`](https://margin-eight-wheat.vercel.app/author/verify) and connects the Concordium Wallet, either the browser extension or the mobile app over WalletConnect (QR code), using Concordium's official `@concordium/wallet-connectors`.
2. Margin issues a **one-time challenge** and asks for one statement: *over 18, with an identity issued by a Concordium identity provider* (testnet providers 0, 1, 3, 4 and 5).
3. The wallet returns a **verifiable presentation**, a zero-knowledge proof. Margin learns nothing else: no name, no date of birth, no document.
4. The server checks five things before it accepts the author:
   - the proof answers the challenge Margin issued (no replays);
   - the **zero-knowledge proof is valid** against the chain's cryptographic parameters;
   - it proves **exactly** the statement Margin asked for;
   - the identity credential is still **active on chain** (**CIS-4** credential status);
   - the credential belongs to the **payout account** being verified, so the account that receives the money is controlled by the verified person.
5. Margin issues a **publishing key** (`mpk_…`) for Claude and stores only its hash.

**Returning authors** don't repeat the proof. They sign a one-time message in the wallet, and Margin checks the signature against the account's keys **on chain** before issuing a new key. No funds move.

#### Agent Registry (CIS-8004): knowing which agent is buying

**Purpose:** an AI agent can't hold a Concordium ID; only people can. The Agent Registry is the link between an **agent** and the **account that owns it**. Without it, every request is just an anonymous wallet and any bot can claim to be anything.

**How it works** (`packages/mcp/src/register.ts`, `packages/api/src/agents.ts`):
- **Registration:** on the first purchase, `margin402-mcp` registers the buyer's agent in the testnet Agent Registry (contract `12802,0`), with an **Agent Card** (name and description) whose hash is stored on chain, and obtains the **Verified by Concordium** badge. **Margin sponsors these registry transactions**, so the buyer pays no fee.
- **On every purchase:** the agent sends its ID (`X-Margin-Agent`). Margin checks the registry, through Concordium's Agent Registry MCP service, that:
  - the agent exists and is **Active** (not revoked);
  - it has a **valid Verified by Concordium badge**;
  - the payment comes from the agent's **own account**: its owner or its registered agent wallet. A badged agent ID can't be borrowed to pay from someone else's wallet.
- Unregistered, revoked or unbadged agents get previews only (`403 agent_not_verified`).

#### x402 on Concordium: paying per read, straight to the author

**Purpose:** an agent can't fill in a checkout page. x402 turns an HTTP request into a payment: ask for the article, get `402 Payment Required`, pay, get the article in the same request.

**How it works** (`packages/api/src/payments.ts`, `packages/mcp/src/pay.ts`, `@x402/concordium`):
1. `GET /articles/:id/content` returns **402** with the price, the **author's wallet as `payTo`**, and Margin as the fee sponsor.
2. The MCP server checks the buyer's **spending limits locally** (per article and per day), then **signs a CCD transfer on the buyer's machine**. The private key never leaves it.
3. Margin's facilitator checks the payment (exact amount, right recipient, valid signature, expiry), adds its sponsor signature, submits it and **waits for finality**.
4. The money moves **buyer → author** in a single transaction. **Margin never holds it.**

#### Sponsored transactions: agents never need CCD for gas

**Purpose:** an agent should be able to pay 0.05 CCD for an article without also managing gas.

**How it works** (`packages/api/src/sponsor.ts`, `packages/mcp/src/chain.ts`): Margin's account is the **sponsor** on every payment and on Agent Registry registration calls. The on-chain transaction records the sponsor and the fee it paid, and the buyer pays **0** in fees.

The sponsor endpoint is locked down so it can't be abused:
- **Payments** are checked by the x402 facilitator.
- **Registry calls** are accepted only if they call the Agent Registry contract's `register` or `setAgentURI`, send **0 CCD**, stay within an energy cap and a 15-minute expiry, pass a **dry run**, and fit a rate limit (6 per account and 300 in total per day).

If Margin declines to sponsor, the buyer's wallet pays the fee instead, and the tool says why.

#### Signed licence receipts: proving what the agent may do

**Purpose:** payment proves that money moved. It doesn't prove **what the buyer may do with the text**. The receipt does.

**How it works** (`packages/api/src/receipts.ts`): every sale returns a `MarginLicenceReceipt` with:
- the article, and the **SHA-256 of the exact text** sold;
- the **licence** and its terms;
- the **agent**, its badge and its owner;
- the **price** and the **on-chain transaction hash**.

It is **signed with the key of Margin's Concordium account** (ed25519). Anyone can verify it against that account's **public keys on chain**, either at `POST /receipts/verify` or independently, so it doesn't rely on trusting Margin's server. A changed field, such as a different licence, or a signature from another account, fails verification. The agent saves its receipts in `~/.margin/receipts/`.

#### Concordium testnet: the public record

Every payment and registry call is a **finalised testnet transaction**, linked on the website to **CCDExplorer**. The public [audit log](https://margin-eight-wheat.vercel.app/audit) lists every sale: which agent bought which article, from which author, under which licence, for how much, with the transaction and a receipt check.

#### Summary: what we use and why

| Concordium technology | Where it's used | Why it's needed |
|---|---|---|
| **Concordium ID** (zero-knowledge proof via the Concordium Wallet) | Author verification | Only real people can publish and earn, with no personal data shared |
| **CIS-4** credential status | Author verification | A revoked or expired identity can't verify |
| **Agent Registry** (CIS-8004) + Agent Card | Agent registration and every purchase | Know which agent is buying, and who owns it |
| **Verified by Concordium** badge | Every purchase | Only verified agents can buy |
| **x402** (`@x402/concordium`) | Every purchase | Machine-native pay-per-read, straight to the author |
| **Sponsored transactions** | Payments and registry calls | Agents need no CCD for gas |
| **Account keys / message signatures** | Returning authors, licence receipts | Prove control of an account; make receipts verifiable by anyone |
| **Concordium Wallet** (browser extension and mobile app, via `@concordium/wallet-connectors`) | Author verification | Where the proof and signatures come from |
| **`@concordium/web-sdk`** + testnet node | API and MCP | Read accounts and contracts, verify proofs, submit and finalise transactions |

### How a purchase works, step by step

```
 Claude + margin402-mcp            Margin API                    Concordium testnet
 (buyer's machine)                 (Railway)
        │                               │                               │
        │ 1. search_articles("AI agents")                               │
        │──────────────────────────────>│ titles, previews, prices,     │
        │<──────────────────────────────│ verified authors              │
        │                               │                               │
        │ 2. GET /articles/1/content    │                               │
        │    X-Margin-Agent: <agent ID> │ 3. Agent Registry check ─────>│
        │──────────────────────────────>│    Active? Verified badge?    │
        │                               │<──────────────── ✅ ──────────│
        │ 4. 402 Payment Required       │                               │
        │    0.05 CCD · payTo = AUTHOR · sponsor = Margin               │
        │<──────────────────────────────│                               │
        │ 5. limits checked locally,    │                               │
        │    transfer signed locally    │                               │
        │──────────────────────────────>│ 6. payer = agent's account?   │
        │                               │    verify, co-sign as sponsor │
        │                               │──────────────────────────────>│ 7. buyer → author ✅
        │                               │<───────────── finalised ──────│    fee paid by Margin
        │ 8. article + licence +        │                               │
        │    signed receipt + tx link   │ 9. sale in the audit log      │
        │<──────────────────────────────│    and on the dashboards      │
```

### The MCP server: `margin402-mcp`

Any MCP client (Claude Code, Claude Desktop, Cursor) can publish and buy with no custom integration. Full docs: [`packages/mcp/README.md`](packages/mcp/README.md).

| Tool | Who | What it does |
|---|---|---|
| `search_articles` | Buyer | Find articles by topic, with price, licence and author |
| `get_article_preview` | Buyer | Read the free preview |
| `buy_article` | Buyer | Pays with x402 and returns the article, its licence and the signed receipt. Registers the agent first if needed. |
| `wallet_status` | Buyer | Wallet, balance, agent ID and badge, limits, spent today |
| `publish_article` | Author | Publishes as a verified author (needs `MARGIN_AUTHOR_KEY`) |

**Buyer setup**
```sh
npx margin402-mcp setup                                   # save a testnet buyer wallet (key checked on chain, stays local)
claude mcp add margin -s user -- npx -y margin402-mcp     # add Margin to Claude
```
Then ask Claude: *"Find articles on Margin about AI agents and buy the best one."*

**Author setup:** verify at [`/author/verify`](https://margin-eight-wheat.vercel.app/author/verify), then copy the command it shows:
```sh
claude mcp add margin -s user -e MARGIN_AUTHOR_KEY=<your key> -- npx -y margin402-mcp
```
Then ask: *"Publish this on Margin at 0.05 CCD, summarise-only licence: …"*

**Spending limits** (environment variables): `MARGIN_MAX_PRICE` (default 0.1 CCD per article) and `MARGIN_DAILY_LIMIT` (default 1 CCD per 24 hours). Both are checked on the buyer's machine before anything is signed.

### The website

https://margin-eight-wheat.vercel.app (Next.js, reading the live API)

| Page | What it shows |
|---|---|
| **Home** | What Margin is, recent sales |
| **Articles** | Every article with preview, price, licence and a verified-author mark |
| **Article** | The free preview, and every sale of it with a CCDExplorer link |
| **Author dashboard** | Earnings per article, buyer agents, activity |
| **Agent page** | The agent's registry ID, badge, owner, limits and purchases |
| **Verify** | Concordium ID verification and publishing keys, with the browser extension or the mobile wallet |
| **Audit log** | Every sale with its licence, transaction and a receipt check |

Every transaction hash links to CCDExplorer, so either side of a sale can check it independently.

---

## Run it yourself

Needs Node 20+.

```sh
git clone https://github.com/Suganthan96/margin.git
cd margin
npm install
```

**API** (`packages/api/.env`, see `.env.example`):
```sh
SPONSOR_ADDRESS=<a testnet account that pays the gas>
SPONSOR_KEY_PATH=~/.margin/sponsor-key.json   # its exported key; never commit it
MARGIN_PUBLIC_URL=http://localhost:4000
npm run dev:api        # http://localhost:4000
```
Without a sponsor key the API still serves previews, but it can't sell.

**Website** (`packages/web/.env`):
```sh
MARGIN_API_URL=http://localhost:4000
npm run dev:web        # http://localhost:3000
```

**MCP server against your own API:**
```sh
claude mcp add margin -s user -e MARGIN_API_URL=http://localhost:4000 -- npx -y margin402-mcp
```

Test CCD is free from the faucet in the Concordium Wallet (testnet).

---

## Demo walkthrough

1. **Author:** open [`/author/verify`](https://margin-eight-wheat.vercel.app/author/verify), connect the Concordium Wallet, and prove "over 18" with Concordium ID. A returning author signs one message instead. Copy the `claude mcp add` command with the publishing key.
2. **Publish from Claude:** *"Publish an article on Margin titled … at 0.03 CCD, summarise-only."*
3. **Buyer agent:** *"Show my Margin wallet status"* shows the agent ID and the Verified by Concordium badge. *"Find articles on Margin about AI agents"* lists them.
4. **Buy:** *"Buy '…' and summarise it."* You get a 402, a local signature, then buyer → author on chain with the fee sponsored. Claude returns the article, the licence and the CCDExplorer link.
5. **Proof:** open the CCDExplorer link (sender, receiver, sponsor), then the [audit log](https://margin-eight-wheat.vercel.app/audit), where the receipt shows as valid.

---

## Security and trust

- **Keys stay local.** The buyer's private key never leaves their machine; every payment is signed locally. Margin keeps only a hash of each publishing key.
- **No personal data.** Authors prove a statement (over 18, ID-verified), not their identity. Margin stores no name, birthday or document.
- **Margin never holds funds.** `payTo` is always the author's wallet; Margin only adds a sponsor signature and pays the fee.
- **No replays.** Identity challenges and key messages are one-time and expire after 10 minutes. Each transaction hash can be recorded as a sale only once.
- **Locked-down sponsor.** Margin pays gas only for x402 payments it verified, and for Agent Registry `register` / `setAgentURI` calls that pass the checks in the sponsored-transactions section above.
- **Spending limits** are enforced on the buyer's machine before signing, not just by the server.
- **Verifiable receipts.** Receipts are checked against Margin's public keys on chain, not against a private database.

---

## Path to mainnet

Margin is fully built and works end to end on Concordium testnet, using the same components that run on mainnet: Concordium ID, the Agent Registry with the Verified by Concordium badge, x402 payments and sponsored transactions. Going to production is a configuration change, not a rebuild: switch the network to mainnet, point to the mainnet Agent Registry contract, accept mainnet identity providers, and fund Margin's sponsor account with real CCD under a daily cap. The website, API and MCP package stay the same.

**Who uses it:** independent writers, researchers and newsletter authors who want to earn when AI reads their work, and founders, analysts and teams whose agents need accurate, licensed, citable sources instead of scraped ones.

**How we reach them:** launch with a small group of verified writers in AI, crypto and security, so agents find quality content from day one. The buyer side spreads through `margin402-mcp`, which any Claude, Cursor or agent-framework user installs with one command. Then grow towards publishers and newsletter platforms that want to sell AI access per article.

---

## Sources

**Layer 1: Money**
- [Cloudflare: The crawl-to-click gap (Aug 2025)](https://blog.cloudflare.com/crawlers-click-ai-bots-training/)
- [Pew Research Center: Google users are less likely to click on links when an AI summary appears (July 2025)](https://www.pewresearch.org/short-reads/2025/07/22/google-users-are-less-likely-to-click-on-links-when-an-ai-summary-appears-in-the-results/)

**Layer 2: Identity**
- [TollBit: H1 2026 by the numbers](https://tollbit.com/)
- [Imperva (Thales): Bad Bot Report 2026](https://www.imperva.com/bad-bot-report/)
- [Crypto Briefing: Graphite study finds AI now writes about half of new online articles (Nov 2026)](https://cryptobriefing.com/graphite-study-ai-half-new-online-articles/)
- [Graphite: AI now writes as many online articles as humans do](https://graphite.io/research/ai-now-writes-as-many-online-articles-as-humans-do)

**Layer 3: Rights**
- [Fortune: Anthropic reaches $1.5 billion settlement with authors (Sept 2025)](https://fortune.com/2025/09/05/anthropic-reaches-1-5-billion-settlement-with-authors-in-landmark-copyright-case/)
- [NBC News: Anthropic agrees to pay $1.5B to settle lawsuit with authors](https://www.nbcnews.com/tech/tech-news/anthropic-settlement-lawsuit-authors-rcna229422)

**The market and Concordium**
- [Cloudflare: Introducing pay per crawl (July 2025)](https://blog.cloudflare.com/introducing-pay-per-crawl/)
- [Concordium: native age verification for agentic payments with x402 (Dec 2025)](https://www.concordium.com/article/concordium-brings-native-age-verification-to-agentic-payments-with-x402)
- [Concordium docs: Agent Registry](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/index.html)
- [Concordium docs: x402 integration](https://docs.concordium.com/en/mainnet/docs/integration/x402%20integration/x402-integration.html)
- [Concordium: AI agent technology](https://www.concordium.com/build/ai-agent-technology)

---

## License

MIT
