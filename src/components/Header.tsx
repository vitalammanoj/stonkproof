import Image from "next/image";
import Link from "next/link";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/20">
            <Image
              src="/logo.png"
              alt="StonkProof logo"
              width={40}
              height={40}
              unoptimized
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight text-white group-hover:text-sky-300 transition-colors">
              StonkProof
            </span>
            <span className="block text-xs text-slate-400">
              Base Tokenized Stock Verifier
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4 text-sm font-medium">
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Scanner
          </Link>
          <Link
            href="/about"
            className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            About
          </Link>
        </nav>
      </div>
    </header>
  );
}
