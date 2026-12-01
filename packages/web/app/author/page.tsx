import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCommand } from "@/components/copy-command";
import { Breakdown, DataTable, Explain, Panel, SectionTitle, ShareBar, StatRow, StatusPill, Tabs } from "@/components/dash";
import { EarningsTable } from "@/components/earnings-list";
import { Dot, TxLink, Verified } from "@/components/ui";
import { DEMO_AUTHOR_ID, getAuthorDashboard } from "@/lib/api";
import { age, ccd, day, licenceLabel, shortWallet, when, words, wrap } from "@/lib/format";

export const metadata: Metadata = { title: "Author dashboard" };
export const dynamic = "force-dynamic";

const TABS = [
  { key: "earnings", label: "Earnings" },
  { key: "articles", label: "Articles" },
  { key: "activity", label: "Activity" },
];

type Props = { searchParams: Promise<{ tab?: string; id?: string }> };

export default async function AuthorPage({ searchParams }: Props) {
  const sp = await searchParams;
  const requested = sp.tab;
  const authorId = Number(sp.id) > 0 ? Number(sp.id) : DEMO_AUTHOR_ID;
  const tab = TABS.some((t) => t.key === requested) ? requested! : "earnings";
  const data = await getAuthorDashboard(authorId);
  if (!data) notFound();
  const { author, total, articles, buyers, activity } = data;

  const allSales = articles.flatMap((a) => a.sales);
  const onChain = allSales.filter((s) => s.txHash).length;
  const onSale = articles.length;

  return (
    <div className={`${wrap} pb-16 pt-6`}>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm text-grey">Author dashboard</p>
          <h1 className="mt-1 font-display text-5xl font-medium tracking-tight">{author.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-grey">
            {author.verified ? (
              <Verified>verified human</Verified>
            ) : (
              <span>
                identity not yet verified ·{" "}
                <Link href="/author/verify" className="text-red underline decoration-red-100 underline-offset-4">
                  verify with Concordium
                </Link>
              </span>
            )}
            <span className="font-mono">{shortWallet(author.wallet)}</span>
            <span>joined {day(author.joinedAt)}</span>
          </p>
        </div>
        <StatusPill />
      </div>

      <div className="mt-8">
        <Tabs base={authorId === DEMO_AUTHOR_ID ? "/author" : `/author?id=${authorId}`} active={tab} tabs={TABS} />
      </div>

      {/* Stats */}
      <div className="mt-8 border-t border-line pt-8">
        <StatRow
          items={[
            { label: "Published", value: articles.length, sub: `${onSale} on sale` },
            { label: "Sales", value: allSales.length, sub: `from ${buyers.length} verified ${buyers.length === 1 ? "agent" : "agents"}` },
            {
              label: "Earned",
              value: <span className="text-red">{ccd(total)}<span className="ml-1.5 text-lg text-grey">CCD</span></span>,
              sub: allSales.length ? `${ccd(total / allSales.length)} per sale on average` : "no sales yet",
            },
            { label: "On chain", value: `${onChain} of ${allSales.length}`, sub: "sales with a transaction hash" },
          ]}
        />
      </div>

      {tab === "earnings" && (
        <div className="mt-12 grid gap-14">
          <Panel
            title="Earned, and where it went"
            aside={<><span>{allSales.length} transfers</span><StatusPill /></>}
          >
            <p className="text-lg">
              <b className="font-mono font-medium">{ccd(total)} CCD</b> earned, of which{" "}
              <b className="font-mono font-medium">{ccd(total)} CCD</b> went straight to your wallet in{" "}
              <b className="font-mono font-medium">{allSales.length}</b> {allSales.length === 1 ? "transfer" : "transfers"}.
            </p>
            {allSales[0] && (
              <p className="mt-2 text-sm text-grey">
                latest transfer: <TxLink hash={[...allSales].sort((a, b) => b.time.localeCompare(a.time))[0].txHash} />
              </p>
            )}
            <div className="mt-8">
              <Breakdown
                items={[
                  { label: "earned", value: `${ccd(total)} CCD`, sub: `from ${allSales.length} paid reads`, tone: "red" },
                  { label: "in your wallet", value: `${ccd(total)} CCD`, sub: "paid directly by each agent" },
                  { label: "network fees", value: "0.00 CCD", sub: "covered by Margin's sponsor", tone: "grey" },
                  { label: "platform fee", value: "0.00 CCD", sub: "free while on testnet", tone: "grey" },
                ]}
              />
            </div>
            <Explain summary="How a sale splits">
              <ul className="grid gap-2">
                <li><b className="text-ink">The agent pays the price</b>, for example 0.05 CCD, with x402.</li>
                <li><b className="text-ink">100% goes to your wallet</b> in the same transaction. Margin never holds it.</li>
                <li><b className="text-ink">The network fee is sponsored</b> by Margin, so it never comes out of your earnings.</li>
                <li><b className="text-ink">Nothing can be pulled back.</b> Once the transaction is on chain, the sale is final.</li>
              </ul>
            </Explain>
          </Panel>

          <section>
            <SectionTitle aside="Open an article to see each payment">Earnings by article</SectionTitle>
            <EarningsTable rows={articles} total={total} />
          </section>

          <section>
            <SectionTitle aside={`${buyers.length} verified ${buyers.length === 1 ? "agent" : "agents"}`}>Who&rsquo;s reading</SectionTitle>
            {buyers.length === 0 ? (
              <p className="text-grey">No readers yet.</p>
            ) : (
              <DataTable head={[{ label: "Agent" }, { label: "Badge" }, { label: "Reads", align: "right" }, { label: "Paid you", align: "right" }, { label: "Share" }, { label: "Last read", align: "right" }]}>
                {buyers
                  .sort((a, b) => b.spent - a.spent)
                  .map((b) => (
                    <tr key={b.agent.id}>
                      <td>
                        <Link href={`/agent/${b.agent.id}`} className="font-medium hover:text-red">{b.agent.name}</Link>
                        <span className="ml-2 font-mono text-xs text-grey">#{b.agent.id}</span>
                      </td>
                      <td>{b.agent.badge ? <Verified>Verified</Verified> : <span className="text-grey">None</span>}</td>
                      <td className="text-right font-mono tabular-nums">{b.reads}</td>
                      <td className="text-right font-mono tabular-nums text-red">{ccd(b.spent)}</td>
                      <td><ShareBar value={b.spent} max={total} /></td>
                      <td className="text-right text-grey">{age(b.lastRead)} ago</td>
                    </tr>
                  ))}
              </DataTable>
            )}
          </section>
        </div>
      )}

      {tab === "articles" && (
        <div className="mt-12 grid gap-14">
          <section>
            <SectionTitle aside={`${articles.length} published`}>Your articles</SectionTitle>
            <DataTable
              head={[
                { label: "Article" },
                { label: "Licence" },
                { label: "Length", align: "right" },
                { label: "Age", align: "right" },
                { label: "Reads", align: "right" },
                { label: "Earned", align: "right" },
                { label: "Price now", align: "right" },
              ]}
            >
              {[...articles]
                .sort((a, b) => b.article.publishedAt.localeCompare(a.article.publishedAt))
                .map(({ article, sales, earned }) => (
                  <tr key={article.id}>
                    <td>
                      <Link href={`/articles/${article.id}`} className="font-display text-lg font-medium underline decoration-red-100 underline-offset-4 hover:text-red">
                        {article.title}
                      </Link>
                    </td>
                    <td className="text-grey">{licenceLabel[article.licence]}</td>
                    <td className="text-right font-mono tabular-nums text-grey">{words(article.words)} words</td>
                    <td className="text-right text-grey">{age(article.publishedAt)}</td>
                    <td className="text-right font-mono tabular-nums">{sales.length}</td>
                    <td className={`text-right font-mono tabular-nums ${earned > 0 ? "text-red" : "text-grey"}`}>{ccd(earned)}</td>
                    <td className="text-right">
                      <span className="rounded-full bg-red-50 px-3 py-1 font-mono text-red tabular-nums">{ccd(article.price)}</span>
                    </td>
                  </tr>
                ))}
            </DataTable>
          </section>

          <Panel title="Publish from Claude">
            <p className="text-grey">
              Ask Claude to publish a Markdown file with a price and a licence. It appears here and on the marketplace straight away.
            </p>
            <div className="mt-5 grid max-w-xl grid-cols-1 gap-2">
              <CopyCommand command="Publish ./my-article.md on Margin for 0.05, summarise-only" tone="soft" />
            </div>
            <Explain summary="Licences explained">
              <ul className="grid gap-2">
                <li><b className="text-ink">Summarise only:</b> the agent may summarise the article for its owner, not republish it.</li>
                <li><b className="text-ink">Quote with credit:</b> short quotes are allowed if they name you and link back.</li>
                <li><b className="text-ink">Full use:</b> the buyer may use the text in full, still tied to an accountable owner.</li>
              </ul>
            </Explain>
          </Panel>
        </div>
      )}

      {tab === "activity" && (
        <section className="mt-12">
          <SectionTitle aside={`${activity.length} events`}>Activity</SectionTitle>
          <ol className="grid gap-1">
            {activity.map((item, i) => (
              <li key={`${item.kind}-${item.kind === "sale" ? item.sale.id : item.article.id}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl py-3">
                <Dot live={i === 0} />
                {item.kind === "sale" ? (
                  <>
                    <span className="min-w-0 grow">
                      <Link href={`/agent/${item.agent.id}`} className="font-medium hover:underline">Agent #{item.agent.id}</Link>{" "}
                      <span className="text-grey">paid you for</span>{" "}
                      <span className="font-display italic">{item.article.title}</span>
                    </span>
                    <span className="font-mono text-red tabular-nums">+{ccd(item.sale.amount)}</span>
                    <TxLink hash={item.sale.txHash} />
                  </>
                ) : (
                  <span className="min-w-0 grow">
                    <span className="text-grey">You published</span>{" "}
                    <Link href={`/articles/${item.article.id}`} className="font-display italic hover:underline">{item.article.title}</Link>{" "}
                    <span className="text-grey">at {ccd(item.article.price)} per read</span>
                  </span>
                )}
                <span className="w-36 text-right text-sm text-grey tabular-nums">{when(item.time)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
