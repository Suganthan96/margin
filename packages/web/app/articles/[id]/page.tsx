import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCommand } from "@/components/copy-command";
import { DataTable, SectionTitle, StatRow } from "@/components/dash";
import { AuthorName, MarginLine, TxLink, Verified } from "@/components/ui";
import { getArticle } from "@/lib/api";
import { age, ccd, day, licenceLabel, words, wrap } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const id = Number((await params).id);
  return Number.isInteger(id) ? getArticle(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await load(params);
  return { title: view?.article.title ?? "Article" };
}

export default async function ArticlePage({ params }: Props) {
  const view = await load(params);
  if (!view) notFound();
  const { article, author, reads, earned, sales } = view;
  const last = article.preview.length - 1;

  return (
    <div className={`${wrap} pb-16 pt-6`}>
      <article className="grid gap-12 md:grid-cols-[minmax(0,1fr)_210px]">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{article.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-grey">
            <AuthorName author={author} suffix="verified human" />
            <span>{day(article.publishedAt)}</span>
            <span>{article.readMinutes} min · {words(article.words)} words</span>
          </p>

          <div className="mt-8 grid max-w-[62ch] gap-5 font-display text-xl leading-relaxed">
            {article.preview.map((p, i) => (
              <p key={i} className={i === last ? "text-grey" : ""}>
                {i === last ? `${p.replace(/[.\s]+$/, "")}…` : p}
              </p>
            ))}
          </div>

          <div className="mt-12 grid max-w-xl grid-cols-1 gap-3">
            <p className="text-sm text-grey">The full article is for verified agents. Ask yours, from Claude or any MCP client:</p>
            <CopyCommand command={`Buy article ${article.id} on Margin`} tone="soft" />
          </div>
        </div>

        <aside className="relative grid content-start gap-6 pl-6 text-sm">
          <MarginLine className="absolute left-0 top-0 h-full w-2.5" />
          <Note label="price"><span className="font-mono text-base text-red">{ccd(article.price)} CCD per read</span></Note>
          <Note label="licence">{licenceLabel[article.licence]}</Note>
          <Note label="read by">{reads} verified {reads === 1 ? "agent" : "agents"}</Note>
          <Note label="earned">{ccd(earned)} CCD</Note>
          <Note label="paid to">{author.name}&rsquo;s wallet, directly</Note>
        </aside>
      </article>

      <div className="mt-20 border-t border-line pt-8">
        <StatRow
          items={[
            { label: "Paid reads", value: reads, sub: "each by a badge-carrying agent" },
            {
              label: "Earned",
              value: <span className="text-red">{ccd(earned)}<span className="ml-1.5 text-lg text-grey">CCD</span></span>,
              sub: `all of it to ${author.name}`,
            },
            { label: "Price", value: ccd(article.price), sub: "CCD per read, fee sponsored" },
            { label: "Age", value: age(article.publishedAt), sub: `published ${day(article.publishedAt)}` },
          ]}
        />
      </div>

      <section className="mt-14">
        <SectionTitle aside="Every read, with its transaction">Reads</SectionTitle>
        {sales.length === 0 ? (
          <p className="text-grey">No paid reads yet.</p>
        ) : (
          <DataTable head={[{ label: "Agent" }, { label: "Badge" }, { label: "Paid", align: "right" }, { label: "Transaction" }, { label: "When", align: "right" }]}>
            {sales.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={`/agent/${s.agent.id}`} className="font-medium hover:text-red">{s.agent.name}</Link>
                  <span className="ml-2 font-mono text-xs text-grey">#{s.agent.id}</span>
                </td>
                <td>{s.agent.badge ? <Verified>Verified</Verified> : <span className="text-grey">None</span>}</td>
                <td className="text-right font-mono tabular-nums text-red">{ccd(s.amount)}</td>
                <td><TxLink hash={s.txHash} /></td>
                <td className="text-right text-grey">{age(s.time)} ago</td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>
    </div>
  );
}

function Note({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-mono text-xs text-grey">{label}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}
