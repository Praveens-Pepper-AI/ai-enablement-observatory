import Link from "next/link";

/** Rendered for any URL outside the four pages of the product. */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col justify-center px-6 text-center">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">
        404
      </p>
      <h1 className="text-[18px] font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        This dashboard has four views: the executive overview, adoption trends, the repository
        explorer, and the signature catalogue.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3 text-[12.5px]">
        <Link href="/" className="text-accent hover:text-accent-hover">
          Overview
        </Link>
        <Link href="/trends" className="text-accent hover:text-accent-hover">
          Adoption trends
        </Link>
        <Link href="/repositories" className="text-accent hover:text-accent-hover">
          Repositories
        </Link>
        <Link href="/catalog" className="text-accent hover:text-accent-hover">
          Catalogue &amp; method
        </Link>
      </div>
    </div>
  );
}
