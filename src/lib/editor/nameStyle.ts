import type { NameStyle } from "@/types/editorMap";
import type { TextBox } from "./textBoxes";

interface Picture {
  /** Red, green, blue and alpha of every pixel */
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Spots looked at per pixel, in each direction. Letters on a map are tiny. */
const FINE = 3;
/** How far slanted letters lean over at least */
const LEAN = 0.13;

export interface NameLook {
  /** Null when no letters can be told apart */
  style: NameStyle | null;
  /** Where the circle of a city stands, if there is one in the box */
  circle: "start" | "end" | null;
}
const NOTHING: NameLook = { style: null, circle: null };

/**
 * How a name is written. Mapmakers use it as a code: slanted blue letters for
 * water, big ones for kingdoms, and a circle next to a city.
 */
export function lookAtName(picture: Picture, box: TextBox): NameLook {
  const width = Math.round(box.width * FINE);
  const height = Math.round(box.height * FINE);
  if (width < 2 || height < 2) return NOTHING;
  const colors = levelOut(picture, box, width, height);
  const greys = new Float32Array(width * height);
  for (let i = 0; i < greys.length; i++)
    greys[i] =
      0.299 * colors[i * 3] + 0.587 * colors[i * 3 + 1] + 0.114 * colors[i * 3 + 2];

  const sorted = Float32Array.from(greys).sort();
  const at = (part: number) => sorted[Math.floor((sorted.length - 1) * part)];
  const [dark, usual, light] = [at(0.03), at(0.5), at(0.97)];
  if (light - dark < 40) return NOTHING;
  // Letters cover less than what is behind them
  const isLight = light - usual > usual - dark && usual < 150;
  const cut = isLight ? (light + usual) / 2 : (dark + at(0.8)) / 2;
  const ink = Uint8Array.from(greys, (v) => (isLight ? v > cut : v < cut) ? 1 : 0);
  const circle = leaveOutCircle(ink, width, height);

  const size = letterHeight(ink, width, height) / FINE;
  if (!size) return { style: null, circle };
  const style: NameStyle = {
    color: !isLight
      ? inkColor(colors, greys, at(0.06))
      : inkColor(colors, greys, usual) === "blue"
        ? "blue"
        : "light",
    size: Math.round(size * 10) / 10,
    isSlanted: leanOf(ink, width, height) > LEAN,
  };
  return { style, circle };
}

/** The part of the picture in a box, laid level: three colors for every spot */
function levelOut({ pixels, ...picture }: Picture, box: TextBox, width: number, height: number) {
  const colors = new Float32Array(width * height * 3);
  const [cos, sin] = [Math.cos(box.angle), Math.sin(box.angle)];
  const inside = (v: number, end: number) => Math.max(0, Math.min(end - 1.001, v));
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const along = (column + 0.5) / FINE - box.width / 2;
      const across = (row + 0.5) / FINE - box.height / 2;
      const x = inside(box.x + along * cos - across * sin - 0.5, picture.width);
      const y = inside(box.y + along * sin + across * cos - 0.5, picture.height);
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [x - left, y - top];
      const first = (top * picture.width + left) * 4;
      const below = first + (top + 1 < picture.height ? picture.width * 4 : 0);
      for (let c = 0; c < 3; c++)
        colors[(row * width + column) * 3 + c] =
          (pixels[first + c] * (1 - fx) + pixels[first + 4 + c] * fx) * (1 - fy) +
          (pixels[below + c] * (1 - fx) + pixels[below + 4 + c] * fx) * fy;
    }
  return colors;
}

/** The color of the darkest spots, because the others are mixed with the paper */
function inkColor(colors: Float32Array, greys: Float32Array, darkest: number) {
  const sum = [0, 0, 0];
  let count = 0;
  greys.forEach((v, i) => {
    if (v > darkest) return;
    count++;
    for (let c = 0; c < 3; c++) sum[c] += colors[i * 3 + c];
  });
  const [r, g, b] = sum.map((v) => v / count);
  // Purple has more red than green
  if (b - r > 35 && b >= g - 5 && g > r + 10) return "blue";
  if (g - r > 25) return "green";
  return "dark";
}

/** The circle of a city can stand next to its name, and is taller than the letters. Says at which end. */
function leaveOutCircle(ink: Uint8Array, width: number, height: number) {
  let circle: NameLook["circle"] = null;
  const seen = new Uint8Array(ink.length);
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || seen[start]) continue;
    const part = [start];
    seen[start] = 1;
    let [left, right, top, bottom] = [width, 0, height, 0];
    // The list grows while it is read
    for (const i of part) {
      const x = i % width;
      const y = (i - x) / width;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (const next of [x ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width])
        if (ink[next] && !seen[next]) {
          seen[next] = 1;
          part.push(next);
        }
    }
    const [wide, high] = [right - left + 1, bottom - top + 1];
    const isAtEnd = left < height * 0.4 || right > width - height * 0.4;
    const isRound = Math.abs(wide - high) < high * 0.25 && high > height * 0.3;
    const inPart = new Set(part);
    // From the middle, a circle is there in every direction. A "D" has corners, and a "C" a gap
    const isInk = (turn: number, reach: number) => {
      const angle = (turn * Math.PI) / 8;
      const x = Math.round((left + right + Math.cos(angle) * reach * wide) / 2);
      const y = Math.round((top + bottom + Math.sin(angle) * reach * high) / 2);
      return inPart.has(y * width + x);
    };
    const isRing =
      isRound &&
      !isInk(0, 0) &&
      Array.from({ length: 16 }, (_, turn) => turn).every(
        (turn) =>
          [0.5, 0.6, 0.7, 0.8, 0.9].some((reach) => isInk(turn, reach)) &&
          !isInk(turn, 1.2),
      );
    // A circle is as wide as it is high. The letter O is narrower, and small ones are lower
    const isCircle =
      isRing &&
      Math.abs(wide - high) < high * 0.1 &&
      high > height * 0.45 &&
      (left < height * 0.6 || right > width - height * 0.6);
    if (isCircle) circle = left + right < width ? "start" : "end";
    if (isCircle || (isAtEnd && isRing)) for (const i of part) ink[i] = 0;
  }
  return circle;
}

/** The height of the tallest line of text */
function letterHeight(ink: Uint8Array, width: number, height: number): number {
  const rows = Array.from({ length: height }, (_, row) =>
    ink.subarray(row * width, (row + 1) * width).reduce((sum, v) => sum + v, 0),
  );
  const least = Math.max(...rows) * 0.12;
  let tallest = 0;
  let line = 0;
  for (const count of rows) {
    line = count > least ? line + 1 : 0;
    tallest = Math.max(tallest, line);
  }
  return tallest;
}

/** How far the letters lean over. Pushed upright, their stems line up best. */
function leanOf(ink: Uint8Array, width: number, height: number): number {
  let [best, most] = [0, -1];
  for (let lean = -0.1; lean < 0.42; lean += 0.05) {
    const columns = new Float64Array(width + height);
    ink.forEach((v, i) => {
      if (!v) return;
      const x = i % width;
      const y = (i - x) / width;
      const to = Math.round(x + (y - height / 2) * lean + height / 2);
      if (to >= 0 && to < columns.length) columns[to]++;
    });
    let sharpness = 0;
    for (let i = 1; i < columns.length; i++)
      sharpness += (columns[i] - columns[i - 1]) ** 2;
    if (sharpness > most) [best, most] = [lean, sharpness];
  }
  return best;
}
