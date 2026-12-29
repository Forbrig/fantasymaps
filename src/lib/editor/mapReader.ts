import type { MapName, Outline, Point, ShapeKind } from "@/types/editorMap";
import type { PatternActions } from "@/workers/findPatterns.worker";
import type { NameActions, ReadProgress } from "@/workers/readNames.worker";
import { type Actions, WorkerClient } from "@/workers/rpc";
import type { ClickResult, TraceActions } from "@/workers/traceClick.worker";
import { asset } from "@/lib/utils/asset";
import { eraseNames } from "./eraseNames";
import type { FoundArea, Mask } from "./findPatterns";
import {
  isInside,
  labelPoint,
  nameAreas,
  outlineArea,
  outlineBox,
} from "./geometry";
import { looksCutOff, kindInName, likelyName, namesOn, niceCase } from "./names";
import { isOpenSea, isSameTone } from "./openSea";
import { maskOf, pictureOf, shareIn } from "./raster";
import type { ReadText } from "./textBoxes";
import { traceGrid } from "./traceGrid";

/** A shape that the computer found, for the author to approve */
export interface Suggestion {
  kind: ShapeKind;
  name: string;
  outline: Outline;
}

/** Tells the author what is happening. `part` goes from 0 to 1, if it is known. */
export type OnStatus = (text: string, part?: number) => void;

interface Candidate {
  kind: ShapeKind;
  outline: Outline;
  isSea?: boolean;
  isRefined?: boolean;
}

interface WhatIsThere {
  shapes: { name: string; outline: Outline }[];
  skipped: Outline[];
  names: MapName[];
}

export const BATCH = 5;
/** Right names score above this, and most wrong ones below it */
const SURE = 0.97;
/** Widths at which the patterns are searched: first the whole map, then sharper */
const FIRST_WIDTH = 1400;
const SHARP_WIDTH = 2100;
/** The tracing model works on squares of this size, and answers on a smaller grid */
const MODEL_SIZE = 1024;
const MODEL_GRID = 256;

/**
 * Reads one map picture: its names, and the shapes on it.
 *
 * Shapes come from their ink pattern first. The AI model answers clicks, finds
 * the open sea and draws lakes again from close by. The models are
 * only downloaded when they are needed.
 */
export class MapReader {
  private patterns?: WorkerClient<PatternActions>;
  private tracer?: Promise<WorkerClient<TraceActions>>;
  private namer?: Promise<WorkerClient<NameActions>>;
  private image?: Promise<ImageBitmap>;
  private candidates: Candidate[] | null = null;
  private hasLookedCloser = false;
  /** Where the names were when the map was looked over */
  private wipedNames = "";
  private sea: Outline = [];

  constructor(
    private readonly picture: Blob,
    readonly width: number,
    readonly height: number,
  ) {}

  /** Stops all background work. */
  stop() {
    this.patterns?.stop();
    void this.tracer?.then((worker) => worker.stop(), () => {});
    void this.namer?.then((worker) => worker.stop(), () => {});
  }

  // ─── Names ───

  /** Reads every name. `onNames` gets the ones found so far. */
  async readNames(
    onStatus: OnStatus,
    onNames: (names: MapName[]) => void,
  ): Promise<MapName[]> {
    onStatus("Getting ready to read. The first time takes a little longer.");
    const worker = await this.startNamer(onStatus);
    worker.onProgress = (progress) => {
      const { names, part } = progress as { names: ReadText[]; part: number };
      onStatus(`Reading the map: ${names.length} names so far`, part);
      onNames(names.map(toMapName));
    };
    const image = await this.copyImage();
    return (await worker.call("read", [image], [image])).map(toMapName);
  }

  /** Reads one spot again, up close, and returns the name nearest to it. */
  async readNameAt(
    [x, y]: Point,
    onStatus: OnStatus,
  ): Promise<MapName | null> {
    onStatus("Reading this spot");
    const worker = await this.startNamer(onStatus);
    worker.onProgress = undefined;
    const image = await this.copyImage();
    const size = Math.round(Math.max(this.width, this.height) / 6);
    const found = await worker.call("readSpot", [image, x, y, size], [image]);
    const distance = (name: ReadText) => Math.hypot(name.x - x, name.y - y);
    const nearest = found.sort((a, b) => distance(a) - distance(b))[0];
    return nearest && distance(nearest) < size / 3 ? toMapName(nearest) : null;
  }

  private startNamer(onStatus: OnStatus) {
    this.namer ??= start<NameActions>(
      new Worker(new URL("../../workers/readNames.worker.ts", import.meta.url)),
      (progress) =>
        onStatus(
          "Getting ready to read. The first time takes a little longer.",
          (progress as Extract<ReadProgress, { loading: number }>).loading,
        ),
    ).catch((error) => {
      this.namer = undefined;
      throw error;
    });
    return this.namer;
  }

  // ─── Shapes ───

  /** The area around a clicked point. Several guesses, the smallest one first. */
  async traceAt(
    [x, y]: Point,
    names: MapName[],
    onStatus: OnStatus,
  ): Promise<Outline[]> {
    const tracer = await this.startTracer(onStatus);
    const scale = MODEL_SIZE / Math.max(this.width, this.height);
    const result = await tracer.call("click", ["map", x * scale, y * scale]);
    const guesses = [1, 2, 3]
      .map((i) => this.outlineOf(result, i))
      .filter((outline) => outline.length)
      .sort((a, b) => outlineArea(a) - outlineArea(b))
      .filter(
        (outline, i, all) =>
          !i || outlineArea(outline) > outlineArea(all[i - 1]) * 1.15,
      );
    // Leave out guesses that are only the text written on the place
    const text = this.textMask(names, this.grid(FIRST_WIDTH));
    const places = guesses.filter(
      (outline) => !text || shareIn(this.mask([outline]), text) < 0.3,
    );
    return places.length ? places : guesses;
  }

  /** The kind and name to fill in for an area the author clicked. */
  describe(outline: Outline, { names, shapes }: WhatIsThere): Suggestion {
    const kind =
      namesOn(names, outline, "region").map(kindInName).find(Boolean) ??
      // Hardly any forest covers this much of a map
      (outlineArea(outline) > this.width * this.height * 0.1
        ? "region"
        : "forest");
    return { kind, outline, name: likelyName(names, outline, kind, shapes) };
  }

  /**
   * Finds up to five shapes that aren't on the map yet, the biggest ones first.
   * When nothing is left it looks closer once. An empty list means there is
   * nothing new.
   */
  async suggest(
    there: WhatIsThere,
    onStatus: OnStatus,
  ): Promise<Suggestion[]> {
    // The letters are wiped first, so look again when the author moved a name
    const places = JSON.stringify(
      there.names.map(({ x, y, width, height, angle }) => [x, y, width, height, angle]),
    );
    if (!this.candidates || this.wipedNames !== places) {
      onStatus("Looking over the whole map");
      await this.lookOver(there.names, onStatus);
      this.wipedNames = places;
    }
    const done = this.mask([
      ...there.shapes.map((shape) => shape.outline),
      ...there.skipped,
    ]);
    const text = this.textMask(there.names, this.grid(FIRST_WIDTH));
    const isWanted = (candidate: Candidate) => {
      const mask = this.mask([candidate.outline]);
      // Mostly letters that were left over. Real places often have a name on them too.
      const isText = text && shareIn(mask, text) >= 0.8;
      return shareIn(mask, done) < 0.4 && !isText;
    };
    let picks = firstOf(this.candidates!, BATCH, isWanted);
    if (!picks.length && !this.hasLookedCloser) {
      onStatus("Looking closer at the empty parts");
      picks = firstOf(await this.lookCloser(there), BATCH, isWanted);
    }

    const suggestions: Suggestion[] = [];
    for (const pick of picks) {
      if (this.isRough(pick)) {
        onStatus("Zooming in on one of them");
        pick.outline = (await this.traceCloseUp(pick.outline, onStatus)) ?? pick.outline;
        pick.isRefined = true;
      }
      const { kind, outline } = pick;
      const taken = [...there.shapes, ...suggestions];
      suggestions.push({
        kind,
        outline,
        name: likelyName(there.names, outline, kind, taken),
      });
    }
    return suggestions;
  }

  /** Lakes need a second look */
  private isRough = ({ kind, isSea, isRefined }: Candidate) =>
    kind === "water" && !isSea && !isRefined;

  /** First look at the whole map */
  private async lookOver(names: MapName[], onStatus: OnStatus) {
    const grid = this.grid(FIRST_WIDTH);
    const patterns = this.startPatterns();
    const pixels = await this.pictureWithoutNames(names, grid);
    const tones = pixels.filter((_, i) => i % 4 === 1);
    const { quietPoints, lines } = await patterns.call(
      "look",
      [pixels, grid.width, grid.height],
      [pixels.buffer],
    );
    const sea = await this.findSea(quietPoints, lines, tones, onStatus);
    onStatus("Looking over the whole map");
    const nothing = new Uint8Array(grid.width * grid.height);
    const found = await patterns.call("find", [nothing, sea]);
    this.hasLookedCloser = false;
    this.candidates = this.toCandidates(found, FIRST_WIDTH);
    this.sea = this.candidates.filter((c) => c.isSea).flatMap((c) => c.outline);
  }

  /** A sharper look, only where the map is still empty */
  private async lookCloser(there: WhatIsThere) {
    const grid = this.grid(SHARP_WIDTH);
    const patterns = this.startPatterns();
    const pixels = await this.pictureWithoutNames(there.names, grid);
    await patterns.call("look", [pixels, grid.width, grid.height], [
      pixels.buffer,
    ]);
    this.hasLookedCloser = true;
    const done = maskOf(
      [
        ...there.shapes.map((shape) => shape.outline),
        ...there.skipped,
      ],
      this,
      grid,
    );
    const sea = this.sea.length ? maskOf([this.sea], this, grid) : null;
    const found = await patterns.call("findRest", [done, sea]);
    const candidates = this.toCandidates(found, SHARP_WIDTH);
    this.candidates!.push(...candidates);
    return candidates;
  }

  /** The open sea has no pattern. It is a big quiet area that ends at the picture's edge and at coast lines. */
  private async findSea(
    quietPoints: Point[],
    lines: Mask,
    tones: Uint8ClampedArray,
    onStatus: OnStatus,
  ): Promise<Mask | null> {
    if (!quietPoints.length) return null;
    let tracer;
    try {
      tracer = await this.startTracer(onStatus);
    } catch (error) {
      console.warn("Looking for shapes without the AI model", error);
      return null;
    }
    const { width, height } = this.grid(FIRST_WIDTH);
    const cell = this.width / width;
    const scale = MODEL_SIZE / Math.max(width, height);
    let sea: Mask | null = null;
    for (const [x, y] of quietPoints) {
      if (sea?.[Math.round(y) * width + Math.round(x)]) continue;
      const result = await tracer.call("click", ["map", x * scale, y * scale]);
      for (const i of [1, 2, 3]) {
        if (result.scores[i] <= 0.95) continue;
        // Land behind a coast can come along as a separate area, so leave that out
        const water = this.outlineOf(result, i).filter((area) =>
          isInside([x * cell, y * cell], [area]),
        );
        if (!water.length) continue;
        const mask = this.mask([water]);
        if (!isOpenSea(mask, lines, width)) continue;
        if (!sea) sea = mask;
        // Land can look like a sea too. Only trust another one if the map shows
        // which is which: the same tone as the first, and different from the rest.
        else if (isSameTone(mask, sea, tones))
          sea = sea.map((v, at) => v | mask[at]);
        else continue;
        break;
      }
    }
    return sea;
  }

  /** Looks at one part of the map enlarged, and draws the same area again. */
  private async traceCloseUp(
    outline: Outline,
    onStatus: OnStatus,
  ): Promise<Outline | null> {
    const tracer = await this.startTracer(onStatus);
    const box = outlineBox(outline);
    const side = Math.max(box.width, box.height) * 1.7;
    const [middleX, middleY] = [box.x + box.width / 2, box.y + box.height / 2];
    const origin: Point = [middleX - side / 2, middleY - side / 2];
    const pixels = pictureOf(
      await this.loadImage(),
      { width: MODEL_SIZE, height: MODEL_SIZE },
      { x: origin[0], y: origin[1], width: side, height: side },
    );
    await tracer.call("look", ["closeUp", pixels], [pixels.buffer]);

    const old = this.mask([outline]);
    const points: Point[] = [
      labelPoint(outline),
      [middleX, middleY],
      [box.x + box.width * 0.3, box.y + box.height * 0.3],
    ];
    let best: Outline | null = null;
    let bestScore = 0.85;
    for (const [x, y] of points) {
      const scale = MODEL_SIZE / side;
      const result = await tracer.call("click", [
        "closeUp",
        (x - origin[0]) * scale,
        (y - origin[1]) * scale,
      ]);
      result.scores.forEach((score, i) => {
        if (score <= bestScore) return;
        const guess = traceGrid({
          values: guessValues(result, i),
          width: MODEL_GRID,
          height: MODEL_GRID,
          cell: side / MODEL_GRID,
          origin,
        });
        if (!guess.length) return;
        // It has to be the same place: it covers the old area, and isn't much bigger
        const mask = this.mask([guess]);
        if (shareIn(old, mask) > 0.8 && shareIn(mask, old) > 1 / 3)
          [best, bestScore] = [guess, score];
      });
    }
    return best;
  }

  private startPatterns() {
    this.patterns ??= new WorkerClient<PatternActions>(
      new Worker(
        new URL("../../workers/findPatterns.worker.ts", import.meta.url),
      ),
    );
    return this.patterns;
  }

  private startTracer(onStatus: OnStatus) {
    const text = "Getting ready to trace. The first time takes a little longer.";
    this.tracer ??= start<TraceActions>(
      new Worker(new URL("../../workers/traceClick.worker.ts", import.meta.url)),
      (part) => onStatus(text, part as number),
    )
      .then(async (tracer) => {
        onStatus("Looking at the map");
        const image = await this.loadImage();
        const side = Math.max(this.width, this.height);
        const pixels = pictureOf(
          image,
          { width: MODEL_SIZE, height: MODEL_SIZE },
          { x: 0, y: 0, width: side, height: side },
        );
        await tracer.call("look", ["map", pixels], [pixels.buffer]);
        return tracer;
      })
      .catch((error) => {
        this.tracer = undefined;
        throw error;
      });
    return this.tracer;
  }

  // ─── Helpers ───

  private loadImage = () => (this.image ??= createImageBitmap(this.picture));
  /** A worker keeps the picture it gets, so give it its own */
  private copyImage = async () => createImageBitmap(await this.loadImage());

  private async pictureWithoutNames(
    names: MapName[],
    grid: { width: number; height: number },
  ) {
    const scale = grid.width / this.width;
    const onGrid = names.map((name) => ({
      x: name.x * scale,
      y: name.y * scale,
      width: name.width * scale,
      height: name.height * scale,
      angle: name.angle,
    }));
    const pixels = pictureOf(await this.loadImage(), grid);
    return eraseNames(pixels, grid.width, grid.height, onGrid);
  }

  private grid = (width: number) => ({
    width,
    height: Math.round((this.height * width) / this.width),
  });

  private mask = (outlines: Outline[]) =>
    maskOf(outlines, this, this.grid(FIRST_WIDTH));

  private textMask = (names: MapName[], grid: { width: number; height: number }) =>
    names.length ? maskOf(nameAreas(names), this, grid) : null;

  private toCandidates(
    found: FoundArea[],
    gridWidth: number,
  ): Candidate[] {
    const cell = this.width / gridWidth;
    return found
      .map(({ kind, isSea, values, width, height, x, y }) => ({
        kind,
        isSea,
        outline: traceGrid({
          values,
          width,
          height,
          cell,
          origin: [x * cell, y * cell],
          smallest: 60,
        }),
      }))
      .filter(({ outline }) => outline.length);
  }

  /** One guess of the tracing model, as an outline on the map */
  private outlineOf(result: ClickResult, guess: number): Outline {
    const cell = Math.max(this.width, this.height) / MODEL_GRID;
    const width = Math.min(MODEL_GRID, Math.ceil(this.width / cell));
    const height = Math.min(MODEL_GRID, Math.ceil(this.height / cell));
    const all = guessValues(result, guess);
    const values = new Float32Array(width * height);
    for (let y = 0; y < height; y++)
      values.set(all.subarray(y * MODEL_GRID, y * MODEL_GRID + width), y * width);
    return traceGrid({ values, width, height, cell });
  }
}

/** Starts a worker that needs AI models, and waits until they are there. */
async function start<T extends Actions & Pick<TraceActions, "start">>(
  worker: Worker,
  onProgress: (progress: unknown) => void,
): Promise<WorkerClient<T>> {
  const client = new WorkerClient<T>(worker);
  client.onProgress = onProgress;
  const models = new URL(asset("/models/"), window.location.href).href;
  try {
    await client.call("start", [models] as Parameters<T["start"]>);
  } catch (error) {
    client.stop();
    throw error;
  }
  return client;
}

/** The first few items that pass a test */
function firstOf<T>(items: T[], count: number, isWanted: (item: T) => boolean) {
  const found: T[] = [];
  for (const item of items) {
    if (found.length === count) break;
    if (isWanted(item)) found.push(item);
  }
  return found;
}

const guessValues = ({ masks }: ClickResult, i: number) =>
  masks.subarray(i * MODEL_GRID ** 2, (i + 1) * MODEL_GRID ** 2);

const toMapName = ({ text, score, ...box }: ReadText): MapName => ({
  ...box,
  id: crypto.randomUUID(),
  text: niceCase(text),
  isDoubtful: score < SURE || looksCutOff(text),
});
