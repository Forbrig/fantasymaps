import type { MapName, Point } from "@/types/editorMap";
import { nameCorners } from "./geometry";

export type TextBox = Pick<MapName, "x" | "y" | "width" | "height" | "angle">;
export type ReadText = TextBox & { text: string; score: number };

/** The smallest tilted box around some points. */
export function tightBox(points: Point[]): TextBox | null {
  const hull = convexHull(points);
  let best: TextBox | null = null;
  hull.forEach(([x0, y0], i) => {
    const [x1, y1] = hull[(i + 1) % hull.length];
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const along = hull.map(([x, y]) => x * cos + y * sin);
    const across = hull.map(([x, y]) => y * cos - x * sin);
    const width = Math.max(...along) - Math.min(...along);
    const height = Math.max(...across) - Math.min(...across);
    if (best && width * height >= best.width * best.height) return;
    const a = (Math.max(...along) + Math.min(...along)) / 2;
    const b = (Math.max(...across) + Math.min(...across)) / 2;
    const [x, y] = [a * cos - b * sin, a * sin + b * cos];
    best = { x, y, width, height, angle };
  });
  return best;
}

function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const line: Point[] = [];
    for (const point of list) {
      while (line.length > 1 && turn(line.at(-2)!, line.at(-1)!, point) <= 0)
        line.pop();
      line.push(point);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** How much of the smaller box is covered by the other one, from 0 to 1. */
export function overlap(a: TextBox, b: TextBox): number {
  let area = nameCorners(a as MapName);
  const clip = nameCorners(b as MapName);
  clip.forEach(([px, py], i) => {
    const [qx, qy] = clip[(i + 1) % 4];
    const side = ([x, y]: Point) => (qx - px) * (y - py) - (qy - py) * (x - px);
    area = area.flatMap((point, j) => {
      const next = area[(j + 1) % area.length];
      const [d, e] = [side(point), side(next)];
      const kept = d >= 0 ? [point] : [];
      if (d * e >= 0) return kept;
      const t = d / (d - e);
      return [
        ...kept,
        [
          point[0] + (next[0] - point[0]) * t,
          point[1] + (next[1] - point[1]) * t,
        ] as Point,
      ];
    });
  });
  const shared = Math.abs(
    area.reduce((sum, [x, y], i) => {
      const [nx, ny] = area[(i + 1) % area.length];
      return sum + x * ny - nx * y;
    }, 0) / 2,
  );
  return shared / Math.min(a.width * a.height, b.width * b.height);
}

/** Where a part of a box is on the map. `part` is seen from the middle of the box. */
export function onMap(part: TextBox, box: TextBox): TextBox {
  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  return {
    x: box.x + part.x * cos - part.y * sin,
    y: box.y + part.x * sin + part.y * cos,
    width: part.width,
    height: part.height,
    angle: box.angle + part.angle,
  };
}

/** The same text is often read more than once. Keeps the best reading of each. */
export function keepBest(texts: ReadText[]): ReadText[] {
  const worth = ({ text, score }: ReadText) => score * Math.sqrt(text.length);
  const kept: ReadText[] = [];
  for (const text of [...texts].sort((a, b) => worth(b) - worth(a)))
    if (kept.every((other) => overlap(text, other) < 0.3)) kept.push(text);
  return kept;
}

const isUpper = (text: string) => text === text.toUpperCase();

/** "Minas" right above "Tirith" is one name. */
export function joinLines(texts: ReadText[]): ReadText[] {
  const names = texts
    .map((name) => ({ ...name, lastLine: name as TextBox }))
    .sort((a, b) => a.y - b.y);

  for (let i = 0; i < names.length; i++) {
    const upper = names[i];
    const next = names.findIndex(
      (lower) => lower !== upper && isNextLine(upper, upper.lastLine, lower),
    );
    if (next < 0) continue;
    const lower = names[next];
    const down = distanceDown(upper.lastLine, lower);
    const total = upper.height + lower.height;
    names[i] = {
      text: `${upper.text} ${lower.text}`,
      score: Math.min(upper.score, lower.score),
      angle: upper.angle,
      width: Math.max(upper.width, lower.width),
      height: upper.height + down,
      x: (upper.x * upper.height + lower.x * lower.height) / total,
      y: (upper.y * upper.height + lower.y * lower.height) / total,
      lastLine: lower,
    };
    names.splice(next, 1);
    // Look at the same name again: it may have a third line
    i -= next < i ? 2 : 1;
  }
  return names.map((name) => {
    const { text, score, x, y, width, height, angle } = name;
    return { text, score, x, y, width, height, angle };
  });
}

/**
 * Reads the lines in one box as one name, from top to bottom. Null when there
 * is only one line, because the reader does that better in one go.
 */
export function joinRows(lines: ReadText[]): { text: string; score: number } | null {
  const rows: ReadText[][] = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    if (row && line.y - row[0].y < Math.min(line.height, row[0].height) / 2)
      row.push(line);
    else rows.push([line]);
  }
  if (rows.length < 2) return null;
  return {
    text: rows
      .flatMap((row) => row.sort((a, b) => a.x - b.x))
      .map((line) => line.text)
      .join(" "),
    score: Math.min(...lines.map((line) => line.score)),
  };
}

const distanceDown = (line: TextBox, next: TextBox) =>
  (next.y - line.y) * Math.cos(line.angle) -
  (next.x - line.x) * Math.sin(line.angle);

function isNextLine(name: ReadText, line: TextBox, next: ReadText) {
  if (isUpper(name.text) !== isUpper(next.text) || next.text.startsWith("("))
    return false;
  const [small, big] = [line.height, next.height].sort((a, b) => a - b);
  const sideways = Math.abs(
    (next.x - line.x) * Math.cos(line.angle) +
      (next.y - line.y) * Math.sin(line.angle),
  );
  const down = distanceDown(line, next);
  return (
    Math.abs(line.angle - next.angle) < 0.1 &&
    big < 1.5 * small &&
    sideways < 0.25 * Math.max(line.width, next.width) &&
    down > 0.4 * line.height &&
    down < 1.35 * big
  );
}

/**
 * Cleans up what was read: "M O R D O R" becomes "MORDOR", and stray marks go.
 * `letters` has every letter and how far along the line it was.
 */
export function tidyText(raw: string, letters: [string, number][]): string {
  let text = raw;
  const words = text.split(" ");
  const isSpacedOut =
    letters.length > 3 &&
    isUpper(text) &&
    words.length > 1 &&
    (words.some((w) => w.length === 1) || words.every((w) => w.length < 4));
  if (isSpacedOut) {
    // A new word needs a clearly wider gap than the ones between letters
    const gaps = letters.slice(1).map(([, at], i) => at - letters[i][1]);
    const usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
    const isWide = (gap: number) => gap > usual * 1.7 && gap > usual + 2;
    text = letters
      .map(([letter], i) => (i && isWide(gaps[i - 1]) ? " " : "") + letter)
      .join("");
  }
  return text
    .replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{N}).!?]+$/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    // The circle of a city next to its name looks like an O
    .replace(/^O ?(?=\p{Lu}\p{Ll})/u, "")
    .replace(/(?<=\p{Ll})(O| [Oo])$/u, "");
}
