import { describe, expect, it } from "vitest";
import { likelyName, looksCutOff, nameWarning, namesOn, niceCase } from "@/lib/editor/names";
import {
  joinLines,
  joinRows,
  keepBest,
  type ReadText,
  tidyText,
  tightBox,
  onMap,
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

  it("leaves out the circle of a city, which looks like an O", () => {
    const tidy = (text: string) => tidyText(text, []);
    expect(tidy("OThe Eyrie")).toBe("The Eyrie");
    expect(tidy("O Rosby")).toBe("Rosby");
    expect(tidy("OldtownO")).toBe("Oldtown");
    expect(tidy("Lannisport o")).toBe("Lannisport");
    expect(tidy("Ramsgate O")).toBe("Ramsgate");
    // Names that really have an O there
    for (const name of ["Oldtown", "Old Oak", "Orthanc", "OSGILIATH", "Tyrosh", "MORDO", "O"])
      expect(tidy(name)).toBe(name);
  });

  it("finds the tilt of a text", () => {
    const box = tightBox([[0, 0], [10, 10], [9, 11], [-1, 1]])!;
    expect(Math.abs(Math.tan(box.angle))).toBeCloseTo(1);
    expect(Math.max(box.width, box.height)).toBeCloseTo(Math.hypot(10, 10));
  });
});

describe("joinRows", () => {
  const line = (text: string, x: number, y: number) => ({
    text, x, y, width: 100, height: 30, angle: 0, score: 0.9,
  });

  it("reads a box with several lines from top to bottom, and each line from the left", () => {
    const rows = joinRows([line("Tirith", 50, 100), line("Old", 0, 50), line("Minas", 120, 54)]);
    expect(rows).toEqual({ text: "Old Minas Tirith", score: 0.9 });
  });

  it("leaves a single line to the reader", () => {
    expect(joinRows([line("The", 0, 50), line("Shire", 120, 52)])).toBeNull();
    expect(joinRows([])).toBeNull();
  });
});

describe("a line of text found inside a box", () => {
  const line = { x: 30, y: -10, width: 60, height: 12, angle: 0.3 };

  it("goes to the same place on the map", () => {
    const level = { x: 500, y: 400, width: 200, height: 100, angle: 0 };
    expect(onMap(line, level)).toEqual({ x: 530, y: 390, width: 60, height: 12, angle: 0.3 });
  });

  it("follows the tilt of the box", () => {
    const steep = { x: 500, y: 400, width: 200, height: 100, angle: Math.PI / 2 };
    const { x, y, angle } = onMap(line, steep);
    expect(x).toBeCloseTo(510);
    expect(y).toBeCloseTo(430);
    expect(angle).toBeCloseTo(0.3 + Math.PI / 2);
  });
});
