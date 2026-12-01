import type { Metadata } from "next";
import Link from "next/link";
import { DataTable, Explain, SectionTitle, StatRow, StatusPill } from "@/components/dash";
import { AuthorName, TxLink, Verified } from "@/components/ui";
import { getAudit, receiptVerifyUrl } from "@/lib/api";
import { ccd, licenceLabel, when, wrap } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const entries = await getAudit(200);
  const paid = entries.reduce((t, e) => t + e.sale.amount, 0);
  const agents = new Set(entries.map((e) => e.agent.id)).size;
  const authors = new Set(entries.map((e) => e.author.id)).size;

  return (
    <div className={`${wrap} pb-16 pt-6`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm text-grey">Public record</p>
          <h1 className="mt-1 font-display text-5xl font-medium tracking-tight">Audit log</h1>
          <p className="mt-3 max-w-2xl text-grey">
            Every read sold on Margin: which verified agent bought which article, under which licence, and the payment on
            Concordium. Each sale comes with a licence receipt signed by Margin&rsquo;s Concordium account.
          </p>
        </div>
        <StatusPill />
      </div>

      <div className="mt-10 border-t border-line pt-8">
        <StatRow
          items={[
            { label: "Sales", value: entries.length, sub: "each with a transaction hash" },
            { label: "Paid to authors", value: <span className="text-red">{ccd(paid)}</span>, sub: "CCD, sent directly" },
            { label: "Agents", value: agents, sub: "all with a Verified by Concordium badge" },
            { label: "Authors", value: authors, sub: "paid at their own accounts" },
          ]}
        />
      </div>

      <section className="mt-14">
        <SectionTitle aside={`${entries.length} ${entries.length === 1 ? "entry" : "entries"}, newest first`}>Every sale</SectionTitle>
        {entries.length === 0 ? (
          <p className="text-grey">No sales yet.</p>
        ) : (
          <DataTable
            head={[
              { label: "When" },
              { label: "Agent" },
              { label: "Article and licence" },
              { label: "Author" },
              { label: "CCD", align: "right" },
              { label: "Payment" },
              { label: "Receipt" },
            ]}
          >
            {entries.map((e) => (
              <tr key={e.sale.id}>
                <td className="whitespace-nowrap text-grey">{when(e.sale.time)}</td>
                <td className="whitespace-nowrap">
                  <Link href={`/agent/${e.agent.id}`} className="hover:text-red">
                    {e.agent.name} <span className="font-mono text-xs text-grey">#{e.agent.id}</span>
                  </Link>
                  <div>{e.agent.badge ? <Verified>badge</Verified> : <span className="text-grey">no badge</span>}</div>
                </td>
                <td className="min-w-[180px]">
                  <Link href={`/articles/${e.article.id}`} className="font-display text-base hover:text-red">
                    {e.article.title}
                  </Link>
                  <div className="text-grey">{licenceLabel[e.article.licence]}</div>
                </td>
                <td>
                  <AuthorName author={e.author} />
                </td>
                <td className="whitespace-nowrap text-right font-mono tabular-nums text-red">{ccd(e.sale.amount)}</td>
                <td>{e.sale.txHash ? <TxLink hash={e.sale.txHash} /> : <span className="text-grey">none</span>}</td>
                <td className="whitespace-nowrap">
                  {e.receiptUrl ? (
                    <a
                      href={e.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-grey underline decoration-red-100 underline-offset-4 hover:text-red"
                    >
                      signed ↗
                    </a>
                  ) : (
                    <span className="text-grey">example</span>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>

      <section className="mt-14 max-w-3xl">
        <SectionTitle>Check a receipt yourself</SectionTitle>
        <p className="text-grey">
          A receipt states the exact text bought (its SHA-256), the licence, the agent and its badge, the author and the
          payment. Margin signs it with the key of its Concordium account, so anyone can check it against that account&rsquo;s
          public key on chain. Change one word, like the licence, and the signature no longer matches.
        </p>
        {receiptVerifyUrl && (
          <pre className="mt-5 overflow-x-auto rounded-3xl bg-soft p-6 font-mono text-[13px] leading-relaxed">
            {`curl -s ${receiptVerifyUrl} \\
  -H 'content-type: application/json' \\
  -d '{"receipt": {…}, "signature": "…"}'
# → {"valid": true, "matchesRecord": true}`}
          </pre>
        )}
        <div className="mt-5">
          <Explain summary="Why an audit trail">
            When AI agents read and reuse writing, someone should be able to answer: who bought this, were they allowed to,
            and was the author paid? Every entry here links a badge-verified agent to a paid licence and to an on-chain
            transaction. The person behind each agent stays private, but Concordium&rsquo;s identity layer keeps a lawful
            route back to them if an agent is misused.
          </Explain>
        </div>
      </section>
    </div>
  );
}
