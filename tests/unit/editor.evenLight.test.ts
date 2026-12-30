import { describe, expect, it } from "vitest";
import { evenLight, lightOf } from "@/lib/editor/evenLight";

/** A picture that goes from one color to another in 256 steps */
const ramp = (from: number[], to: number[]) =>
  Uint8ClampedArray.from({ length: 256 * 4 }, (_, i) => {
    const [step, c] = [Math.floor(i / 4) / 255, i % 4];
    return c === 3 ? 255 : from[c] + (to[c] - from[c]) * step;
  });
const evened = (pixels: Uint8ClampedArray) => evenLight(pixels, lightOf(pixels));
const ends = (pixels: Uint8ClampedArray) => [
  [...pixels.slice(0, 3)],
  [...pixels.slice(-4, -1)],
];

describe("evening out the light of a picture", () => {
  it("makes a faded picture and a dark one use the whole range", () => {
    for (const pixels of [ramp([110, 110, 110], [230, 230, 230]), ramp([5, 5, 5], [140, 140, 140])])
      expect(ends(evened(pixels))).toEqual([[0, 0, 0], [255, 255, 255]]);
  });

  it("takes a warm tint away", () => {
    expect(ends(evened(ramp([20, 20, 10], [250, 220, 140])))).toEqual([
      [0, 0, 0],
      [255, 255, 255],
    ]);
  });

  it("leaves a picture with enough light and dark as it is", () => {
    const pixels = ramp([20, 10, 0], [235, 220, 190]);
    expect(lightOf(pixels)).toBeNull();
    expect(evened(pixels)).toBe(pixels);
  });

  it("isn't misled by a few very dark or light spots", () => {
    const pixels = new Uint8ClampedArray(4000 * 4).map((_, i) =>
      i % 4 === 3 ? 255 : 100 + (Math.floor(i / 4) % 100),
    );
    pixels.set([0, 0, 0, 255, 255, 255, 255, 255]);
    expect(lightOf(pixels)).toEqual([[100, 199], [100, 199], [100, 199]]);
  });

  it("doesn't blow up an empty picture, or paint outside of it", () => {
    expect(lightOf(ramp([200, 200, 200], [210, 210, 210]))).toBeNull();
    expect(lightOf(new Uint8ClampedArray(40))).toBeNull();
    // Around a wide picture there is nothing, also not to measure
    const pixels = ramp([110, 110, 110], [230, 230, 230]);
    const padded = new Uint8ClampedArray(pixels.length * 2);
    padded.set(pixels);
    expect(lightOf(padded)).toEqual(lightOf(pixels));
    expect([...evened(padded).slice(-4)]).toEqual([0, 0, 0, 0]);
  });
});
