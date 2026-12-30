import { describe, expect, it } from "vitest";
import { enlarge, howLikely, sizeFor, tileStarts, VALUES } from "@/lib/editor/patches";

describe("cutting a picture into patches", () => {
  it("makes the longest side the asked size, and both sides whole patches", () => {
    expect(sizeFor({ width: 3000, height: 1000 }, 1280)).toEqual({ width: 1280, height: 432 });
    expect(sizeFor({ width: 500, height: 2000 }, 2048)).toEqual({ width: 512, height: 2048 });
  });

  it("covers the whole side with tiles that overlap", () => {
    expect(tileStarts(700)).toEqual([0]);
    expect(tileStarts(1280)).toEqual([0, 512]);
    expect(tileStarts(2048)).toEqual([0, 512, 1024, 1280]);
  });
});

describe("how likely a kind is", () => {
  const columns = 3;
  /** Three patches next to each other. Only the last one has the first value. */
  const values = new Float32Array(columns * VALUES);
  values[1] = 5;
  values[VALUES + 1] = 2;
  values[2 * VALUES] = 9;

  it("goes by the direction of the values, and not by how big they are", () => {
    // Counts only the patch itself: 20 at most, minus 10
    const learned = new Float32Array(2 * VALUES + 1);
    learned[0] = 1;
    learned[2 * VALUES] = -10;
    const [likely] = howLikely({ values, columns, rows: 1 }, learned);
    expect(likely[0]).toBeLessThan(0.001);
    expect(likely[2]).toBeGreaterThan(0.999);
  });

  it("also looks at the patches around it, and repeats the edge", () => {
    const learned = new Float32Array(2 * VALUES + 1);
    learned[VALUES] = 1;
    const [likely] = howLikely({ values, columns, rows: 1 }, learned);
    const chance = (sum: number) => 1 / (1 + Math.exp(-sum));
    expect(likely[0]).toBeCloseTo(chance(0));
    expect(likely[1]).toBeCloseTo(chance(20 / 3));
    expect(likely[2]).toBeCloseTo(chance(40 / 3));
  });

  it("gives one answer for every kind that was learned", () => {
    const learned = new Float32Array(2 * (2 * VALUES + 1));
    expect(howLikely({ values, columns, rows: 1 }, learned)).toHaveLength(2);
  });
});

it("enlarges with soft steps", () => {
  const big = enlarge(Float32Array.of(0, 1), { width: 2, height: 1 }, { width: 4, height: 2 });
  expect([...big]).toEqual([0, 0.25, 0.75, 1, 0, 0.25, 0.75, 1]);
});
