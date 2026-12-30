import { describe, expect, it } from "vitest";
import { keepGroups, kindsOf } from "@/lib/editor/nameKinds";
import { likelyName } from "@/lib/editor/names";
import type { MapName, NameStyle, Outline } from "@/types/editorMap";

const name = (
  text: string, size: number, color?: NameStyle["color"], isSlanted = false,
): MapName => ({
  id: text, text, x: 50, y: 50, width: 40, height: size, angle: 0,
  ...(color && { style: { color, size, isSlanted } }),
});
const kinds = (names: MapName[]) =>
  [...kindsOf(names)].map(([id, { category, rank }]) => `${id}: ${category} ${rank}`);

const towns = ["Horn Hill", "Hornwood", "Pinkmaiden", "Rosby", "Uplands", "Karhold"].map(
  (text) => name(text, 10, "dark"),
);
const westeros = [
  ...towns,
  name("Westeros", 40, "dark"),
  name("The North", 19, "dark"),
  name("Winterfell", 14, "dark"),
  name("The Neck", 9, "dark", true),
  name("Bay of Ice", 11, "blue", true),
  name("Mander", 8, "blue"),
  name("Wolfswood", 9, "green", true),
  name("Kingsroad", 10, "light"),
];

describe("what a name is", () => {
  it("comes from its color, size and slant", () => {
    expect(kinds(westeros).slice(5)).toEqual([
      "Karhold: town 5",
      "Westeros: region 1",
      "The North: region 2",
      "Winterfell: city 3",
      "The Neck: region 4",
      "Bay of Ice: water 3",
      "Mander: water 5",
      "Wolfswood: forest 4",
      "Kingsroad: road 6",
    ]);
  });

  it("comes only from its size when every name looks the same", () => {
    for (const color of ["blue", "dark", "light", undefined] as const)
      expect(kinds([name("Bree", 10, color), name("Moria", 10, color), name("Gondor", 14, color)]))
        .toEqual(["Bree: landmark 4", "Moria: landmark 4", "Gondor: region 2"]);
  });

  it("doesn't take white names for roads when they don't sound like it", () => {
    const all = [...towns, name("Lorath", 10, "light"), name("Norvos", 10, "light")];
    expect(kinds(all).at(-1)).toBe("Norvos: landmark 4");
  });

  it("works without names, and with one that has no style", () => {
    expect(kinds([])).toEqual([]);
    expect(kinds([...westeros, name("Odd", 90)]).at(-1)).toBe("Odd: town 5");
  });
});

describe("the groups of names", () => {
  const groups = (names: MapName[]) =>
    Object.fromEntries([...kindsOf(names)].map(([id, { group }]) => [id, group]));

  it("sorts names of mountains out by their words, but not a town on a hill", () => {
    const all = [...westeros, name("Hills of Norvos", 9, "dark", true), name("Red Mountains", 18, "dark")];
    expect(groups(all)).toMatchObject({
      Westeros: "continent", "The North": "kingdom", Winterfell: "city", "The Neck": "area",
      "Bay of Ice": "sea", Mander: "river", "Hills of Norvos": "mountains", "Horn Hill": "town",
    });
    // Big letters still show early
    expect(kinds(all).slice(-2)).toEqual(["Hills of Norvos: mountain 4", "Red Mountains: mountain 2"]);
    expect(groups([name("Bree", 10), name("Weather Hills", 10), name("Mount Doom", 10), name("Bywater Hill", 10)]))
      .toEqual({ Bree: "other", "Weather Hills": "mountains", "Mount Doom": "mountains", "Bywater Hill": "other" });
  });

  it("follows the author over the lettering", () => {
    const moved = westeros.map((n) => (n.text === "Rosby" ? { ...n, group: "city" as const } : n));
    expect(kinds(moved)).toContain("Rosby: city 3");
    expect(kinds(moved).filter((kind) => !kind.startsWith("Rosby")))
      .toEqual(kinds(westeros).filter((kind) => !kind.startsWith("Rosby")));
  });

  it("stays the same when other names are removed", () => {
    // Without the towns, a city has the usual size
    const rest = (names: MapName[]) => names.filter((n) => !towns.some((t) => t.id === n.id));
    expect(groups(rest(westeros)).Winterfell).not.toBe("city");
    expect(groups(rest(keepGroups(westeros))).Winterfell).toBe("city");
  });

  it("waits with keeping them until the lettering was read", () => {
    const old = [name("Bree", 10), name("Gondor", 14)];
    expect(keepGroups(old)).toBe(old);
  });
});

describe("the name of a shape", () => {
  const area: Outline = [[[[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]]];
  const pick = (names: MapName[], ...args: ["mountains" | "forest" | "water"]) =>
    likelyName(names, area, args[0], []);

  it("is never the name of a town or road", () => {
    expect(pick(westeros.filter((n) => n.text !== "Wolfswood"), "forest")).not.toBe("Hornwood");
    expect(pick([...towns, name("The Neck", 9, "dark", true)], "mountains")).toBe("The Neck");
  });

  it("follows what the author says a name is", () => {
    const hill = { ...towns[0], group: "mountains" as const };
    expect(pick([hill, ...towns.slice(1)], "mountains")).toBe("Horn Hill");
  });

  it("is a green name for a forest and a blue one for water", () => {
    expect(pick(westeros, "forest")).toBe("Wolfswood");
    expect(pick(westeros, "water")).toBe("Bay of Ice");
  });
});
