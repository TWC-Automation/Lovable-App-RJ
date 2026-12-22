interface Props {
  /** Anchor id — must match an id in HELP_TOPICS. */
  id: string;
  title: string;
  /** One or two plain sentences saying what this is for. */
  intro: string;
  /** Numbered steps, written as things the reader does. */
  steps: readonly string[];
  /** Optional animated demo. */
  demo?: React.ReactNode;
  /** Optional short reminder shown under the steps. */
  note?: string;
}

export function HelpTopic({ id, title, intro, steps, demo, note }: Props) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border pt-8 first:border-0 first:pt-0">
      <h2 className="text-2xl font-black tracking-tight">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{intro}</p>
      <ol className="mt-4 max-w-2xl space-y-2">
        {steps.map((step, idx) => (
          <li key={step} className="flex gap-3 text-sm leading-relaxed">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-black text-badge-foreground">
              {idx + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      {note && (
        <p className="mt-3 max-w-2xl rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}
      {demo}
    </section>
  );
}
