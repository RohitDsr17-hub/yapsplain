import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5">
      <p
        aria-hidden
        className="font-display text-[120px] leading-none text-transparent [-webkit-text-stroke:2px_var(--color-line)]"
      >
        404
      </p>
      <h1 className="font-display text-[clamp(36px,6vw,56px)] uppercase leading-none">This page isn&apos;t here.</h1>
      <p className="text-muted">The link may be wrong, or the page was moved.</p>
      <Link
        href="/"
        className="inline-flex h-13 items-center justify-center rounded-md bg-primary px-6 font-bold uppercase tracking-[0.02em] text-on-primary sm:h-12 sm:self-start"
      >
        Back to home
      </Link>
    </main>
  );
}
