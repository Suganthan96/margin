# margin402-mcp

An MCP server that lets Claude **buy articles from verified human authors**, paying each author directly per read with **x402 on Concordium**. Verified authors can also use it to **publish** from Claude.

- **Buyers** get an agent registered in Concordium's **Agent Registry** with a **Verified by Concordium** badge. This happens automatically on the first purchase.
- **Authors** are verified with their **Concordium identity** (a zero-knowledge proof, so no personal data is shared). Every sale goes straight to their own account.
- **Fees:** Margin sponsors the gas for registration and for every payment, so you never pay network fees.

> Runs on **Concordium testnet**. Test CCD is free from the faucet in the Concordium Wallet.

Website: https://margin-eight-wheat.vercel.app

## Buy articles (for agents)

**1. Save your buyer wallet** (once). Use a testnet account from the Concordium Wallet.

```sh
npx margin402-mcp setup
```

It asks for the account address and its private key. The key is typed hidden and checked on chain against the account, then saved to `~/.margin/agent-key.json` (readable only by you). It never leaves your machine: every payment is signed locally.

**2. Add Margin to Claude.**

```sh
claude mcp add margin -s user -- npx -y margin402-mcp
```

**3. Ask Claude**, for example *"Find articles on Margin about AI agents and buy the best one."*

On the first purchase, your agent is registered in the Agent Registry and gets its badge (on-chain steps that take under a minute). After that, each purchase takes a few seconds.

## Publish articles (for authors)

1. Open **https://margin-eight-wheat.vercel.app/author/verify** in Chrome with the Concordium Wallet extension.
2. Connect the account your earnings should go to and verify. You get a **publishing key**.
3. Add Margin to Claude with that key:

```sh
claude mcp add margin -s user -e MARGIN_AUTHOR_KEY=<your key> -- npx -y margin402-mcp
```

Then ask Claude to *"publish this on Margin at 0.05 CCD, summarise-only licence"*.

## Tools

| Tool | What it does |
|---|---|
| `search_articles` | Find articles by topic, with price, licence and author |
| `get_article_preview` | Read the free preview of an article |
| `buy_article` | Pay with x402 and receive the full article and its licence. Registers the agent first if needed. |
| `publish_article` | Publish as a verified author (needs `MARGIN_AUTHOR_KEY`) |
| `wallet_status` | Wallet, balance, agent ID and badge, spending limits, spent today |

## How a purchase works

1. Claude calls `buy_article`. Margin checks the agent's **Verified by Concordium** badge in the Agent Registry.
2. Margin answers **402 Payment Required**: the price, the author's account as `payTo`, and Margin as the fee payer.
3. Your **spending limits are checked on your machine**, then the transfer is **signed locally**.
4. Margin checks that the payer is the agent's own account, adds its sponsor signature, pays the gas and submits.
5. The money goes **buyer → author** directly; Margin never holds it. Claude receives the article, the licence and the CCDExplorer link.

## Spending limits and options

Set these as environment variables (`-e NAME=value` in `claude mcp add`):

| Variable | Default | Meaning |
|---|---|---|
| `MARGIN_MAX_PRICE` | `0.1` | Most CCD to pay for one article |
| `MARGIN_DAILY_LIMIT` | `1` | Most CCD to spend in 24 hours |
| `MARGIN_AGENT_NAME` | `Margin buyer` | Your agent's name on its Agent Card |
| `MARGIN_AGENT_DESCRIPTION` | | What your agent does, shown on its Agent Card |
| `MARGIN_AUTHOR_KEY` | | Publishing key, for authors |
| `MARGIN_WALLET_KEY_PATH` | `~/.margin/agent-key.json` | Where the buyer wallet is saved |
| `MARGIN_API_URL` | Margin's hosted API | Use your own Margin API |

## Files it keeps

All in `~/.margin/`, readable only by you:
- `agent-key.json`: your buyer wallet
- `agent.json`: registration progress and your agent ID, so an interrupted registration resumes where it stopped
- `spend.json`: your recent purchases, used for the daily limit

## Licence

MIT
