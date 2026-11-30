import { ButtonLink } from "@/components/ui";
import { wrap } from "@/lib/format";

export default function NotFound() {
  return (
    <section className={`${wrap} grid justify-items-start gap-5 py-24`}>
      <h1 className="font-display text-5xl font-medium">Nothing in the margin here.</h1>
      <p className="text-grey">This page doesn&rsquo;t exist, or the article was removed.</p>
      <ButtonLink href="/articles" tone="red">Browse articles</ButtonLink>
    </section>
  );
}
