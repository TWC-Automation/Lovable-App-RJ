import { Bold, Italic, Underline } from "lucide-react";

type Command = "bold" | "italic" | "underline";

const BUTTONS: { command: Command; label: string; shortcut: string; Icon: typeof Bold }[] = [
  { command: "bold", label: "Bold", shortcut: "Ctrl/Cmd+B", Icon: Bold },
  { command: "italic", label: "Italic", shortcut: "Ctrl/Cmd+I", Icon: Italic },
  { command: "underline", label: "Underline", shortcut: "Ctrl/Cmd+U", Icon: Underline },
];

/** Bold / italic / underline buttons shown above the focused rich text field. */
export function RichTextToolbar({ onCommand }: { onCommand: (command: Command) => void }) {
  return (
    <div className="absolute -top-9 right-0 z-20 flex items-center gap-0.5 rounded-md border border-border bg-popover p-0.5 shadow-md">
      {BUTTONS.map(({ command, label, shortcut, Icon }) => (
        <button
          key={command}
          type="button"
          // Keep the selection in the field being edited.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onCommand(command)}
          title={`${label} (${shortcut})`}
          aria-label={label}
          className="flex h-7 w-7 items-center justify-center rounded text-foreground hover:bg-muted"
        >
          <Icon size={14} />
        </button>
      ))}
    </div>
  );
}
