import { ThemeToggle } from "@/components/theme-toggle";

// Placeholder home page for the scaffold. The real Home screen comes in a later feature.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[var(--max-width)] flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)] sm:px-8 lg:px-12 xl:px-16">
      <header className="flex items-center justify-between py-4">
        <span className="font-display text-2xl uppercase tracking-wide">
          Yapsplain<span className="text-primary">.ai</span>
        </span>
        <ThemeToggle />
      </header>

      <section className="flex flex-1 flex-col justify-center gap-6 py-12">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">
          Now building · App scaffold
        </p>
        <h1 className="font-display text-[clamp(72px,12vw,128px)] uppercase leading-[0.92]">
          Every explainer
          <br />
          is a <span className="text-primary">premiere</span>
        </h1>
        <p className="max-w-xl text-base text-muted lg:text-[19px]">
          Turn an idea into a narrated 60 to 90 second explainer. This page is a placeholder while the
          app is built one feature at a time.
        </p>
      </section>

      <footer className="border-t border-line py-4 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
        Light and dark follow your device · tap Theme to override
      </footer>
    </main>
  );
}
