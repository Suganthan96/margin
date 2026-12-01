#!/usr/bin/env node
const command = process.argv[2];
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;

if (command === "setup") {
  const { setup } = await import("./setup.js");
  await setup();
} else if (command === "register") {
  // Optional: registration also happens automatically on the first purchase.
  const { ensureRegistered, loadAgent } = await import("./register.js");
  const { loadWallet } = await import("./wallet.js");
  const wallet = loadWallet();
  if (!wallet) {
    console.log(red("\n  No buyer wallet yet. Run `margin402-mcp setup` first.\n"));
    process.exit(1);
  }
  console.log("\n  Margin — registering your agent in the Concordium Agent Registry (testnet)\n");
  let name: string | undefined;
  let description: string | undefined;
  if (!loadAgent(wallet.address) && process.stdin.isTTY) {
    const { createInterface } = await import("node:readline/promises");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    name = (await rl.question("  Agent name (Enter for “Margin buyer”): ")).trim() || undefined;
    description = (await rl.question("  What does it do? (Enter for the default): ")).trim() || undefined;
    rl.close();
  }
  try {
    const s = await ensureRegistered(wallet, { name, description, log: (l) => console.log(`  ${l}`) });
    console.log(`\n  Agent #${s.tokenId} · ${s.name} · badge ${s.badge}\n`);
  } catch (e) {
    console.error(red(`\n  ${(e as Error).message}\n  Run the command again to continue from here.\n`));
    process.exit(1);
  }
} else if (command === "--help" || command === "-h" || command === "help") {
  console.log(`margin402-mcp: buy and publish articles on Margin from Claude (Concordium testnet)

  Buyers
    npx margin402-mcp setup       Save your buyer wallet: address, and private key (typed hidden, stays on this machine)
    npx margin402-mcp register    Register your agent now (otherwise it happens on your first purchase)
    claude mcp add margin -s user -- npx -y margin402-mcp

  Authors
    Verify at https://margin-eight-wheat.vercel.app/author/verify to get a publishing key, then:
    claude mcp add margin -s user -e MARGIN_AUTHOR_KEY=<your key> -- npx -y margin402-mcp

  npx margin402-mcp               Start the MCP server (Claude runs this for you)

  Options (environment): MARGIN_MAX_PRICE (0.1 CCD per article), MARGIN_DAILY_LIMIT (1 CCD per day),
  MARGIN_AGENT_NAME, MARGIN_AGENT_DESCRIPTION, MARGIN_API_URL, MARGIN_WALLET_KEY_PATH`);
} else {
  const { startServer } = await import("./server.js");
  await startServer();
}
