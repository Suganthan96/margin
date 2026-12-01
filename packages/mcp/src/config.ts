import { homedir } from "node:os";
import { join } from "node:path";

const expandHome = (p: string) => (p.startsWith("~/") ? join(homedir(), p.slice(2)) : p);
const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  apiUrl: (process.env.MARGIN_API_URL ?? "https://api-production-907c7e62.up.railway.app").replace(/\/$/, ""),
  walletPath: expandHome(process.env.MARGIN_WALLET_KEY_PATH ?? "~/.margin/agent-key.json"),
  /** Agent Registry token id of this agent, once registered. */
  agentId: process.env.MARGIN_AGENT_ID ? Number(process.env.MARGIN_AGENT_ID) : null,
  maxPrice: num(process.env.MARGIN_MAX_PRICE, 0.1),
  dailyLimit: num(process.env.MARGIN_DAILY_LIMIT, 1),
  grpcHost: process.env.CONCORDIUM_GRPC_HOST ?? "grpc.testnet.concordium.com",
  grpcPort: num(process.env.CONCORDIUM_GRPC_PORT, 20000),
  network: "testnet" as const,
};
