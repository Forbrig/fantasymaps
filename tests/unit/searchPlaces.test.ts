import { describe, expect, it } from "vitest";
import { searchPlaces } from "@/lib/searchPlaces";
import { middleEarth } from "@/data/maps/middleEarth";

const search = (text: string) =>
  searchPlaces(middleEarth.places, text).map((p) => p.name);

describe("searchPlaces", () => {
  it("finds every place first when its name is typed", () => {
    for (const { name } of middleEarth.places) {
      expect(search(name)[0]).toBe(name);
    }
  });

  it("still finds places by tag, after the names", () => {
    expect(search("rohan")).toEqual(expect.arrayContaining(["Edoras"]));
    expect(search("rohan")[0]).toBe("Rohan");
  });

  it("doesn't need accents or apostrophes", () => {
    expect(search("lothlorien")[0]).toBe("Lothlórien");
    expect(search("helm's deep")).toEqual(["Helm's Deep"]);
    expect(search("helms deep")).toEqual(["Helm's Deep"]);
  });

  it("finds people through the lore, best places first", () => {
    expect(search("frodo")).toContain("Hobbiton");
    expect(search("bilbo")).toContain("Hobbiton");
  });

  it("finds nothing for an empty search", () => {
    expect(search("  ")).toEqual([]);
  });
});
