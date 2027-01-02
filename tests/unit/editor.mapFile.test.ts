import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapFileName, readMapFile, writeMapFile } from "@/lib/editor/mapFile";
import type { EditorMap } from "@/types/editorMap";

const bytes = new Uint8Array([0, 1, 2, 127, 128, 200, 255]);
const map: EditorMap = {
  id: "mine",
  title: "Terra dos Anões",
  book: "A book",
  picture: new Blob([bytes], { type: "image/png" }),
  width: 1000,
  height: 1500,
  step: "shapes",
  names: [{ id: "n", text: "Bree", x: 1, y: 2, width: 3, height: 4, angle: 0.1, isDoubtful: true, group: "city", style: { color: "blue", size: 9.5, isSlanted: true } }],
  shapes: [
    { id: "s", kind: "forest", name: "Wood", outline: [[[[0, 0], [9, 0], [9, 9], [0, 0]]]] },
  ],
  skipped: [[[[[1, 1], [2, 1], [2, 2], [1, 1]]]]],
  symbols: [
    { id: "t", symbol: "tree", x: 6.5, y: 3, size: 17, name: "", area: "s" },
    { id: "p", symbol: "peak", x: 500, y: 700.2, size: 60, name: "Erebor", area: null },
  ],
  lines: [],
  isFinished: true,
  updatedAt: 1,
};
const fileWith = (changes: object) =>
  writeMapFile(map).then(async (file) =>
    new Blob([JSON.stringify({ ...JSON.parse(await file.text()), ...changes })]),
  );

// The test browser can't open pictures
const openPicture = vi.fn();
beforeEach(() => {
  openPicture.mockReset().mockResolvedValue({ close() {} });
  vi.stubGlobal("createImageBitmap", openPicture);
});

describe("a map file", () => {
  it("brings everything back exactly as it was", async () => {
    const back = await readMapFile(await writeMapFile(map));
    const { id, picture, updatedAt, symbols, ...rest } = back;
    const { id: oldId, picture: oldPicture, updatedAt: oldTime, symbols: oldSymbols, ...expected } = map;
    expect(rest).toEqual(expected);
    const withoutId = ({ id: _, ...symbol }: { id: string }) => symbol;
    expect(symbols!.map(withoutId)).toEqual(oldSymbols!.map(withoutId));
    expect(picture.type).toBe(oldPicture.type);
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(bytes);
    expect(id).not.toBe(oldId);
    expect(updatedAt).toBeGreaterThan(oldTime);
  });

  it("gets a new id every time, so it never replaces a map", async () => {
    const file = await writeMapFile(map);
    const [one, two] = [await readMapFile(file), await readMapFile(file)];
    expect(one.id).not.toBe(two.id);
  });

  it("brings back a map whose names were not read yet", async () => {
    const back = await readMapFile(await writeMapFile({ ...map, names: null }));
    expect(back.names).toBeNull();
  });

  it.each([
    ["not JSON", async () => new Blob(["hello"])],
    ["another JSON file", async () => new Blob(['{"name":"x"}'])],
    ["an empty value", async () => new Blob(["null"])],
    ["broken shapes", () => fileWith({ shapes: [{ kind: "castle" }] })],
    ["a shape without an outline", () => fileWith({ shapes: [{ ...map.shapes[0], outline: [] }] })],
    ["an unknown group of names", () => fileWith({ names: [{ ...map.names![0], group: "toString" }] })],
    ["a broken lettering style", () => fileWith({ names: [{ ...map.names![0], style: { color: "pink" } }] })],
    ["broken names", () => fileWith({ names: [{ text: 5 }] })],
    ["no size", () => fileWith({ width: 0 })],
    ["a broken symbol", () => fileWith({ symbols: [[0, 1, 2]] })],
    ["a symbol of an area that isn't there", () => fileWith({ symbols: [[1, 1, 2, 17, 5]] })],
    ["a name for a symbol that isn't there", () => fileWith({ named: [[9, "Erebor"]] })],
    ["broken lines", () => fileWith({ lines: [{ kind: "wall" }] })],
    ["a missing picture", () => fileWith({ picture: undefined })],
    ["something that isn't a picture", () => fileWith({ picture: "data:text/html;base64,AAAA" })],
  ])("refuses %s", async (_, file) => {
    await expect(readMapFile(await file())).rejects.toThrow("isn't a Fantasy Maps map");
  });

  it("writes every symbol as a few numbers", async () => {
    const file = JSON.parse(await (await writeMapFile(map)).text());
    expect(file.version).toBe(2);
    expect(file.symbols).toEqual([[1, 6.5, 3, 17, 0], [0, 500, 700.2, 60, -1]]);
    expect(file.named).toEqual([[1, "Erebor"]]);
    expect(file.lines).toEqual([]);
  });

  it("gives a map from before symbols were saved its trees", async () => {
    const old = await fileWith({ version: 1, symbols: undefined, named: undefined, lines: undefined });
    const back = await readMapFile(old);
    expect(back.symbols!.length).toBeGreaterThan(0);
    expect(back.symbols!.every((s) => s.symbol === "tree" && s.area === "s")).toBe(true);
    expect(back.lines).toEqual([]);
  });

  it("brings back lines", async () => {
    const lines = [{ id: "l", kind: "river" as const, name: "Anduin", points: [[0, 0], [5, 5]] as [number, number][] }];
    const back = await readMapFile(await writeMapFile({ ...map, lines }));
    expect(back.lines).toEqual(lines);
  });

  it("refuses a picture that can't be opened", async () => {
    openPicture.mockRejectedValue(new Error("broken"));
    await expect(readMapFile(await writeMapFile(map))).rejects.toThrow("isn't a Fantasy Maps map");
  });

  it("says when the file comes from a newer version of the site", async () => {
    await expect(readMapFile(await fileWith({ version: 3 }))).rejects.toThrow("newer version");
  });

  it("is named after the map", () => {
    expect(mapFileName("Terra dos Anões!")).toBe("terra-dos-anoes.map.json");
    expect(mapFileName("")).toBe("map.map.json");
  });
});
