import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { deleteMap, listMaps, loadMap, saveMap } from "@/lib/editor/mapStorage";
import { toWorldMap } from "@/lib/editor/toWorldMap";
import { mapBounds } from "@/lib/mapBounds";
import { regionAt } from "@/lib/regions";
import { useEditorStore } from "@/lib/stores/editorStore";
import type { EditorMap } from "@/types/editorMap";

const map: EditorMap = {
  id: "test",
  title: "Test map",
  book: "A book",
  picture: new Blob(["picture"]),
  width: 1000,
  height: 700,
  step: "names",
  names: [
    { id: "n1", text: "Bree", x: 700, y: 100, width: 50, height: 20, angle: 0 },
    { id: "n2", text: "Mirkwood", x: 200, y: 200, width: 90, height: 20, angle: 0 },
  ],
  shapes: [
    {
      id: "s1",
      kind: "forest",
      name: "Mirkwood",
      outline: [[[[100, 100], [300, 100], [300, 300], [100, 300], [100, 100]]]],
    },
    { id: "s2", kind: "water", name: "", outline: [[[[0, 0], [9, 0], [9, 9], [0, 0]]]] },
  ],
  skipped: [],
  isFinished: true,
  updatedAt: 1,
};

describe("toWorldMap", () => {
  const world = toWorldMap(map, "blob:picture");

  it("makes an area of a named shape, and a place of any other name", () => {
    expect(world.places.map((p) => [p.name, p.category])).toEqual([
      ["Mirkwood", "forest"],
      ["Bree", "landmark"],
    ]);
  });

  it("draws the saved mountains and trees, and the usual ones on a map without", () => {
    expect(world.drawing!.symbols).toBeUndefined();
    const symbols = [{ id: "a", symbol: "peak" as const, x: 5, y: 6, size: 40, name: "Erebor", area: null }];
    expect(toWorldMap({ ...map, symbols }, "").drawing!.symbols).toEqual([
      { symbol: "peak", x: 5, y: 6, size: 40 },
    ]);
  });

  it("follows the group that the author chose for a name", () => {
    const [bree, mirkwood] = map.names!;
    const sorted = toWorldMap(
      { ...map, names: [{ ...bree, group: "city" }, { ...mirkwood, group: "kingdom" }] },
      "",
    );
    // The shape says that Mirkwood is a forest, and its name how early it shows
    expect(sorted.places.map((p) => [p.name, p.category, p.rank])).toEqual([
      ["Mirkwood", "forest", 2],
      ["Bree", "city", 3],
    ]);
  });

  it("puts everything in the right spot", () => {
    const [mirkwood, bree] = world.places;
    expect(regionAt(world, mirkwood.lng, mirkwood.lat)?.name).toBe("Mirkwood");
    expect(regionAt(world, bree.lng, bree.lat)).toBeUndefined();
    expect(bree.lng).toBeCloseTo(72);
    expect(world.hasNamesOnPicture).toBe(true);
    expect(bree.lat).toBeLessThan(mapBounds(world)[3]);
  });
});

describe("saved maps", () => {
  beforeEach(async () => {
    for (const { id } of await listMaps()) await deleteMap(id);
  });

  it("saves, lists the newest first, and deletes", async () => {
    await saveMap(map);
    await saveMap({ ...map, id: "newer", updatedAt: 2 });
    expect((await listMaps()).map((m) => m.id)).toEqual(["newer", "test"]);
    await deleteMap("newer");
    expect(await loadMap("newer")).toBeUndefined();
  });

  it("keeps every change made in the editor", async () => {
    await saveMap(map);
    await useEditorStore.getState().open("test");
    await useEditorStore.getState().update({ title: "New title" });
    expect(useEditorStore.getState().saved).toBe("yes");
    expect((await loadMap("test"))?.title).toBe("New title");
  });

  it("says when a map doesn't exist", async () => {
    await useEditorStore.getState().open("nope");
    expect(useEditorStore.getState().map).toBeNull();
  });
});
