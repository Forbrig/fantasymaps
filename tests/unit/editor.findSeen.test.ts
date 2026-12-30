import { describe, expect, it } from "vitest";
import { SeenFinder } from "@/lib/editor/findSeen";

const WIDTH = 200;
const HEIGHT = 100;
type Test = (x: number, y: number) => boolean;
const mask = (test: Test) =>
  Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
    test(i % WIDTH, Math.floor(i / WIDTH)) ? 1 : 0,
  );
/** What the AI thinks: this sure inside, and not at all outside */
const sure = (how: number, test: Test) => Float32Array.from(mask(test), (v) => v * how);
const nowhere = mask(() => false);
const left: Test = (x, y) => x > 10 && x < 60 && y > 10 && y < 60;
const right: Test = (x, y) => x > 110 && x < 160 && y > 10 && y < 60;

const find = (
  mountains: Float32Array,
  forest: Float32Array,
  { water = nowhere, flatForest = nowhere, done = nowhere } = {},
) =>
  new SeenFinder(WIDTH, HEIGHT)
    .find({ mountains, forest }, { water, flatForest, done })
    .map(({ kind, x, canOverlap }) => ({ kind, isLeft: x < 80, canOverlap }));
const nothing = sure(0, left);
const forestAt = (isLeft: boolean) => ({ kind: "forest", isLeft, canOverlap: true });

describe("SeenFinder", () => {
  it("turns what the AI saw into shapes that can lie on each other", () => {
    expect(find(sure(0.9, right), sure(0.9, left))).toEqual([
      { kind: "mountains", isLeft: false, canOverlap: true },
      forestAt(true),
    ]);
  });

  it("leaves out specks", () => {
    expect(find(nothing, sure(0.9, (x, y) => x < 15 && y < 15))).toEqual([]);
  });

  it("accepts less when the AI is unsure about the whole map, but not nearly nothing", () => {
    expect(find(nothing, sure(0.2, left))).toEqual([forestAt(true)]);
    expect(find(nothing, sure(0.07, left))).toEqual([]);
    // It is sure about something here, so the weak part doesn't count
    const weak = sure(0.2, left);
    const mixed = sure(0.9, right).map((v, i) => v || weak[i]);
    expect(find(nothing, mixed)).toEqual([forestAt(false)]);
  });

  it("adds a flat green forest, and then doesn't accept less from the AI", () => {
    expect(find(nothing, sure(0.2, left), { flatForest: mask(right) })).toEqual([
      forestAt(false),
    ]);
  });

  it("leaves out what is in the water, or on the map already", () => {
    expect(find(sure(0.9, left), sure(0.9, right), { water: mask(left) })).toEqual([
      forestAt(false),
    ]);
    expect(find(sure(0.9, left), sure(0.9, right), { done: mask(right) })).toEqual([
      { kind: "mountains", isLeft: true, canOverlap: true },
    ]);
  });
});
