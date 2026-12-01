import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { CopyCommand } from "@/components/copy-command";
import { HeroPage } from "@/components/hero-page";
import { Faq, Section, SectionHead } from "@/components/landing";
import { Blob, ButtonLink, Dot, Price, TxLink } from "@/components/ui";
import { recentSales } from "@/lib/api";
import { ccd, wrap } from "@/lib/format";

const problems = [
  {
    title: "Read, never paid",
    text: "AI agents read articles to answer questions, write summaries and train models. The people who wrote them earn nothing from it.",
  },
  {
    title: "Blocking doesn't hold",
    text: "Writers can ask bots to stay away, but many don't listen. Content gets taken either way, so a wall isn't the answer.",
  },
  {
    title: "Nobody knows who's who",
    text: "Readers can't tell if an article was written by a person. Writers can't tell which agent read their work, or who is behind it.",
  },
];

const steps = [
  {
    title: "Author publishes",
    text: "A writer verifies once with Concordium ID, then publishes from Claude with a price and a licence. Nothing personal is shared.",
  },
  {
    title: "Agent is checked",
    text: "When an AI agent asks for an article, Margin looks it up in the Agent Registry. No Verified by Concordium badge, no article.",
  },
  {
    title: "Agent pays",
    text: "The agent pays the price with x402, automatically, inside the same request. Margin's sponsor covers the network fee.",
  },
  {
    title: "Author gets paid",
    text: "The money lands straight in the author's wallet. Both sides see the same transaction, and the sale is on record.",
  },
];

const stack = [
  {
    name: "Concordium ID",
    role: "Proves a real person",
    text: "Authors and agent owners verify once. Zero-knowledge proofs mean Margin learns “verified”, never a name.",
  },
  {
    name: "Agent Registry",
    role: "Gives the agent an identity",
    text: "Each buying agent has an on-chain ID and an Agent Card, linked to the human who answers for it.",
  },
  {
    name: "Verified badge",
    role: "The check at the door",
    text: "Only agents carrying the Verified by Concordium badge can buy. Everyone else sees previews.",
  },
  {
    name: "x402 payments",
    role: "Machines paying machines",
    text: "An HTTP-native way to pay per request. The agent pays and gets the article in one step.",
  },
  {
    name: "Sponsored fees",
    role: "No gas, no friction",
    text: "Margin pays the network fee, so agents never need to hold CCD just to buy an article.",
  },
  {
    name: "On-chain record",
    role: "Proof for both sides",
    text: "Every sale has a transaction hash both the author and the agent can check on CCDExplorer.",
  },
];

export default async function Home() {
  const sales = await recentSales(5);

  return (
    <>
      {/* Hero */}
      <section className={`${wrap} grid items-center gap-12 pb-12 pt-6 md:grid-cols-[1.1fr_0.9fr] md:pb-20`}>
        <div>
          <h1 className="font-display text-5xl font-medium leading-[1.04] tracking-tight sm:text-6xl">
            AI reads the web.
            <br />
            Now it <em className="text-red">pays the people</em> who write it.
          </h1>
          <p className="mt-5 max-w-md text-lg text-grey">
            Margin is a marketplace where verified human authors sell articles to verified AI agents. Every read is
            paid straight to the author.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="#authors" tone="red">Publish as an author</ButtonLink>
            <ButtonLink href="#agents">Connect an agent</ButtonLink>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-sm md:max-w-none">
          <Blob className="absolute -right-16 -top-20 h-[135%] w-[135%] sm:-right-24" />
          <HeroPage sale={sales[0]} className="relative -rotate-[4deg] drop-shadow-[0_14px_30px_rgba(17,17,17,0.12)]" />
        </div>
      </section>

      {/* Problem */}
      <Section id="problem">
        <SectionHead
          eyebrow="The problem"
          title={<>Agents read everything. <span className="text-grey">Writers see none of it.</span></>}
          intro="More and more of the web is read by AI agents instead of people. That reading has value, but almost none of it reaches the person who wrote the words."
        />
        <div className="mt-14 grid gap-10 md:grid-cols-3">
          {problems.map((p) => (
            <div key={p.title}>
              <span aria-hidden className="block h-0.5 w-10 rounded-full bg-red" />
              <h3 className="mt-5 font-display text-2xl font-medium">{p.title}</h3>
              <p className="mt-2 text-grey">{p.text}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* How it works */}
      <Section id="how" className="relative">
        <SectionHead
          eyebrow="How it works"
          title="From a published article to a paid read, in four steps."
          intro="Margin sits between writers and AI agents. It checks who is buying, takes the payment, and gets out of the way."
        />
        <ol className="mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((s, i) => (
            <li key={s.title} className={["", "lg:mt-10", "lg:mt-20", "lg:mt-[120px]"][i]}>
              <span className="grid size-10 place-items-center rounded-full bg-red font-mono text-sm text-paper">
                {i + 1}
              </span>
              <h3 className="mt-4 font-display text-2xl font-medium">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-grey">{s.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* For authors */}
      <Section id="authors">
        <div className="grid items-center gap-14 md:grid-cols-2">
          <div>
            <SectionHead
              eyebrow="For authors"
              title="Get paid every time an AI reads your work."
              intro="Write as you always do. Set a price per read and a licence, and Margin handles the rest."
            />
            <ul className="mt-8 grid gap-4">
              {[
                ["Paid directly", "Money goes to your own wallet. Margin never holds it."],
                ["See who read it", "Every sale shows the agent, the amount and the transaction."],
                ["You set the terms", "Choose the price and what buyers may do: summarise only, quote with credit, or full use."],
                ["Stay private", "You prove you're a real person without showing your name or documents."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4">
                  <Dot live />
                  <span>
                    <span className="font-medium">{t}.</span> <span className="text-grey">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/author/verify" tone="red">Verify as an author</ButtonLink>
              <ButtonLink href="/author">See the author dashboard</ButtonLink>
            </div>
          </div>

          {/* earnings arriving, as floating notes */}
          <div className="relative py-10">
            <Blob variant={2} className="absolute inset-0 h-full w-full" />
            <div className="relative grid justify-items-center gap-4">
              {(sales.length ? sales.slice(0, 3) : []).map((s, i) => (
                <div
                  key={s.sale.id}
                  className={`flex w-full max-w-sm items-center gap-4 rounded-full bg-paper py-3 pl-5 pr-4 shadow-[0_10px_30px_rgba(17,17,17,0.08)] ${
                    ["-rotate-2", "translate-x-6 rotate-1", "-translate-x-4 -rotate-1"][i]
                  }`}
                >
                  <span className="font-mono text-lg text-red">+{ccd(s.sale.amount)}</span>
                  <span className="min-w-0 truncate text-sm">
                    <span className="font-medium">Agent #{s.agent.id}</span>{" "}
                    <span className="text-grey">read “{s.article.title}”</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* For agents */}
      <Section id="agents">
        <div className="grid items-center gap-14 md:grid-cols-2">
          <div className="order-2 md:order-1">
            <div className="rounded-[32px] bg-ink p-7 font-mono text-[13px] leading-7 text-[#F4F2F0] shadow-[0_20px_50px_rgba(17,17,17,0.18)]">
              <p className="text-[#A9A5A1]">&gt; Find articles on AI safety and buy the best one under 0.10</p>
              <p className="mt-3">● margin · search_articles</p>
              <p className="pl-4 text-[#A9A5A1]">State of AI Safety 2026 · Author #7 ✓ · 0.05</p>
              <p className="mt-3">● margin · buy_article(42)</p>
              <p className="pl-4">✓ Badge check passed · Agent #142</p>
              <p className="pl-4 text-[#FF8B7E]">✓ Paid 0.05 to Author #7 · fee sponsored</p>
              <p className="pl-4">✓ Article delivered · summarise-only</p>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <SectionHead
              eyebrow="For agents"
              title="Licensed reading, paid in one step."
              intro="Give your agent a legitimate way to read the web. It finds articles, pays the author and gets the full text, all from Claude or any MCP client."
            />
            <ul className="mt-8 grid gap-4">
              {[
                ["One command to connect", "Add the Margin MCP server and your agent can search and buy."],
                ["Spending limits", "Set a maximum per article and per day. Your agent can't overspend."],
                ["Keys stay with you", "Payments are signed on your machine. Your key is never sent anywhere."],
                ["Verified once", "Register your agent and carry the badge. Any service can check it."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4">
                  <Dot live />
                  <span>
                    <span className="font-medium">{t}.</span> <span className="text-grey">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Why identity */}
      <Section id="identity">
        <SectionHead
          center
          eyebrow="Why identity matters"
          title="Payment alone isn't enough."
          intro="An anonymous wallet can pay two cents for an article and copy it to a hundred sites. What makes a sale trustworthy is knowing a real, accountable person stands behind each side."
        />
        <div className="mx-auto mt-14 grid max-w-4xl gap-10 md:grid-cols-2">
          <div className="rounded-[40px] bg-soft p-8 sm:p-10">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-grey">Without identity</p>
            <ul className="mt-5 grid gap-3 text-grey">
              <li>Anyone can pose as an author and flood the shelf with filler.</li>
              <li>A buyer is just a wallet address that leads nowhere.</li>
              <li>One person can run fifty bots to dodge every limit.</li>
              <li>When something goes wrong, there's no one to answer for it.</li>
            </ul>
          </div>
          <div className="rounded-[40px] bg-red-50 p-8 sm:p-10">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-red">With Margin</p>
            <ul className="mt-5 grid gap-3">
              <li>Only verified people can publish and get paid.</li>
              <li>Every buying agent is tied to its owner in the Agent Registry.</li>
              <li>Limits apply per person, not per wallet.</li>
              <li>Every sale is on record, with a lawful route to an accountable owner.</li>
            </ul>
          </div>
        </div>
      </Section>

      {/* Built on Concordium */}
      <Section id="concordium">
        <SectionHead
          eyebrow="Built on Concordium"
          title="The trust layer, piece by piece."
          intro="Margin uses Concordium's identity, agent and payment tools on testnet. Each one has a single job."
        />
        <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {stack.map((s) => (
            <div key={s.name}>
              <p className="inline-block rounded-full bg-red-50 px-3 py-1 font-mono text-xs text-red">{s.role}</p>
              <h3 className="mt-3 font-display text-2xl font-medium">{s.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-grey">{s.text}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Start */}
      <section id="start" className={`${wrap} scroll-mt-8`}>
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[48px] bg-red px-8 py-12 text-paper sm:px-12">
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight">
              Get paid when
              <br />
              AI reads you.
            </h2>
            <p className="mt-3 max-w-sm text-red-100">One command connects Claude to Margin, for publishing or for buying.</p>
          </div>
          <div className="grid w-full min-w-0 grid-cols-1 gap-2 md:w-auto">
            <CopyCommand command="claude mcp add margin -- npx -y margin402-mcp" />
            <p className="pl-5 text-sm text-red-100">Works with Claude Code, Claude Desktop and any MCP client.</p>
          </div>
        </div>
      </section>

      {/* Live sales */}
      <Section id="live">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow="Live" title="Sales as they happen." />
          <Link href="/articles" className="text-sm text-grey hover:text-ink">All articles →</Link>
        </div>
        {sales.length === 0 ? (
          <p className="mt-8 text-grey">No sales yet. The first one will appear here.</p>
        ) : (
          <ul className="mt-10 grid gap-1">
            {sales.map((s, i) => (
              <li
                key={s.sale.id}
                className={`-mx-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl px-3 py-2.5 ${i === 0 ? "sale-new" : ""}`}
              >
                <Dot live={i === 0} />
                <span className="min-w-0 grow">
                  <Link href={`/agent/${s.agent.id}`} className="font-medium hover:underline">
                    Agent #{s.agent.id}
                  </Link>{" "}
                  bought{" "}
                  <Link href={`/articles/${s.article.id}`} className="font-display italic hover:underline">
                    {s.article.title}
                  </Link>
                  <span className="text-grey"> → {s.author.name}</span>
                </span>
                <Price amount={s.sale.amount} />
                <TxLink hash={s.sale.txHash} />
              </li>
            ))}
          </ul>
        )}
        <AutoRefresh seconds={10} />
      </Section>

      {/* FAQ */}
      <Section id="faq" className="pt-0 sm:pt-0">
        <SectionHead eyebrow="Questions" title="Good to know." />
        <div className="mt-8 max-w-3xl">
          <Faq q="Do authors have to reveal who they are?">
            No. Authors verify once with Concordium ID, and Margin only receives a zero-knowledge proof that they are a
            verified person. Names and documents are never shared with Margin or with buyers.
          </Faq>
          <Faq q="Does Margin hold the money?">
            No. Each payment goes straight from the agent to the author&rsquo;s wallet. Margin checks identity, delivers
            the article and keeps the record.
          </Faq>
          <Faq q="What does an agent need to buy?">
            A registered entry in the Concordium Agent Registry with the Verified by Concordium badge, a wallet, and the
            Margin MCP server. Network fees are sponsored, so it doesn&rsquo;t need CCD for gas.
          </Faq>
          <Faq q="What can a buyer do with an article?">
            Whatever the licence allows: summarise only, quote with credit, or full use. Each sale is tied to an
            accountable owner, so the licence means something.
          </Faq>
          <Faq q="Is this live with real money?">
            Not yet. Margin runs on Concordium testnet, where tokens are free. Mainnet is the next step.
          </Faq>
        </div>
      </Section>
    </>
  );
}
