"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { age, ccd, licenceLabel, when } from "@/lib/format";
import type { AuthorDashboard } from "@/lib/types";
import { TxLink, Verified } from "./ui";

/** Earnings per article. Click a row to open each payment behind it. */
export function EarningsTable({ rows, total }: { rows: AuthorDashboard["articles"]; total: number }) {
  const [open, setOpen] = useState<number | null>(rows.find((r) => r.sales.length)?.article.id ?? null);

  if (!rows.length) return <p className="text-grey">No articles yet. Publish your first one from Claude.</p>;

  const head = ["Article", "Licence", "Price", "Sales", "Earned", "Share", "Last sale"];

  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[820px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={`bg-red-50 px-4 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-grey first:rounded-l-full last:rounded-r-full ${
                  i >= 2 && i !== 5 ? "text-right" : "text-left"
                }`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ article, sales, earned }) => {
            const isOpen = open === article.id;
            const pct = total > 0 ? Math.round((earned / total) * 100) : 0;
            return (
              <Fragment key={article.id}>
                <tr className="[&>td]:border-b [&>td]:border-line [&>td]:px-4 [&>td]:py-4">
                  <td>
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : article.id)}
                      disabled={!sales.length}
                      aria-expanded={isOpen}
                      className="flex items-baseline gap-2 text-left font-display text-lg font-medium disabled:cursor-default"
                    >
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red-50 font-sans text-xs text-red">
                        {sales.length ? (isOpen ? "−" : "+") : "·"}
                      </span>
                      {article.title}
                    </button>
                  </td>
                  <td className="text-grey">{licenceLabel[article.licence]}</td>
                  <td className="text-right font-mono tabular-nums">{ccd(article.price)}</td>
                  <td className="text-right font-mono tabular-nums">{sales.length}</td>
                  <td className={`text-right font-mono tabular-nums ${earned > 0 ? "text-red" : "text-grey"}`}>{ccd(earned)}</td>
                  <td>
                    <span className="flex items-center gap-3">
                      <span className="h-2 w-20 overflow-hidden rounded-full bg-red-50">
                        <span className="block h-full rounded-full bg-red" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="font-mono text-xs tabular-nums text-grey">{pct}%</span>
                    </span>
                  </td>
                  <td className="text-right text-grey">{sales[0] ? `${age(sales[0].time)} ago` : "—"}</td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={head.length} className="border-b border-line px-0 py-3">
                      <ul className="grid gap-1 rounded-3xl bg-red-50/60 px-6 py-3">
                        {sales.map((s) => (
                          <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_70px_150px_150px] items-baseline gap-4 py-1.5">
                            <Link href={`/agent/${s.agent.id}`} className="min-w-0 truncate hover:underline">
                              <Verified>Agent #{s.agent.id}</Verified> <span className="text-grey">{s.agent.name}</span>
                            </Link>
                            <span className="text-right font-mono tabular-nums">{ccd(s.amount)}</span>
                            <TxLink hash={s.txHash} />
                            <span className="text-right text-grey tabular-nums">{when(s.time)}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
