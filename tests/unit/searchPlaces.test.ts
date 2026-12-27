import { describe, expect, it } from "vitest";
import { searchPlaces } from "@/lib/searchPlaces";
import { SEED_PLACES } from "@/types/place";

const search = (text: string) =>
  searchPlaces(SEED_PLACES, text).map((p) => p.name);

describe("searchPlaces", () => {
  it("finds every place first when its name is typed", () => {
    for (const { name } of SEED_PLACES) {
      expect(search(name)[0]).toBe(name);
    }
  });

  it("still finds places by tag, after the names", () => {
    expect(search("rohan")).toEqual(expect.arrayContaining(["Edoras"]));
    expect(search("rohan")[0]).toBe("Rohan");
  });

  it("finds nothing for an empty search", () => {
    expect(search("  ")).toEqual([]);
  });
});
