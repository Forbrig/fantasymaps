import { describe, expect, it } from "vitest";
import { clusterPlaces } from "@/lib/clusterPlaces";
import type { Place, PlaceCategory } from "@/types/place";

const at = (id: string, x: number, y = 0, category: PlaceCategory = "city") => ({
  x,
  y,
  place: { id, category } as Place,
});
const ids = (places: Place[]) => places.map((p) => p.id);

describe("clusterPlaces", () => {
  it("groups places that are close and leaves the others alone", () => {
    const { clusters, singlePlaces } = clusterPlaces(
      [at("a", 0), at("b", 20), at("far", 300)],
      null,
    );
    expect(clusters.map((c) => ids(c.places))).toEqual([["a", "b"]]);
    expect(ids(singlePlaces)).toEqual(["far"]);
  });

  it("puts the group in the middle of its places", () => {
    const [group] = clusterPlaces([at("a", 0, 10), at("b", 20, 30)], null)
      .clusters;
    expect([group.x, group.y]).toEqual([10, 20]);
  });

  it("never hides the selected place in a group", () => {
    const { clusters, singlePlaces } = clusterPlaces(
      [at("a", 0), at("b", 10), at("c", 20)],
      "b",
    );
    expect(ids(clusters[0].places)).toEqual(["a", "c"]);
    expect(ids(singlePlaces)).toEqual(["b"]);
  });

  it("never groups regions", () => {
    const { clusters, singlePlaces } = clusterPlaces(
      [at("a", 0), at("region", 5, 0, "region")],
      null,
    );
    expect(clusters).toEqual([]);
    expect(ids(singlePlaces)).toEqual(["a", "region"]);
  });

  it("counts each place once", () => {
    const { clusters } = clusterPlaces(
      [at("a", 0), at("b", 40), at("c", 80), at("d", 120)],
      null,
    );
    expect(clusters.flatMap((c) => ids(c.places))).toEqual(["a", "b", "c", "d"]);
  });
});
