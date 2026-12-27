import Link from "next/link";
import { Compass, Sparkles } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-twiggy-cream px-4 py-16">
      <div className="max-w-md rounded-twiggy-xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-twiggy-mint text-twiggy-forest">
          <Compass className="h-6 w-6" />
        </span>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-twiggy-fresh">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-twiggy-charcoal">
          We couldn&apos;t find that table.
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          The page you requested doesn&apos;t exist or moved. Head back to Twiggy Genie or browse
          our 120 verified partner kitchens.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-twiggy-sm border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-twiggy-charcoal hover:bg-twiggy-cream"
          >
            Back Home
          </Link>
          <Link
            href="/genie"
            className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white hover:bg-twiggy-forest-hover"
          >
            <Sparkles className="h-3.5 w-3.5 text-twiggy-mint" />
            Open Genie
          </Link>
        </div>
      </div>
    </main>
  );
}
