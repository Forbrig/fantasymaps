import { boxOf, nameCorners } from "./geometry";
import type { TextBox } from "./textBoxes";

/** How much darker than the paper ink is */
const INK = 38;

/**
 * A copy of the picture without the letters of the names, so they aren't taken
 * for a part of the map. Ink that lies inside the box of a name is a letter. Ink
 * that goes on outside of it, such as a coast or a mountain, stays.
 */
export function eraseNames(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  names: TextBox[],
): Uint8ClampedArray {
  const clean = pixels.slice();
  for (const name of names) eraseName(clean, width, height, name);
  return clean;
}

function eraseName(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  name: TextBox,
) {
  const spots = spotsIn(name, width, height);
  if (!spots.length) return;
  const greyAt = (i: number) =>
    0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2];
  const greys = spots.map(greyAt).sort((a, b) => a - b);
  // Letters and mountains can cover a lot, but the paper is always the lightest
  const paper = greys[Math.floor(greys.length * 0.8)];
  const inside = new Set(spots);
  const ink = new Set(spots.filter((i) => paper - greyAt(i) > INK));

  const color = [0, 1, 2].map((c) => {
    const light = spots.filter((i) => !ink.has(i));
    return light.reduce((sum, i) => sum + pixels[i * 4 + c], 0) / light.length;
  });
  const around = (i: number) => {
    const x = i % width;
    const near: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (x + dx >= 0 && x + dx < width) near.push(i + dy * width + dx);
    return near.filter((at) => at >= 0 && at < width * height);
  };

  while (ink.size) {
    const [start] = ink;
    ink.delete(start);
    const stroke = [start];
    let goesOn = false;
    // The list grows while it is read
    for (const i of stroke)
      for (const next of around(i)) {
        if (!inside.has(next)) goesOn ||= paper - greyAt(next) > INK;
        else if (ink.delete(next)) stroke.push(next);
      }
    if (goesOn) continue;
    // The soft edge of a letter goes too
    for (const i of new Set(stroke.flatMap(around)))
      if (!ink.has(i)) color.forEach((v, c) => (pixels[i * 4 + c] = v));
  }
}

/** Every pixel inside the box of a name */
function spotsIn(name: TextBox, width: number, height: number): number[] {
  const box = boxOf(nameCorners(name));
  const cos = Math.cos(name.angle);
  const sin = Math.sin(name.angle);
  const spots: number[] = [];
  const bottom = Math.min(height - 1, box.y + box.height);
  const right = Math.min(width - 1, box.x + box.width);
  for (let y = Math.max(0, Math.floor(box.y)); y <= bottom; y++)
    for (let x = Math.max(0, Math.floor(box.x)); x <= right; x++) {
      const along = (x - name.x) * cos + (y - name.y) * sin;
      const across = (y - name.y) * cos - (x - name.x) * sin;
      if (
        Math.abs(along) <= name.width / 2 &&
        Math.abs(across) <= name.height / 2
      )
        spots.push(y * width + x);
    }
  return spots;
}
