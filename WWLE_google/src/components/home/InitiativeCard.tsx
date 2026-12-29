import { Link } from "@tanstack/react-router";
import { StatusIcon } from "@/components/status/StatusIcon";
import type { Initiative } from "@/lib/initiatives/model";
import { stripRichText } from "@/lib/richText";

const CARD_CLASS =
  "group flex flex-col gap-3 rounded-lg border border-border bg-card p-5 shadow-card transition hover:-translate-y-0.5 hover:border-primary hover:shadow-elevated";

interface Props {
  initiative: Initiative;
  /** Draft previews render the same tile without a link, since the page does not exist yet. */
  linked?: boolean;
}

/**
 * Home page initiative tile. Shared by the home page and the Builder's draft
 * preview so both always look identical.
 */
export function InitiativeCard({ initiative, linked = true }: Props) {
  const background = stripRichText(initiative.background ?? "").trim();
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-md border border-foreground bg-card px-2.5 py-1 text-[13px] font-black uppercase leading-none tracking-wider text-foreground transition-colors duration-150 group-hover:border-primary group-hover:bg-primary group-hover:text-badge-foreground group-focus-visible:border-primary group-focus-visible:bg-primary group-focus-visible:text-badge-foreground">
          {initiative.code} #{initiative.codeNumber}
        </span>
        <StatusIcon status={initiative.overallStatus} size={22} />
      </div>
      <h3 className="text-base font-bold leading-tight text-foreground">{initiative.title}</h3>
      {background && <p className="line-clamp-3 text-sm text-muted-foreground">{background}</p>}
      <div className="mt-auto flex items-center justify-between gap-4 border-t border-border pt-3 text-xs">
        <span className="shrink-0 font-semibold text-foreground">{initiative.leader}</span>
        <span className="min-w-0 break-words text-right text-muted-foreground">
          Updated {initiative.updatedAt}
          {initiative.updatedBy ? ` by ${initiative.updatedBy}` : ""}
        </span>
      </div>
    </>
  );

  if (!linked) return <div className={CARD_CLASS}>{body}</div>;

  return (
    <Link to="/initiative/$slug" params={{ slug: initiative.slug }} className={CARD_CLASS}>
      {body}
    </Link>
  );
}
