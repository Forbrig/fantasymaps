import { describe, expect, it } from "vitest";
import { eraseNames } from "@/lib/editor/eraseNames";

const [width, height] = [200, 100];
const box = { x: 100, y: 50, width: 80, height: 20, angle: 0 };

/** A sheet of paper with black bars: left, top, width, height */
const draw = (...bars: number[][]) => {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(200);
  for (const [left, top, w, h] of bars)
    for (let y = top; y < top + h; y++)
      for (let x = left; x < left + w; x++)
        pixels.fill(20, (y * width + x) * 4, (y * width + x) * 4 + 3);
  return pixels;
};
const isInk = (pixels: Uint8ClampedArray, x: number, y: number) =>
  pixels[(y * width + x) * 4] < 160;

describe("wiping the letters of names", () => {
  it("wipes a letter, and nothing outside the box", () => {
    const pixels = draw([90, 44, 4, 12], [20, 44, 4, 12]);
    const clean = eraseNames(pixels, width, height, [box]);
    expect(isInk(clean, 91, 50)).toBe(false);
    expect(isInk(clean, 21, 50)).toBe(true);
    // The picture itself stays as it is
    expect(isInk(pixels, 91, 50)).toBe(true);
  });

  it("keeps a coast that runs through a name", () => {
    const clean = eraseNames(
      draw([90, 44, 4, 12], [110, 0, 3, 100]), width, height, [box],
    );
    expect(isInk(clean, 91, 50)).toBe(false);
    for (let y = 0; y < height; y++) expect(isInk(clean, 111, y)).toBe(true);
  });

  it("follows the tilt of a name", () => {
    const steep = { ...box, angle: Math.PI / 2 };
    const pixels = draw([96, 20, 8, 4], [140, 48, 4, 4]);
    const clean = eraseNames(pixels, width, height, [steep]);
    expect(isInk(clean, 100, 21)).toBe(false);
    expect(isInk(clean, 141, 50)).toBe(true);
  });

  it("can handle a name at the edge of the picture", () => {
    const corner = { ...box, x: 5, y: 5 };
    const clean = eraseNames(draw([8, 3, 4, 6]), width, height, [corner]);
    expect(isInk(clean, 9, 5)).toBe(false);
  });
});
