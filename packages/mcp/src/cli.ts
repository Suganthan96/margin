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
  console.log(`margin402-mcp — buy and publish articles on Margin from Claude

  npx margin402-mcp setup     Save your buyer wallet (asks for the address and private key, hidden)
  npx margin402-mcp register  Register your agent now (otherwise it happens on your first purchase)
  npx margin402-mcp           Start the MCP server (Claude runs this for you)

  claude mcp add margin -e MARGIN_API_URL=http://localhost:4000 -- npx -y margin402-mcp`);
} else {
  const { startServer } = await import("./server.js");
  await startServer();
}
