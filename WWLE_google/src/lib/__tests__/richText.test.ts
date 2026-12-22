import { describe, expect, it } from "vitest";
import { hasRichFormatting, parseRichText, sanitizeRichHtml, stripRichText } from "@/lib/richText";

describe("parseRichText", () => {
  it("returns a single plain run when there is no markup", () => {
    expect(parseRichText("hello")).toEqual([
      { text: "hello", bold: false, italic: false, underline: false },
    ]);
  });

  it("splits bold, italic and underline runs", () => {
    expect(parseRichText("a <strong>b</strong> <em>c</em> <u>d</u>")).toEqual([
      { text: "a ", bold: false, italic: false, underline: false },
      { text: "b", bold: true, italic: false, underline: false },
      { text: " ", bold: false, italic: false, underline: false },
      { text: "c", bold: false, italic: true, underline: false },
      { text: " ", bold: false, italic: false, underline: false },
      { text: "d", bold: false, italic: false, underline: true },
    ]);
  });

  it("handles nested formatting and legacy b/i tags", () => {
    expect(parseRichText("<b><i>x</i></b>")).toEqual([
      { text: "x", bold: true, italic: true, underline: false },
    ]);
  });

  it("converts legacy ** markers to bold", () => {
    expect(parseRichText("a **b** c")).toEqual([
      { text: "a ", bold: false, italic: false, underline: false },
      { text: "b", bold: true, italic: false, underline: false },
      { text: " c", bold: false, italic: false, underline: false },
    ]);
  });

  it("leaves an unclosed legacy marker as literal text", () => {
    expect(parseRichText("a **b")).toEqual([
      { text: "a **b", bold: false, italic: false, underline: false },
    ]);
  });

  it("treats br as a line break", () => {
    expect(parseRichText("a<br>b").map((r) => r.text)).toEqual(["a\nb"]);
  });

  it("tolerates an unclosed tag", () => {
    expect(parseRichText("a <strong>b")).toEqual([
      { text: "a ", bold: false, italic: false, underline: false },
      { text: "b", bold: true, italic: false, underline: false },
    ]);
  });
});

describe("sanitizeRichHtml", () => {
  it("keeps allowed formatting and normalizes tag names", () => {
    expect(sanitizeRichHtml("<b>bold</b> and <i>italic</i>")).toBe(
      "<strong>bold</strong> and <em>italic</em>",
    );
  });

  it("drops attributes, spans and styling from pasted markup", () => {
    expect(
      sanitizeRichHtml('<span style="color:red" class="x">red <b onclick="x()">bold</b></span>'),
    ).toBe("red <strong>bold</strong>");
  });

  it("removes script and style content entirely", () => {
    expect(sanitizeRichHtml("safe<script>alert(1)</script><style>p{}</style>")).toBe("safe");
  });

  it("escapes stray angle brackets", () => {
    expect(sanitizeRichHtml("a < b & c")).toBe("a &lt; b &amp; c");
  });

  it("turns block ends into line breaks", () => {
    expect(sanitizeRichHtml("<p>one</p><p>two</p>")).toBe("one<br>two");
  });

  it("is idempotent", () => {
    const once = sanitizeRichHtml("<u>a</u><br><strong>b</strong>");
    expect(sanitizeRichHtml(once)).toBe(once);
  });
});

describe("stripRichText", () => {
  it("removes markup and legacy markers", () => {
    expect(stripRichText("a <strong>b</strong> c")).toBe("a b c");
    expect(stripRichText("a **b** c")).toBe("a b c");
  });
});

describe("hasRichFormatting", () => {
  it("detects formatting", () => {
    expect(hasRichFormatting("plain")).toBe(false);
    expect(hasRichFormatting("<u>x</u>")).toBe(true);
  });
});
