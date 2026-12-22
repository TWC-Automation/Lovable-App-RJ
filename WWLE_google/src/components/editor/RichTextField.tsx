import { useEffect, useRef, useState } from "react";
import { RichText, richTextToHtml, sanitizeRichHtml, stripRichText } from "@/lib/richText";
import { RichTextToolbar } from "@/components/editor/RichTextToolbar";

interface Props {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Allows line breaks (Background / Goal); single-line fields swallow Enter. */
  multiline?: boolean;
  /** Extra classes for the editable surface. */
  className?: string;
  /** Renders the text in red to flag an at-risk date. */
  alert?: boolean;
  /** Tab / Shift+Tab handler, used for Current Results indenting. */
  onTab?: (shift: boolean) => void;
}

/**
 * A small WYSIWYG field: bold, italic and underline show as real formatting
 * while typing. The element is uncontrolled — the browser's own editing engine
 * stays authoritative, so the caret never jumps and the space bar keeps working.
 * React only writes the DOM back when the field is not focused.
 */
export function RichTextField({
  value,
  onChange,
  disabled,
  placeholder,
  multiline = false,
  className = "",
  alert = false,
  onTab,
}: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState(false);

  const writeValue = (el: HTMLDivElement | null) => {
    if (!el) return;
    if (document.activeElement === el) return;
    const html = richTextToHtml(value);
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  // Runs when the value changes and when the editable node attaches (entering
  // Edit mode swaps the read-only view for this field, so the node is new).
  useEffect(() => writeValue(ref.current), [value, disabled]);

  const attach = (el: HTMLDivElement | null) => {
    ref.current = el;
    writeValue(el);
  };

  if (disabled) {
    return (
      <div
        className={`whitespace-pre-wrap text-sm leading-relaxed ${
          alert ? "font-semibold text-destructive" : ""
        } ${className}`}
      >
        {stripRichText(value).length > 0 ? (
          <RichText text={value} />
        ) : (
          <span className="text-muted-foreground">{placeholder ?? ""}</span>
        )}
      </div>
    );
  }

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    onChange(sanitizeRichHtml(el.innerHTML));
  };

  const runCommand = (command: "bold" | "italic" | "underline") => {
    ref.current?.focus();
    document.execCommand(command);
    emit();
  };

  return (
    <div className="relative">
      {focused && <RichTextToolbar onCommand={runCommand} />}
      <div
        ref={attach}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={multiline}
        aria-label={placeholder}
        spellCheck
        autoCorrect="off"
        autoCapitalize="off"
        lang="en"
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          emit();
        }}
        onInput={emit}
        onPaste={(e) => {
          e.preventDefault();
          const data = e.clipboardData;
          const html = data.getData("text/html");
          const clean = html
            ? sanitizeRichHtml(html)
            : sanitizeRichHtml(data.getData("text/plain"));
          document.execCommand("insertHTML", false, clean);
          emit();
        }}
        onKeyDown={(e) => {
          // Keep the space bar from being swallowed by host/ancestor handlers.
          if (e.key === " " || e.code === "Space") {
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
          }
          if (onTab && e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            onTab(e.shiftKey);
            return;
          }
          if (e.key === "Enter" && !multiline) {
            e.preventDefault();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const key = e.key.toLowerCase();
            if (key === "b" || key === "i" || key === "u") {
              e.preventDefault();
              runCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
            }
          }
        }}
        data-placeholder={placeholder ?? ""}
        className={`rich-field w-full rounded border border-transparent bg-transparent px-2 py-1 text-sm leading-relaxed outline-none hover:border-border focus:border-primary focus:bg-background focus:ring-1 focus:ring-primary/30 ${
          alert ? "font-semibold text-destructive" : ""
        } ${className}`}
      />
    </div>
  );
}
