import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { MapName } from "@/types/editorMap";
import { type Answer, KINDS, type Score, scoreMap, type Spot } from "./score";
import { traceMap } from "./traceMap";

/**
 * Traces the test maps with the algorithm and gives each one a score.
 *
 *   npm run score          compares with the last saved score
 *   npm run score:save     also saves the new score, to compare with later
 */
export interface MarkedMap extends Answer {
  picture: string;
  /** The names as the app reads them. Some shapes are left out because of them. */
  names?: MapName[];
}

const LABELS = {
  water: "Water",
  islands: "Islands",
  mountains: "Mountains",
  forest: "Forests",
};

export const read = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"));
type SavedScore = Pick<Score, "total" | "parts">;

const row = (...cells: (string | number)[]) =>
  cells
    .map((cell, i) => (i ? String(cell).padStart(9) : String(cell).padEnd(12)))
    .join("");
const change = (score = 0, before?: number) => {
  if (before === undefined) return "new";
  return score === before ? "same" : `${score > before ? "+" : ""}${score - before}`;
};
const list = (title: string, spots: Spot[]) =>
  spots.length
    ? [
        `${title}: ` +
          spots.map(({ kind, x, y }) => `${LABELS[kind]} at ${x},${y}`).join("; "),
      ]
    : [];

function report(title: string, score: Score, before?: SavedScore) {
  return [
    "",
    title,
    row("", "Found", "Right", "Whole", "Score", "Change"),
    ...KINDS.flatMap((kind) => {
      const part = score.parts[kind];
      if (!part) return [];
      const old = before?.parts[kind]?.score;
      return [
        row(LABELS[kind], part.found, part.right, part.whole, part.score, change(part.score, old)),
      ];
    }),
    row("Total", "", "", "", score.total, change(score.total, before?.total)),
    ...list("Missing", score.missing),
    ...list("Made up", score.madeUp),
  ].join("\n");
}

export const answers = (id: string) => read<MarkedMap>(`tests/score/answers/${id}.json`);

/** Every map has its own file of tests and of saved scores, so they can run at the same time. */
export async function check(
  id: string,
  title: string,
  map: MarkedMap,
  picture: Buffer,
  names?: MapName[],
) {
  const shapes = await traceMap(new Uint8Array(picture), map, names);
  const score = scoreMap(shapes, map);
  const file = `tests/score/saved/${id}.json`;
  const before = existsSync(file) ? read<SavedScore>(file) : undefined;
  console.log(report(title, score, before));
  const now: SavedScore = { total: score.total, parts: score.parts };
  if (process.env.SAVE_SCORE)
    writeFileSync(file, JSON.stringify(now, null, 2) + "\n");
}
