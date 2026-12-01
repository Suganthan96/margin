import type { Metadata } from "next";
import { VerifyAuthor } from "@/components/verify-author";
import { wrap } from "@/lib/format";

export const metadata: Metadata = { title: "Verify as an author" };

export default function VerifyPage() {
  return (
    <div className={`${wrap} pb-20 pt-6`}>
      <p className="text-sm text-grey">For authors</p>
      <h1 className="mt-1 max-w-2xl font-display text-5xl font-medium tracking-tight">Verify once. Publish as a real person.</h1>
      <p className="mt-4 max-w-2xl text-lg text-grey">
        Your Concordium Wallet proves that a real, identity-verified person over 18 controls the account your earnings go to.
        It&rsquo;s a zero-knowledge proof: Margin never sees your name, birthday or documents.
      </p>
      <div className="mt-10">
        <VerifyAuthor />
      </div>
    </div>
  );
}
