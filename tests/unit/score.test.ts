import { describe, expect, it } from "vitest";
import type { Outline, Ring, ShapeKind } from "@/types/editorMap";
import { type Answer, scoreMap } from "../score/score";

const box = (x: number, y: number, width: number, height = width): Ring => [
  [x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y],
];
const answer: Answer = {
  width: 1400,
  height: 1000,
  water: [box(0, 0, 500, 1000), box(1000, 100, 100)],
  land: [box(200, 400, 60)],
  mountains: [box(700, 100, 100), box(700, 600, 100)],
  forest: [box(1000, 600, 200)],
};
const shape = (kind: ShapeKind, ...outline: Outline) => ({ kind, outline });
const right = [
  shape("water", [box(0, 0, 500, 1000), box(200, 400, 60)]),
  shape("water", [box(1000, 100, 100)]),
  shape("mountains", [box(700, 100, 100)]),
  shape("mountains", [box(700, 600, 100)]),
  shape("forest", [box(1000, 600, 200)]),
];
const without = (...left: number[]) => right.filter((_, i) => !left.includes(i));

describe("the score of a traced map", () => {
  it("is 100 for a perfect map and 0 for an empty one", () => {
    expect(scoreMap(right, answer).total).toBe(100);
    expect(scoreMap([], answer).total).toBe(0);
  });

  it("forgives an edge that is a few pixels off", () => {
    const moved = [...without(4), shape("forest", [box(1004, 603, 200)])];
    expect(scoreMap(moved, answer).total).toBe(100);
  });

  it("goes down when something is missing, and says where", () => {
    const { parts, missing } = scoreMap(without(3), answer);
    expect(parts.mountains).toMatchObject({ found: 50, right: 100, score: 67 });
    expect(parts.forest!.score).toBe(100);
    expect(missing).toEqual([{ kind: "mountains", x: 750, y: 650 }]);
  });

  it("goes down when something is made up, and says where", () => {
    const { parts, madeUp } = scoreMap(
      [...right, shape("forest", [box(700, 800, 200)])],
      answer,
    );
    expect(parts.forest).toMatchObject({ found: 100, right: 50, score: 67 });
    expect(madeUp).toEqual([{ kind: "forest", x: 800, y: 900 }]);
  });

  it("doesn't care in how many pieces a shape is traced", () => {
    const halves = [
      ...without(4),
      shape("forest", [box(1000, 600, 100, 200)]),
      shape("forest", [box(1100, 600, 100, 200)]),
    ];
    const { total, parts } = scoreMap(halves, answer);
    expect(total).toBe(100);
    expect(parts.forest!.whole).toBe(100);
  });

  it("says when a place was cut in two, even if hardly anything is missing", () => {
    const cut = [
      ...without(4),
      shape("forest", [box(1000, 600, 98, 200)]),
      shape("forest", [box(1102, 600, 98, 200)]),
    ];
    const { forest } = scoreMap(cut, answer).parts;
    expect(forest).toMatchObject({ score: 100, whole: 50 });
  });

  it("counts islands by themselves, because they are tiny next to the sea", () => {
    const { parts } = scoreMap(
      [...without(0), shape("water", [box(0, 0, 500, 1000)])],
      answer,
    );
    expect(parts.water!.score).toBeGreaterThan(98);
    expect(parts.islands!.score).toBe(0);
  });

  it("counts islands half, and the other kinds in full", () => {
    const noIslands = [...without(0), shape("water", [box(0, 0, 500, 1000)])];
    // 3 of 3.5 parts are right
    expect(scoreMap(noIslands, answer).total).toBe(86);
    expect(scoreMap(without(4), answer).total).toBe(71);
  });

  it("ignores slivers of a few pixels", () => {
    const speck = [...right, shape("forest", [box(800, 800, 3)])];
    expect(scoreMap(speck, answer)).toMatchObject({ total: 100, madeUp: [] });
  });

  it("leaves out a kind that isn't on the map, unless it was made up", () => {
    const noForest = { ...answer, forest: [] };
    expect(scoreMap(without(4), noForest)).toMatchObject({
      total: 100,
      parts: { forest: null },
    });
    expect(scoreMap(right, noForest).parts.forest!.score).toBe(0);
  });
});
