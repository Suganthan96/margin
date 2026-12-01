import Link from "next/link";
import type { ReactNode } from "react";
import { usingExampleData } from "@/lib/api";

/** Pill tabs driven by ?tab= so each view has its own link. */
export function Tabs({ base, active, tabs }: { base: string; active: string; tabs: { key: string; label: string }[] }) {
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={`${base}${base.includes("?") ? "&" : "?"}tab=${t.key}`}
          aria-current={active === t.key ? "page" : undefined}
          scroll={false}
          className={`rounded-full px-4 py-2 text-sm transition-colors ${
            active === t.key ? "bg-red-50 font-medium text-ink" : "text-grey hover:text-ink"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function StatRow({ items }: { items: { label: string; value: ReactNode; sub: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
      {items.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-grey">{s.label}</dt>
          <dd className="mt-1.5 font-mono text-3xl tabular-nums sm:text-4xl">{s.value}</dd>
          <dd className="mt-1 text-sm text-grey">{s.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Live" when reading the real API, "Example" otherwise. */
export function StatusPill({ children }: { children?: ReactNode }) {
  return (
    <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-red">
      {children ?? (usingExampleData ? "Example" : "Live")}
    </span>
  );
}

export function Panel({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[32px] bg-soft p-6 sm:p-9">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-medium sm:text-3xl">{title}</h2>
        <div className="flex items-center gap-3 text-sm text-grey">{aside}</div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Breakdown({
  items,
}: {
  items: { label: string; value: ReactNode; sub: string; tone?: "red" | "ink" | "grey" }[];
}) {
  const tones = { red: "text-red", ink: "text-ink", grey: "text-grey" };
  return (
    <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((b) => (
        <div key={b.label} className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">{b.label}</span>
            <StatusPill />
          </div>
          <p className={`mt-2 font-mono text-2xl tabular-nums ${tones[b.tone ?? "ink"]}`}>{b.value}</p>
          <p className="mt-1 text-sm text-grey">{b.sub}</p>
        </div>
      ))}
    </div>
  );
}

export function Explain({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group mt-7">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-full bg-paper px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-grey hover:text-ink [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open:rotate-90">▸</span>
        {summary}
      </summary>
      <div className="mt-4 max-w-2xl text-sm text-grey">{children}</div>
    </details>
  );
}

export function ShareBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <span className="flex items-center gap-3">
      <span className="h-2 w-24 overflow-hidden rounded-full bg-red-50" role="img" aria-label={`${pct}%`}>
        <span className="block h-full rounded-full bg-red" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-9 text-right font-mono text-xs tabular-nums text-grey">{pct}%</span>
    </span>
  );
}

/** Table shell: soft header band, quiet dividers, scrolls sideways on small screens. */
export function DataTable({ head, children }: { head: { label: string; align?: "right" }[]; children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={h.label + i}
                scope="col"
                className={`bg-red-50 px-4 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-grey first:rounded-l-full last:rounded-r-full ${
                  h.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-line [&_td]:px-4 [&_td]:py-4">{children}</tbody>
      </table>
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
      <h2 className="font-display text-2xl font-medium sm:text-3xl">{children}</h2>
      {aside && <div className="text-sm text-grey">{aside}</div>}
    </div>
  );
}
