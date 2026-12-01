import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCommand } from "@/components/copy-command";
import { Breakdown, DataTable, Explain, Panel, SectionTitle, StatRow, StatusPill, Tabs } from "@/components/dash";
import { AuthorName, TxLink, Verified } from "@/components/ui";
import { getAgentDashboard } from "@/lib/api";
import { age, ccd, day, licenceLabel, shortWallet, when, wrap } from "@/lib/format";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "purchases", label: "Purchases" },
  { key: "spending", label: "Spending" },
  { key: "identity", label: "Identity" },
];

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };

async function load(params: Props["params"]) {
  const id = Number((await params).id);
  return Number.isInteger(id) ? getAgentDashboard(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load(params);
  return { title: data ? `${data.agent.name} · Agent #${data.agent.id}` : "Agent" };
}

export default async function AgentPage({ params, searchParams }: Props) {
  const requested = (await searchParams).tab;
  const tab = TABS.some((t) => t.key === requested) ? requested! : "purchases";
  const data = await load(params);
  if (!data) notFound();
  const { agent, total, spentToday, purchases } = data;

  const authorsPaid = new Set(purchases.map((p) => p.author.id)).size;
  const leftToday = Math.max(0, agent.dailyLimit - spentToday);
  const usedPct = agent.dailyLimit > 0 ? Math.min(100, Math.round((spentToday / agent.dailyLimit) * 100)) : 0;
  const base = `/agent/${agent.id}`;

  return (
    <div className={`${wrap} pb-16 pt-6`}>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm text-grey">Agent dashboard</p>
          <h1 className="mt-1 font-display text-5xl font-medium tracking-tight">{agent.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-grey">
            <span className="font-mono">Agent Registry #{agent.id}</span>
            {agent.badge ? <Verified>Verified by Concordium</Verified> : <span>No badge</span>}
            <span className="font-mono">{shortWallet(agent.wallet)}</span>
          </p>
        </div>
        <StatusPill />
      </div>

      <div className="mt-8">
        <Tabs base={base} active={tab} tabs={TABS} />
      </div>

      {/* Stats */}
      <div className="mt-8 border-t border-line pt-8">
        <StatRow
          items={[
            { label: "Purchases", value: purchases.length, sub: `from ${authorsPaid} verified ${authorsPaid === 1 ? "author" : "authors"}` },
            {
              label: "Spent",
              value: <span className="text-red">{ccd(total)}<span className="ml-1.5 text-lg text-grey">CCD</span></span>,
              sub: purchases.length ? `${ccd(total / purchases.length)} per article on average` : "nothing yet",
            },
            { label: "Today", value: ccd(spentToday), sub: `of ${ccd(agent.dailyLimit)} daily limit` },
            { label: "Badge", value: agent.badge ? "Verified" : "None", sub: `Agent Registry #${agent.id}` },
          ]}
        />
      </div>

      {tab === "purchases" && (
        <div className="mt-12 grid gap-14">
          <Panel title="Spent, and where it went" aside={<><span>{purchases.length} payments</span><StatusPill /></>}>
            <p className="text-lg">
              <b className="font-mono font-medium">{ccd(total)} CCD</b> spent on{" "}
              <b className="font-mono font-medium">{purchases.length}</b> {purchases.length === 1 ? "article" : "articles"}. All of it went
              straight to <b className="font-mono font-medium">{authorsPaid}</b> {authorsPaid === 1 ? "author" : "authors"}, and every fee was sponsored.
            </p>
            <div className="mt-8">
              <Breakdown
                items={[
                  { label: "spent", value: `${ccd(total)} CCD`, sub: `across ${purchases.length} paid reads`, tone: "red" },
                  { label: "to authors", value: `${ccd(total)} CCD`, sub: "100% of every payment" },
                  { label: "fees you paid", value: "0.00 CCD", sub: "covered by Margin's sponsor", tone: "grey" },
                  { label: "left today", value: `${ccd(leftToday)} CCD`, sub: `before the ${ccd(agent.dailyLimit)} daily limit` },
                ]}
              />
            </div>
            <Explain summary="How a purchase works">
              <ul className="grid gap-2">
                <li><b className="text-ink">Your agent asks for an article</b> with its Agent Registry ID and a signed request.</li>
                <li><b className="text-ink">Margin checks the badge</b> and replies with a price (HTTP 402).</li>
                <li><b className="text-ink">Your agent pays the author directly</b> with x402, within your limits. Margin&rsquo;s sponsor pays the fee.</li>
                <li><b className="text-ink">The full article arrives</b> with its licence, and the sale is recorded on both dashboards.</li>
              </ul>
            </Explain>
          </Panel>

          <section>
            <SectionTitle aside="Same transaction the author sees">Purchases</SectionTitle>
            {purchases.length === 0 ? (
              <p className="text-grey">No purchases yet.</p>
            ) : (
              <DataTable
                head={[
                  { label: "Article" },
                  { label: "Author" },
                  { label: "Licence" },
                  { label: "Paid", align: "right" },
                  { label: "Transaction" },
                  { label: "When", align: "right" },
                ]}
              >
                {purchases.map(({ sale, article, author }) => (
                  <tr key={sale.id}>
                    <td>
                      <Link href={`/articles/${article.id}`} className="font-display text-lg font-medium underline decoration-red-100 underline-offset-4 hover:text-red">
                        {article.title}
                      </Link>
                    </td>
                    <td><AuthorName author={author} /></td>
                    <td className="text-grey">{licenceLabel[article.licence]}</td>
                    <td className="text-right font-mono tabular-nums text-red">{ccd(sale.amount)}</td>
                    <td><TxLink hash={sale.txHash} /></td>
                    <td className="text-right text-grey" title={when(sale.time)}>{age(sale.time)} ago</td>
                  </tr>
                ))}
              </DataTable>
            )}
          </section>
        </div>
      )}

      {tab === "spending" && (
        <div className="mt-12 grid gap-14">
          <Panel title="Spending limits" aside={<StatusPill />}>
            <div className="grid gap-10 sm:grid-cols-2">
              <div>
                <p className="text-sm">Today</p>
                <p className="mt-2 font-mono text-3xl tabular-nums">
                  {ccd(spentToday)} <span className="text-lg text-grey">/ {ccd(agent.dailyLimit)} CCD</span>
                </p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper">
                  <div className="h-full rounded-full bg-red" style={{ width: `${usedPct}%` }} />
                </div>
                <p className="mt-2 text-sm text-grey">{usedPct}% of the daily limit used, resets every 24 hours</p>
              </div>
              <div>
                <p className="text-sm">Most it will pay for one article</p>
                <p className="mt-2 font-mono text-3xl tabular-nums">
                  {ccd(agent.maxPerArticle)} <span className="text-lg text-grey">CCD</span>
                </p>
                <p className="mt-2 text-sm text-grey">Anything more expensive is skipped, never paid.</p>
              </div>
            </div>
            <Explain summary="Why limits matter">
              Agents that move money need hard limits. If someone tricks your agent with a hidden instruction, the most it can
              ever spend is what you set here, and only with authors who are verified people.
            </Explain>
          </Panel>

          <section>
            <SectionTitle>Change your limits</SectionTitle>
            <p className="max-w-2xl text-grey">Limits live in your agent&rsquo;s MCP settings, on your machine. Margin can&rsquo;t raise them.</p>
            <div className="mt-5 grid max-w-2xl grid-cols-1 gap-2">
              <CopyCommand command="MARGIN_MAX_PRICE=0.10  MARGIN_DAILY_LIMIT=1.00" tone="soft" />
            </div>
          </section>
        </div>
      )}

      {tab === "identity" && (
        <div className="mt-12 grid gap-14">
          <Panel title="Agent Card" aside={<StatusPill />}>
            <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
              <Field label="Name">{agent.name}</Field>
              <Field label="What it does">{agent.description}</Field>
              <Field label="Agent Registry ID"><span className="font-mono">#{agent.id}</span></Field>
              <Field label="Badge">
                {agent.badge ? (
                  <span>
                    <Verified>Verified by Concordium</Verified>
                    {agent.badgeAddress && (
                      <a
                        href={`https://agent-registry-mcp.concordium.com/v1/check-badge/${agent.badgeAddress}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block font-mono text-sm underline decoration-red-100 underline-offset-4 hover:text-red"
                      >
                        {agent.badgeAddress} ↗
                      </a>
                    )}
                  </span>
                ) : (
                  "None"
                )}
              </Field>
              <Field label="Owner">
                {agent.ownerVerified ? <Verified>identity-backed Concordium account</Verified> : "Not verified"}
              </Field>
              <Field label="Wallet"><span className="break-all font-mono text-sm">{agent.wallet}</span></Field>
              <Field label="Registered">{day(agent.registeredAt)} · {age(agent.registeredAt)} ago</Field>
              <Field label="Standard">CIS-8004 Agent Registry · ERC-8004 Agent Card</Field>
            </dl>
            <Explain summary="What the badge proves">
              The badge shows that this agent is registered in Concordium&rsquo;s Agent Registry, is active, and that its
              published card is exactly the one anchored on chain. It is owned by a Concordium account, and every Concordium
              account is created from a verified identity. Margin and the authors never see who that is; the identity can only
              be revealed through Concordium&rsquo;s lawful disclosure process. Anyone can re-check the badge with the link above.
            </Explain>
          </Panel>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-grey">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
