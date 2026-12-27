import { describe, expect, it } from "vitest";
import {
  activeFilters,
  PLACE_FILTERS,
  toggleFilter,
} from "@/lib/placeFilters";

const all = new Set(PLACE_FILTERS.flatMap((f) => f.categories));

describe("place filters", () => {
  it("shows everything when no filter is active", () => {
    expect(activeFilters(all)).toEqual([]);
  });

  it("shows only the chosen group", () => {
    const next = toggleFilter(all, "Regions");
    expect([...next]).toEqual(["region"]);
    expect(activeFilters(next)).toEqual(["Regions"]);
  });

  it("combines filters", () => {
    const next = toggleFilter(toggleFilter(all, "Regions"), "Rivers");
    expect(activeFilters(next)).toEqual(["Regions", "Rivers"]);
  });

  it("shows everything again when the last filter is turned off", () => {
    expect(toggleFilter(toggleFilter(all, "Cities"), "Cities")).toEqual(all);
  });
});
