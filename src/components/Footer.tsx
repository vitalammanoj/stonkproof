import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/80 bg-slate-950">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Not financial advice. StonkProof only checks pairing against Coinbase-issued tokenized
          stocks on Base.
        </p>
        <Link
          href="/about"
          className="shrink-0 text-slate-300 hover:text-white underline underline-offset-4"
        >
          About &amp; methodology
        </Link>
      </div>
    </footer>
  );
}
