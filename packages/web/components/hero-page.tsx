import { ccd, shortHash } from "@/lib/format";
import type { SaleView } from "@/lib/types";

/** The brand image: an article page with its latest payment written in the margin. */
export function HeroPage({ sale, className = "" }: { sale?: SaleView; className?: string }) {
  const paid = sale ? `${ccd(sale.sale.amount)} CCD` : "0.05 CCD";
  const agent = sale ? `✓ Agent #${sale.agent.id}` : "✓ Agent #142";
  const author = sale ? `✓ ${sale.author.name}` : "✓ Author #7";
  const tx = sale ? shortHash(sale.sale.txHash) : "a3f9…c21e";
  const lines = [148, 140, 148, 106, 0, 148, 132, 144, 92];

  return (
    <svg viewBox="0 0 300 250" role="img" aria-label="An article page with its payment noted in the margin" className={className}>
      <rect width="300" height="250" rx="22" className="fill-paper" />
      <rect x="24" y="28" width="128" height="11" rx="5.5" className="fill-ink" />
      <rect x="24" y="45" width="88" height="11" rx="5.5" className="fill-ink" />
      {lines.map((w, i) =>
        w ? <rect key={i} x="24" y={78 + i * 14 + (i > 4 ? 8 : 0)} width={w} height="6" rx="3" className="fill-line" /> : null,
      )}
      <path d="M193 26 C 189 80, 197 140, 192 222" className="stroke-red" strokeWidth="2" fill="none" strokeLinecap="round" />
      <g className="font-mono" fontSize="10">
        <text x="206" y="44" className="fill-grey">paid</text>
        <text x="206" y="59" className="fill-red">{paid}</text>
        <text x="206" y="92" className="fill-grey">by</text>
        <text x="206" y="107" className="fill-ink">{agent}</text>
        <text x="206" y="140" className="fill-grey">to</text>
        <text x="206" y="155" className="fill-ink">{author}</text>
        <text x="206" y="188" className="fill-grey">tx</text>
        <text x="206" y="203" className="fill-ink">{tx}</text>
      </g>
    </svg>
  );
}
