import { describe, expect, it } from "vitest";
import { lookAtName } from "@/lib/editor/nameStyle";
import { withoutCircle } from "@/lib/editor/names";

type Color = [number, number, number];
const PAPER: Color = [235, 225, 200];

/** A picture with ten stems, like a line of "llllllllll" */
function draw(ink: Color, { paper = PAPER, height = 12, slant = 0, hasDot = false, dotAt = 9, dotWidth = 1 } = {}) {
  const [width, all] = [120, 30];
  const pixels = new Uint8ClampedArray(width * all * 4).fill(255);
  for (let y = 0; y < all; y++)
    for (let x = 0; x < width; x++) {
      const up = 15 + height / 2 - y;
      const at = x - 25 - up * slant;
      const isStem = up > 0 && up <= height && at >= 0 && at < 80 && at % 8 < 2;
      const far = Math.hypot((x - dotAt) / dotWidth, y - 15);
      const isInk = isStem || (hasDot && far > 5 && far < 8);
      pixels.set(isInk ? ink : paper, (y * width + x) * 4);
    }
  return { pixels, width, height: all };
}
const styleOf = (...args: Parameters<typeof lookAtName>) => lookAtName(...args).style;
const box = { x: 60, y: 15, width: 120, height: 24, angle: 0 };

describe("how a name is written", () => {
  it("knows the color of the letters", () => {
    expect(styleOf(draw([30, 25, 20]), box)?.color).toBe("dark");
    expect(styleOf(draw([30, 70, 150]), box)?.color).toBe("blue");
    expect(styleOf(draw([30, 100, 40]), box)?.color).toBe("green");
  });

  it("knows white letters on a sign from white letters on water", () => {
    const on = (paper: Color) => styleOf(draw([255, 255, 255], { paper }), box)?.color;
    expect(on([90, 45, 95])).toBe("light");
    expect(on([70, 50, 120])).toBe("light");
    expect(on([40, 90, 140])).toBe("blue");
  });

  it("measures the letters, not the box or the circle of a city", () => {
    for (const height of [8, 12])
      for (const hasDot of [false, true]) {
        const size = styleOf(draw([0, 0, 0], { height, hasDot }), box)!.size;
        expect(Math.abs(size - height)).toBeLessThan(1);
      }
  });

  it("sees whether the letters lean over", () => {
    expect(styleOf(draw([0, 0, 0]), box)?.isSlanted).toBe(false);
    expect(styleOf(draw([0, 0, 0], { slant: 0.25 }), box)?.isSlanted).toBe(true);
  });

  it("says nothing about an empty box, or one off the picture", () => {
    expect(styleOf(draw(PAPER), box)).toBeNull();
    expect(styleOf(draw([0, 0, 0]), { ...box, x: 900 })).toBeNull();
    expect(styleOf(draw([0, 0, 0]), { ...box, width: 0 })).toBeNull();
  });
});

describe("the circle of a city next to its name", () => {
  const circleIn = (more: Parameters<typeof draw>[1]) => lookAtName(draw([0, 0, 0], more), box).circle;

  it("is found at either end", () => {
    expect(circleIn({ hasDot: true })).toBe("start");
    expect(circleIn({ hasDot: true, dotAt: 112 })).toBe("end");
    expect(circleIn({})).toBeNull();
  });

  it("isn't the letter O, which is narrower", () => {
    expect(circleIn({ hasDot: true, dotWidth: 0.82 })).toBeNull();
  });

  it("is no letter of the name", () => {
    expect(withoutCircle("O Rosby", "start")).toBe("Rosby");
    expect(withoutCircle("Lannisport o", "end")).toBe("Lannisport");
    expect(withoutCircle("0 The Twins", "start")).toBe("The Twins");
  });

  it("is dropped without looking when it is stuck to the name, because no word is like that", () => {
    expect(withoutCircle("OWhite Harbor", null)).toBe("White Harbor");
    expect(withoutCircle("OldtownO", null)).toBe("Oldtown");
  });

  it("leaves real words alone", () => {
    // Portuguese for "The Shire"
    expect(withoutCircle("O Condado", null)).toBe("O Condado");
    for (const text of ["Old Oak", "Ocean Road", "Oldtown", "ORTHANC", "OLD FOREST", "O", "Tokyo"])
      for (const circle of ["start", "end", null] as const)
        expect(withoutCircle(text, circle)).toBe(text);
  });
});
