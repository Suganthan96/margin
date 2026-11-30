import type { ReactNode } from "react";
import { wrap } from "@/lib/format";

/** Small red label + serif heading + optional intro, used by every landing section. */
export function SectionHead({
  eyebrow,
  title,
  intro,
  center = false,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-red">
        <span aria-hidden className="size-1.5 rounded-full bg-red" />
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-4xl font-medium leading-[1.1] tracking-tight sm:text-5xl">{title}</h2>
      {intro && <p className="mt-4 text-lg text-grey">{intro}</p>}
    </div>
  );
}

export function Section({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`${wrap} scroll-mt-8 py-20 sm:py-28 ${className}`}>
      {children}
    </section>
  );
}

export function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="group py-4">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 font-display text-xl font-medium sm:text-2xl [&::-webkit-details-marker]:hidden">
        {q}
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-red-50 font-sans text-base text-red transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="mt-3 max-w-2xl text-grey">{children}</div>
    </details>
  );
}
