import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ccd, explorerTx, shortHash } from "@/lib/format";

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-display text-2xl font-medium">
      <span aria-hidden className="size-2.5 rounded-full bg-red" />
      Margin
    </Link>
  );
}

type ButtonProps = ComponentProps<typeof Link> & { tone?: "red" | "soft" | "white" };

export function ButtonLink({ tone = "soft", className = "", ...props }: ButtonProps) {
  const tones = {
    red: "bg-red text-paper hover:bg-red-700",
    soft: "bg-soft text-ink hover:bg-red-50",
    white: "bg-paper text-red hover:bg-red-50",
  };
  return (
    <Link
      {...props}
      className={`inline-flex items-center rounded-full px-5 py-3 text-sm font-medium transition-colors ${tones[tone]} ${className}`}
    />
  );
}

export function Verified({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap text-sm text-red">✓ {children}</span>;
}

/** An author's name, marked verified only once they've proven it with Concordium ID. */
export function AuthorName({ author, suffix }: { author: { name: string; verified: boolean }; suffix?: string }) {
  if (author.verified) return <Verified>{author.name}{suffix ? ` · ${suffix}` : ""}</Verified>;
  return (
    <span className="whitespace-nowrap text-sm">
      {author.name} <span className="text-grey">· identity not yet verified</span>
    </span>
  );
}

export function Price({ amount, className = "" }: { amount: number; className?: string }) {
  return (
    <span className={`whitespace-nowrap rounded-full bg-red-50 px-3 py-1 font-mono text-sm text-red tabular-nums ${className}`}>
      {ccd(amount)}
    </span>
  );
}

export function TxLink({ hash }: { hash: string }) {
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noopener noreferrer"
      title={hash}
      className="whitespace-nowrap font-mono text-xs text-grey underline decoration-red-100 underline-offset-4 hover:text-red"
    >
      {shortHash(hash)} ↗
    </a>
  );
}

/** Soft red organic shape used behind the hero image and totals. */
export function Blob({ className = "", variant = 0 }: { className?: string; variant?: 0 | 1 | 2 }) {
  const paths = [
    "M318 34c86 18 168 84 186 170 19 88-30 178-108 226-79 49-186 56-268 16C46 406-6 318 2 236 10 150 74 74 152 42c52-21 110-19 166-8z",
    "M24 14C80-2 210 0 272 18c30 9 30 70 18 92-14 24-90 22-150 20C78 128 14 124 4 92-6 58 0 22 24 14z",
    "M20 18C70 0 220 4 276 22c26 9 26 64 14 88-14 22-96 20-156 18C76 126 10 120 4 90-4 56 0 26 20 18z",
  ];
  const box = variant === 0 ? "0 0 520 480" : "0 0 300 130";
  return (
    <svg viewBox={box} preserveAspectRatio="none" aria-hidden className={className}>
      <path d={paths[variant]} className="fill-red-50" />
    </svg>
  );
}

/** A big number sitting on a soft blob. */
export function Total({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="relative inline-block py-6 pl-7 pr-12">
      <Blob variant={1} className="absolute inset-0 h-full w-full" />
      <div className="relative">
        <p className="text-sm text-grey">{label}</p>
        <p className="font-display text-5xl font-medium leading-none text-red sm:text-6xl">
          {ccd(amount)} <span className="font-mono text-base text-grey">CCD</span>
        </p>
      </div>
    </div>
  );
}

/** Hand-drawn red margin rule. */
export function MarginLine({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 200" preserveAspectRatio="none" aria-hidden className={className}>
      <path
        d="M5 2 C 2 60, 8 130, 5 198"
        className="stroke-red"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Dot({ live = false }: { live?: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-2 size-2 shrink-0 rounded-full ${live ? "bg-red ring-[6px] ring-red-50" : "bg-red-100"}`}
    />
  );
}
