/** Stand-in content for a section whose real screen is built in a later feature.
 *  `feature` is the Project Status id (e.g. "F23") so it's clear what fills this page. */
export function PagePlaceholder({
  label,
  title,
  description,
  feature,
  children,
}: {
  label: string;
  title: string;
  description: string;
  feature: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">{label}</p>
      <h1 className="font-display text-[clamp(44px,7vw,64px)] uppercase leading-[0.95]">{title}</h1>
      <div className="flex flex-col gap-4 rounded-md border border-dashed border-line bg-surface p-6 sm:p-8">
        <p className="max-w-xl text-base text-muted lg:text-[17px]">{description}</p>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          Coming in <span className="text-ink">{feature}</span> · see docs/PROJECT_STATUS.md
        </p>
        {children}
      </div>
    </section>
  );
}
