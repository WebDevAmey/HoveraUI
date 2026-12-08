import { describe, expect, it } from "vitest";
import { matchCommand } from "./command-menu";

describe("matchCommand", () => {
  it("finds nothing when a letter is missing", () => {
    expect(matchCommand("Inbox", "inz")).toBeNull();
  });

  it("highlights the letters of the word you meant, not the first letters that fit", () => {
    expect(matchCommand("Open profile", "pro")?.hits).toEqual([5, 6, 7]);
  });

  it("ranks a run at the start of a word above letters scattered through the label", () => {
    const start = matchCommand("Projects", "pro")!.score;
    const scattered = matchCommand("Open a report", "pro")!.score;
    expect(start).toBeGreaterThan(scattered);
  });
});
