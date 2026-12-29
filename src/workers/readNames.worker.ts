import {
  joinLines,
  joinRows,
  onMap,
  keepBest,
  type ReadText,
  type TextBox,
  tidyText,
  tightBox,
} from "@/lib/editor/textBoxes";
import type { Point } from "@/types/editorMap";
import { createSession, downloadAll, loadOnnx, type Onnx } from "./onnx";
import { reportProgress, serve } from "./rpc";

/**
 * Reads the names written on a map with PP-OCRv6: one small model finds text
 * and a second one reads it. The map is read in tiles, at two sizes, because
 * maps have both tiny and very wide names.
 */
const FILES = { "names-find.bin": 9929594, "names-read.bin": 21234383 };
const TILE = 960;
const OVERLAP = 240;
const MAP_SIZES = [1700, 3200];
const LINE_HEIGHT = 48;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

export type ReadProgress = { loading: number } | { names: ReadText[]; part: number };

let onnx: typeof Onnx;
let finderFile: Uint8Array;
let finder: Onnx.InferenceSession;
let usesGpu = false;
let reader: Onnx.InferenceSession;
let letters: string[] = [];

const canvas = (width: number, height: number) =>
  new OffscreenCanvas(width, height).getContext("2d", {
    willReadFrequently: true,
  })!;

/** Pixels as the models want them: one color after the other, blue first */
function toInput(
  pixels: Uint8ClampedArray,
  scale: (value: number, color: number) => number,
) {
  const count = pixels.length / 4;
  const input = new Float32Array(3 * count);
  for (let i = 0; i < count; i++)
    for (let c = 0; c < 3; c++)
      input[c * count + i] = scale(pixels[i * 4 + 2 - c], c);
  return input;
}

/** Where the text is on a tile */
async function findText(tile: OffscreenCanvasRenderingContext2D) {
  const input = toInput(
    tile.getImageData(0, 0, TILE, TILE).data,
    (v, c) => (v / 255 - MEAN[c]) / SPREAD[c],
  );
  const output = await finder.run({
    x: new onnx.Tensor("float32", input, [1, 3, TILE, TILE]),
  });
  const chance = (await Object.values(output)[0].getData()) as Float32Array;
  const seen = new Uint8Array(chance.length);
  const found: TextBox[] = [];

  for (let start = 0; start < chance.length; start++) {
    if (chance[start] <= 0.3 || seen[start]) continue;
    const stack = [start];
    const border: Point[] = [];
    let [sum, count] = [0, 0];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % TILE;
      const y = (i - x) / TILE;
      sum += chance[i];
      count++;
      let isBorder = false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          const next = ny * TILE + nx;
          const isText =
            nx >= 0 && ny >= 0 && nx < TILE && ny < TILE && chance[next] > 0.3;
          if (!isText) isBorder = true;
          else if (!seen[next]) {
            seen[next] = 1;
            stack.push(next);
          }
        }
      if (isBorder) border.push([x, y]);
    }
    if (count < 30 || sum / count < 0.5) continue;
    const box = tightBox(border);
    if (box && Math.min(box.width, box.height) >= 4) found.push(upright(box));
  }
  return found;
}

/** The model marks only the core of the text, so make the box bigger, and lay it along the text */
function upright({ x, y, width, height, angle }: TextBox): TextBox {
  const room = (width * height * 1.6) / (width + height);
  let [long, short, turn] = [width + room, height + room, angle];
  if (long < short) [long, short, turn] = [short, long, angle + Math.PI / 2];
  const half = Math.PI / 2;
  turn = ((((turn + half) % Math.PI) + Math.PI) % Math.PI) - half;
  return { x, y, width: long, height: short, angle: turn };
}

async function readText(map: ImageBitmap, box: TextBox) {
  const height = LINE_HEIGHT;
  const width = Math.max(
    height,
    Math.min(1600, Math.round((box.width * height) / box.height)),
  );
  const line = canvas(width, height);
  line.imageSmoothingQuality = "high";
  line.fillStyle = "#888";
  line.fillRect(0, 0, width, height);
  line.translate(width / 2, height / 2);
  line.rotate(-box.angle);
  line.scale(height / box.height, height / box.height);
  line.drawImage(map, -box.x, -box.y);

  const input = toInput(
    line.getImageData(0, 0, width, height).data,
    (v) => v / 127.5 - 1,
  );
  const output = await reader.run({
    x: new onnx.Tensor("float32", input, [1, 3, height, width]),
  });
  const [result] = Object.values(output);
  const [, steps, size] = result.dims;
  const chance = result.data as Float32Array;

  // Each step names one letter or none (0). The same one twice in a row counts once.
  let raw = "";
  let sum = 0;
  let count = 0;
  let last = -1;
  const spots: [string, number][] = [];
  for (let step = 0; step < steps; step++) {
    let best = 0;
    for (let i = 1; i < size; i++)
      if (chance[step * size + i] > chance[step * size + best]) best = i;
    if (best && best !== last) {
      const letter = letters[best] ?? "";
      if (letter !== " ") spots.push([letter, step]);
      raw += letter;
      sum += chance[step * size + best];
      count++;
    }
    last = best;
  }
  return { text: tidyText(raw, spots), score: count ? sum / count : 0 };
}

/** Steep text could run up or down, so read it both ways */
async function readBox(map: ImageBitmap, box: TextBox): Promise<ReadText> {
  const first = { ...box, ...(await readText(map, box)) };
  if (Math.abs(box.angle) < 0.87) return first;
  const turned = { ...box, angle: box.angle + Math.PI };
  const second = { ...turned, ...(await readText(map, turned)) };
  return second.score > first.score ? second : first;
}

/**
 * Reads what is inside a box that the author drew, and nothing around it. When
 * there is one line in it, the result has the box that fits around that line.
 */
async function readInside(map: ImageBitmap, box: TextBox): Promise<ReadText> {
  // Only this part of the map, laid level
  const [width, height] = [Math.ceil(box.width), Math.ceil(box.height)];
  const cut = canvas(width, height);
  cut.translate(width / 2, height / 2);
  cut.rotate(-box.angle);
  cut.drawImage(map, -box.x, -box.y);
  const part = await createImageBitmap(cut.canvas);

  // Letters much bigger than on a map are hard to find
  const scale = Math.min((TILE * 0.9) / width, 120 / height);
  const [left, top] = [(TILE - width * scale) / 2, (TILE - height * scale) / 2];
  const tile = canvas(TILE, TILE);
  tile.fillStyle = "#999";
  tile.fillRect(0, 0, TILE, TILE);
  tile.imageSmoothingQuality = "high";
  tile.drawImage(part, left, top, width * scale, height * scale);

  const lines: ReadText[] = [];
  for (const line of await findText(tile)) {
    const read = await readBox(part, {
      x: (line.x - left) / scale,
      y: (line.y - top) / scale,
      width: line.width / scale,
      height: line.height / scale,
      angle: line.angle,
    });
    if (isName(read)) lines.push(read);
  }
  if (lines.length === 1) {
    const [line] = lines;
    const { x, y } = line;
    return {
      ...line,
      ...onMap({ ...line, x: x - width / 2, y: y - height / 2 }, box),
    };
  }
  const rows = joinRows(lines);
  return rows ? { ...box, ...rows } : readBox(map, box);
}

const isName = ({ text, score }: ReadText) =>
  score > 0.6 && (text.match(/\p{L}/gu)?.length ?? 0) > 2;

function tilesOf(map: ImageBitmap) {
  return MAP_SIZES.flatMap((size) => {
    const scale = size / Math.max(map.width, map.height);
    const width = map.width * scale;
    const height = map.height * scale;
    const tiles = [];
    for (let y = 0; y < Math.max(1, height - OVERLAP); y += TILE - OVERLAP)
      for (let x = 0; x < Math.max(1, width - OVERLAP); x += TILE - OVERLAP)
        tiles.push({ x, y, width, height, scale });
    return tiles;
  });
}

async function readMap(map: ImageBitmap): Promise<ReadText[]> {
  const all: ReadText[] = [];
  const tiles = tilesOf(map);
  for (const [i, { x, y, width, height, scale }] of tiles.entries()) {
    const tile = canvas(TILE, TILE);
    tile.fillStyle = "#999";
    tile.fillRect(0, 0, TILE, TILE);
    tile.imageSmoothingQuality = "high";
    tile.drawImage(map, -x, -y, width, height);

    for (const box of await findText(tile)) {
      const cos = Math.abs(Math.cos(box.angle));
      const sin = Math.abs(Math.sin(box.angle));
      const reachX = (box.width * cos + box.height * sin) / 2;
      const reachY = (box.width * sin + box.height * cos) / 2;
      // Text cut off by the tile is whole on the next one
      const isCut =
        (x > 0 && box.x - reachX < 8) ||
        (y > 0 && box.y - reachY < 8) ||
        (x + TILE < width && box.x + reachX > TILE - 8) ||
        (y + TILE < height && box.y + reachY > TILE - 8);
      if (isCut) continue;
      const name = await readBox(map, {
        x: (box.x + x) / scale,
        y: (box.y + y) / scale,
        width: box.width / scale,
        height: box.height / scale,
        angle: box.angle,
      });
      if (isName(name)) all.push(name);
    }
    reportProgress({ names: keepBest(all), part: (i + 1) / tiles.length });
  }
  return joinLines(keepBest(all));
}

async function loadFinder(wantsGpu: boolean) {
  await finder?.release();
  const created = await createSession(onnx, finderFile, wantsGpu);
  finder = created.session;
  usesGpu = created.usesGpu;
}

const actions = {
  async start(models: string) {
    onnx = await loadOnnx(models);
    const [[find, read], list] = await Promise.all([
      downloadAll(models, FILES, (loading) => reportProgress({ loading })),
      fetch(`${models}names-letters.txt`).then((r) => r.text()),
    ]);
    letters = ["", ...list.split("\n"), " "];
    finderFile = find;
    reader = (await createSession(onnx, read, false)).session;
    await loadFinder(true);
  },
  async read(map: ImageBitmap): Promise<ReadText[]> {
    try {
      const names = await readMap(map);
      if (names.length || !usesGpu) return names;
    } catch (error) {
      if (!usesGpu) throw error;
      console.warn("Reading on the graphics card failed", error);
    }
    // Some graphics cards give wrong answers, so check on the processor
    await loadFinder(false);
    return readMap(map);
  },
  /** Reads one box. Null when there is no text in it. */
  async readInside(map: ImageBitmap, box: TextBox): Promise<ReadText | null> {
    const name = await readInside(map, box);
    return name.score > 0.5 && /\p{L}/u.test(name.text) ? name : null;
  },
};
export type NameActions = typeof actions;

serve(actions);
