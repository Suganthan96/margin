/**
 * `margin402-mcp setup`: asks for the buyer account and its private key in the terminal,
 * checks on Concordium testnet that the key controls the account, then saves it locally.
 * The key is typed hidden, never printed, and never sent anywhere except to derive the public key locally.
 */
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { config } from "./config.js";
import { checkOnChain, isAddress, parseKeyInput, saveWallet } from "./wallet.js";

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;

async function ask(q: string) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const a = await rl.question(q);
  rl.close();
  return a.trim();
}

/** Reads a line without echoing it. */
function askHidden(q: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error("setup must be run in an interactive terminal"));
    stdout.write(q);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          done();
          return resolve(value.trim());
        }
        if (ch === "\u0003") {
          done();
          stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        stdout.write("•");
      }
    };
    const done = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    stdin.on("data", onData);
  });
}

export async function setup() {
  console.log(`\n  Margin — buyer wallet setup ${dim("(Concordium testnet)")}\n`);
  console.log(dim("  Your private key stays on this computer. It is checked locally and saved to"));
  console.log(dim(`  ${config.walletPath} (readable only by you).\n`));

  if (existsSync(config.walletPath)) {
    const again = await ask(`  A wallet is already saved. Replace it? (y/N) `);
    if (!/^y/i.test(again)) return console.log("  Kept the existing wallet.\n");
  }

  let address = "";
  while (!isAddress(address)) {
    address = await ask("  Buyer account address: ");
    if (!isAddress(address)) console.log(red("  That isn't a Concordium address (50 characters, starts with 3 or 4).\n"));
  }

  let key: ReturnType<typeof parseKeyInput> = null;
  while (!key) {
    key = parseKeyInput(await askHidden("  Private key (hidden): "));
    if (!key) console.log(red("  That isn't a private key: paste the 64-character hex key from the wallet export.\n"));
    else if (key.address && key.address !== address) {
      console.log(red("  That key file belongs to a different account.\n"));
      key = null;
    }
  }

  process.stdout.write("  Checking on Concordium testnet… ");
  const wallet = { address, privateKey: key.privateKey };
  let result;
  try {
    result = await checkOnChain(wallet);
  } catch (e) {
    console.log(red("failed"));
    console.log(red(`  Couldn't read the account: ${(e as Error).message}\n`));
    process.exit(1);
  }
  if (!result.match) {
    console.log(red("no match"));
    console.log(red("  This key does not control that account. Nothing was saved.\n"));
    process.exit(1);
  }
  if (result.threshold > 1) {
    console.log(red("unsupported"));
    console.log(red(`  The account needs ${result.threshold} signatures; Margin supports single-key accounts.\n`));
    process.exit(1);
  }
  console.log(green("ok"));

  saveWallet(wallet);
  console.log(`\n  ${green("✓")} Key controls ${address.slice(0, 6)}…${address.slice(-4)}`);
  console.log(`  ${green("✓")} Balance: ${result.balance.toLocaleString()} CCD`);
  console.log(`  ${green("✓")} Saved to ${config.walletPath}\n`);
  console.log("  Next, add Margin to Claude Code:\n");
  console.log(dim("    claude mcp add margin -e MARGIN_API_URL=http://localhost:4000 -- npx -y margin402-mcp\n"));
}
