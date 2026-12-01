import Link from "next/link";
import { usingExampleData } from "@/lib/api";
import { wrap } from "@/lib/format";
import { Logo } from "./ui";

export function Nav() {
  return (
    <header className={`${wrap} relative z-20 flex items-center justify-between py-6`}>
      <Logo />
      <nav className="flex items-center gap-6 text-sm text-grey">
        <Link href="/articles" className="hover:text-ink">Articles</Link>
        <Link href="/audit" className="hover:text-ink">Audit log</Link>
        <Link href="/author" className="hover:text-ink">Dashboard</Link>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-10 text-sm text-grey`}>
      <span>Margin · built on Concordium testnet</span>
      <span className="flex items-center gap-5">
        {usingExampleData && (
          <span className="rounded-full bg-red-50 px-3 py-1 font-mono text-xs text-red">Example data</span>
        )}
        <a href="https://github.com/Suganthan96/margin" target="_blank" rel="noopener noreferrer" className="hover:text-ink">
          GitHub
        </a>
      </span>
    </footer>
  );
}
