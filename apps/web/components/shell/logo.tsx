import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Yapsplain.ai home"
      className={`inline-flex min-h-11 items-center font-display text-2xl uppercase leading-none tracking-wide ${className}`}
    >
      Yapsplain<span className="text-primary">.ai</span>
    </Link>
  );
}
