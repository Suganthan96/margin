import type { Metadata } from "next";
import Link from "next/link";
import { DataTable, SectionTitle, StatRow, StatusPill } from "@/components/dash";
import { AuthorName } from "@/components/ui";
import { listArticles } from "@/lib/api";
import { age, ccd, licenceLabel, words, wrap } from "@/lib/format";

export const metadata: Metadata = { title: "Articles" };
export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  const items = await listArticles();
  const reads = items.reduce((t, i) => t + i.reads, 0);
  const paid = items.reduce((t, i) => t + i.earned, 0);
  const authors = new Set(items.map((i) => i.author.id)).size;
  const verifiedAuthors = new Set(items.filter((i) => i.author.verified).map((i) => i.author.id)).size;

  return (
    <div className={`${wrap} pb-16 pt-6`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-5xl font-medium tracking-tight">Articles</h1>
          <p className="mt-3 max-w-xl text-grey">
            Written by people. Read by verified agents, one paid read at a time. Humans see previews; agents with the
            badge buy the full text.
          </p>
        </div>
        <StatusPill />
      </div>

      <div className="mt-10 border-t border-line pt-8">
        <StatRow
          items={[
            { label: "Articles", value: items.length, sub: "all on sale" },
            { label: "Authors", value: authors, sub: verifiedAuthors === authors ? "every one a verified human" : `${verifiedAuthors} verified with Concordium ID` },
            { label: "Paid reads", value: reads, sub: "by badge-carrying agents" },
            {
              label: "Paid to authors",
              value: <span className="text-red">{ccd(paid)}<span className="ml-1.5 text-lg text-grey">CCD</span></span>,
              sub: "straight to their wallets",
            },
          ]}
        />
      </div>

      <section className="mt-14">
        <SectionTitle aside="Newest first">On the shelf</SectionTitle>
        {items.length === 0 ? (
          <p className="text-grey">No articles yet.</p>
        ) : (
          <DataTable
            head={[
              { label: "Article" },
              { label: "Licence" },
              { label: "Length", align: "right" },
              { label: "Age", align: "right" },
              { label: "Reads", align: "right" },
              { label: "Paid to author", align: "right" },
              { label: "Price", align: "right" },
            ]}
          >
            {items.map(({ article, author, reads, earned }) => (
              <tr key={article.id}>
                <td>
                  <Link href={`/articles/${article.id}`} className="font-display text-lg font-medium underline decoration-red-100 underline-offset-4 hover:text-red">
                    {article.title}
                  </Link>
                  <div className="mt-0.5"><AuthorName author={author} /></div>
                </td>
                <td className="text-grey">{licenceLabel[article.licence]}</td>
                <td className="text-right font-mono tabular-nums text-grey">{words(article.words)} words</td>
                <td className="text-right text-grey">{age(article.publishedAt)}</td>
                <td className="text-right font-mono tabular-nums">{reads}</td>
                <td className={`text-right font-mono tabular-nums ${earned > 0 ? "text-red" : "text-grey"}`}>{ccd(earned)}</td>
                <td className="text-right">
                  <span className="rounded-full bg-red-50 px-3 py-1 font-mono text-red tabular-nums">{ccd(article.price)}</span>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>
    </div>
  );
}
