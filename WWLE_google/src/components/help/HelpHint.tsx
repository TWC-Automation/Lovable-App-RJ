import { Link } from "@tanstack/react-router";
import { HelpCircle } from "lucide-react";
import type { HelpTopicId } from "@/lib/help/topics";
import { cn } from "@/lib/utils";

interface Props {
  topic: HelpTopicId;
  /** Read out to screen readers and shown on hover. */
  label: string;
  className?: string;
}

/** Small question mark that opens the Help page at the matching topic. */
export function HelpHint({ topic, label, className }: Props) {
  return (
    <Link
      to="/help"
      hash={topic}
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex items-center rounded-full text-muted-foreground transition hover:text-primary",
        className,
      )}
    >
      <HelpCircle size={14} />
    </Link>
  );
}
