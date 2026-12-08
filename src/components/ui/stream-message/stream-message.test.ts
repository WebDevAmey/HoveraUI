import { describe, expect, it } from "vitest";
import { nextReveal, parseStream } from "./stream-message";

describe("parseStream", () => {
  it("turns plain text into one paragraph", () => {
    expect(parseStream("Hello there.")).toEqual([{ type: "p", inline: [{ type: "text", value: "Hello there." }] }]);
  });

  it("shows a bold run that has not closed yet as bold, without raw asterisks", () => {
    expect(parseStream("Use **Server Comp")).toEqual([
      { type: "p", inline: [{ type: "text", value: "Use " }, { type: "bold", value: "Server Comp" }] },
    ]);
  });

  it("keeps the same tokens once the bold run closes", () => {
    expect(parseStream("Use **Server Components** now")).toEqual([
      {
        type: "p",
        inline: [
          { type: "text", value: "Use " },
          { type: "bold", value: "Server Components" },
          { type: "text", value: " now" },
        ],
      },
    ]);
  });

  it("holds back a citation that has only half arrived", () => {
    expect(parseStream("See the docs [1")).toEqual([{ type: "p", inline: [{ type: "text", value: "See the docs " }] }]);
    expect(parseStream("See the docs [12]")).toEqual([
      { type: "p", inline: [{ type: "text", value: "See the docs " }, { type: "cite", n: 12 }] },
    ]);
  });

  it("keeps a list a list while the next item is only a dash", () => {
    expect(parseStream("- one\n-")).toEqual([{ type: "ul", items: [[{ type: "text", value: "one" }]] }]);
    expect(parseStream("- one\n- tw")).toEqual([
      { type: "ul", items: [[{ type: "text", value: "one" }], [{ type: "text", value: "tw" }]] },
    ]);
  });
});

describe("nextReveal", () => {
  const text = "The quick brown fox jumps over the lazy dog";

  it("never reveals past the text that has arrived", () => {
    const step = nextReveal(text, 40, 10_000);
    expect(step.cursor).toBe(text.length);
    expect(step.visible).toBe(text.length);
  });

  it("moves faster the further it falls behind", () => {
    const long = "word ".repeat(400);
    const near = nextReveal(long, long.length - 20, 16).cursor - (long.length - 20);
    const far = nextReveal(long, 0, 16).cursor;
    expect(far).toBeGreaterThan(near * 5);
  });

  it("keeps moving at a readable pace when only a little is waiting", () => {
    const step = nextReveal(text, 0, 100);
    expect(step.cursor).toBeGreaterThanOrEqual(5);
    expect(step.cursor).toBeLessThan(text.length);
  });

  it("cuts at the end of a word, never in the middle of one", () => {
    // 70 characters a second for 80ms lands inside "quick".
    const step = nextReveal(text, 0, 80);
    expect(text.slice(0, step.visible)).toBe("The quick");
  });

  it("reads at a calm pace, about 40 characters a second, when little is waiting", () => {
    const step = nextReveal(text, text.length - 10, 100);
    const moved = step.cursor - (text.length - 10);
    expect(moved).toBeGreaterThan(3);
    expect(moved).toBeLessThan(5);
  });

  it("never rushes past 240 characters a second, however far behind", () => {
    const long = "word ".repeat(400);
    expect(nextReveal(long, 0, 100).cursor).toBeLessThanOrEqual(24);
  });
});
