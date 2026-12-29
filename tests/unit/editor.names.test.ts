import { describe, expect, it } from "vitest";
import { likelyName, looksCutOff, nameWarning, namesOn, niceCase } from "@/lib/editor/names";
import {
  joinLines,
  keepBest,
  type ReadText,
  tidyText,
  tightBox,
} from "@/lib/editor/textBoxes";
import type { MapName, Outline } from "@/types/editorMap";

const name = (text: string, x: number, y: number): MapName => ({
  id: text, text, x, y, width: 40, height: 10, angle: 0,
});
const area: Outline = [[[[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]]];
const names = [name("Bree", 30, 20), name("Old Forest", 50, 50), name("Rohan", 300, 50)];

describe("names of shapes", () => {
  it("prefers a name that says what the shape is", () => {
    expect(namesOn(names, area, "forest")).toEqual(["Old Forest", "Bree"]);
    expect(likelyName(names, area, "forest", [])).toBe("Old Forest");
  });

  it("doesn't offer a name that is taken, or that says something else", () => {
    expect(likelyName(names, area, "forest", [{ name: "Old Forest" }])).toBe("Bree");
    expect(likelyName(names, area, "water", [])).toBe("");
  });

  it("warns about repeated and unknown names", () => {
    expect(nameWarning("bree", [{ name: "Bree" }], names)).toContain("already");
    expect(nameWarning("Bre", [], names)).toContain("isn't one of the names");
    expect(nameWarning("Bree", [], names)).toBeNull();
    expect(nameWarning("Anything", [], [])).toBeNull();
  });

  it("spots words that were read as one, and halves of a word", () => {
    expect(looksCutOff("THEVALE")).toBe(true);
    expect(looksCutOff("rest")).toBe(true);
    expect(looksCutOff("The Vale")).toBe(false);
  });

  it("writes names in capitals the normal way", () => {
    expect(niceCase("THE SEA OF RHÛN")).toBe("The Sea of Rhûn");
    expect(niceCase("Barad-dûr")).toBe("Barad-dûr");
  });
});

const text = (t: string, x: number, y: number, score = 0.9): ReadText => ({
  text: t, score, x, y, width: 60, height: 20, angle: 0,
});

describe("reading text", () => {
  it("joins a name written on two lines", () => {
    const joined = joinLines([text("Tirith", 100, 122), text("Minas", 100, 100)]);
    expect(joined.map((t) => t.text)).toEqual(["Minas Tirith"]);
  });

  it("keeps apart names that aren't stacked", () => {
    const apart = [text("Bree", 100, 100), text("Moria", 100, 180), text("Edoras", 190, 120)];
    expect(joinLines(apart)).toHaveLength(3);
  });

  it("keeps the best of two readings of the same text", () => {
    const kept = keepBest([text("Ervador", 100, 100, 0.6), text("Eriador", 102, 101)]);
    expect(kept.map((t) => t.text)).toEqual(["Eriador"]);
  });

  it("puts spaced-out letters back together", () => {
    const at = (word: string, from: number, step: number) =>
      [...word].map((l, i): [string, number] => [l, from + i * step]);
    expect(tidyText("M O R D O R", at("MORDOR", 0, 4))).toBe("MORDOR");
    expect(tidyText("N E A R H A R A D", [...at("NEAR", 0, 4), ...at("HARAD", 24, 4)])).toBe("NEAR HARAD");
    expect(tidyText("■ The Shire -", at("TheShire", 0, 4))).toBe("The Shire");
  });

  it("finds the tilt of a text", () => {
    const box = tightBox([[0, 0], [10, 10], [9, 11], [-1, 1]])!;
    expect(Math.abs(Math.tan(box.angle))).toBeCloseTo(1);
    expect(Math.max(box.width, box.height)).toBeCloseTo(Math.hypot(10, 10));
  });
});
