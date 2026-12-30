import type { MapName, Outline, Point, ShapeKind } from "@/types/editorMap";
import type { PatternActions } from "@/workers/findPatterns.worker";
import type { LookActions } from "@/workers/lookShapes.worker";
import type { NameActions, ReadProgress } from "@/workers/readNames.worker";
import { type Actions, WorkerClient } from "@/workers/rpc";
import type { ClickResult, TraceActions, View } from "@/workers/traceClick.worker";
import { asset } from "@/lib/utils/asset";
import { eraseNames } from "./eraseNames";
import { evenLight, type Light, lightOf } from "./evenLight";
import type { Seen } from "./findSeen";
import type { FoundArea, Mask } from "./maskTools";
import {
  type Box,
  isInside,
  labelPoint,
  middleOf,
  nameAreas,
  outlineArea,
  outlineBox,
} from "./geometry";
import {
  kindInName,
  likelyName,
  looksCutOff,
  namesOn,
  niceCase,
  withoutCircle,
} from "./names";
import { isOpenSea, isSameTone } from "./openSea";
import { sizeFor } from "./patches";
import { maskOf, pictureOf, shareIn } from "./raster";
import type { ReadText, TextBox } from "./textBoxes";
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
  /** A forest can grow on mountains */
  canOverlap?: boolean;
}

interface WhatIsThere {
  shapes: { kind: ShapeKind; name: string; outline: Outline }[];
  skipped: Outline[];
  names: MapName[];
}

export const BATCH = 5;
/** Right names score above this, and most wrong ones below it */
const SURE = 0.97;
/** Widths at which the patterns are searched: first the whole map, then sharper */
const FIRST_WIDTH = 1400;
const SHARP_WIDTH = 2100;
/** How long the longest side is when the AI looks for mountains and forests */
const LOOK_SIZES = [1280, 2048];
/** The tracing model works on squares of this size, and answers on a smaller grid */
const MODEL_SIZE = 1024;
const MODEL_GRID = 256;

/** What the author shows of a place: a point in it, or a box around it */
export type Place = Point | Box;
const isBox = (place: Place): place is Box => !Array.isArray(place);

/** What the model sees in a place */
export interface Traced {
  /** From small to big */
  sizes: Outline[];
  /** The size it is most sure of */
  best: Outline;
}

/** How much of the map each closer look shows. Even closer hardly ever helped. */
const CLOSER = [1 / 4, 1 / 2];
/** With a box the size is known: the box, and some room around it */
const ROOM = 1.7;

/**
 * Reads one map picture: its names, and the shapes on it.
 *
 * One AI model sees where mountains and forests are, and water comes from its
 * color or its lines. Another model answers clicks, finds the open sea and draws
 * lakes again from close by. The models are only downloaded when they are needed.
 */
export class MapReader {
  private patterns?: WorkerClient<PatternActions>;
  private tracer?: Promise<WorkerClient<TraceActions>>;
  private namer?: Promise<WorkerClient<NameActions>>;
  /** Where the AI sees mountains and forests. Null when it couldn't look. */
  private seen?: Promise<Seen | null>;
  /** Who wants to know how far the AI is. After a cancel and a new try, that is the new one. */
  private tellSeeing: OnStatus = () => {};
  private looker?: WorkerClient<LookActions>;
  private isStopped = false;
  private image?: Promise<ImageBitmap>;
  private light?: { of: Light | null };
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
    this.isStopped = true;
    this.patterns?.stop();
    this.looker?.stop();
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
    const names = (await worker.call("read", [image], [image])).map(toMapName);
    // Reading takes long, so never lose the names over their style
    return this.addStyles(names).catch(() => names);
  }

  /** Reads only what is inside a box. Null when there is no text in it. */
  async readNameIn(box: TextBox, onStatus: OnStatus): Promise<MapName | null> {
    onStatus("Reading this box");
    const worker = await this.startNamer(onStatus);
    worker.onProgress = undefined;
    const image = await this.copyImage();
    const { x, y, width, height, angle } = box;
    const found = await worker.call(
      "readInside",
      [image, { x, y, width, height, angle }],
      [image],
    );
    if (!found) return null;
    const name = toMapName(found);
    return this.addStyles([name]).then(([styled]) => styled, () => name);
  }

  /** How each name is written, which tells what it is. The circle of a city is no part of it. */
  async addStyles(names: MapName[]): Promise<MapName[]> {
    if (!names.length) return names;
    const { width, height } = this;
    const pixels = pictureOf(await this.loadImage(), { width, height });
    const boxes = names.map(({ x, y, width, height, angle }) => ({
      x, y, width, height, angle,
    }));
    const looks = await this.startPatterns().call(
      "lookAtNames",
      [pixels, width, height, boxes],
      [pixels.buffer],
    );
    return names.map((name, i) => {
      const { style, circle } = looks[i];
      const text = name.isFixed ? name.text : withoutCircle(name.text, circle);
      return { ...name, text, style };
    });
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

  /** The place that the author pressed or drew a box around. Null when nothing is found there. */
  async traceAt(
    place: Place,
    names: MapName[],
    onStatus: OnStatus,
  ): Promise<Traced | null> {
    const tracer = await this.startTracer(onStatus);
    const scale = MODEL_SIZE / Math.max(this.width, this.height);
    const result = await this.ask(tracer, "map", place, [0, 0], scale);
    return this.toTraced(place, (i) => this.outlineOf(result, i), result, names);
  }

  /**
   * Traces a place again, enlarged. `looks` is how many times that was
   * done before. Null when there is nothing different from what was `seen`.
   */
  async traceCloser(
    place: Place,
    looks: number,
    seen: Outline[],
    names: MapName[],
    onStatus: OnStatus,
  ): Promise<(Traced & { looks: number }) | null> {
    const tracer = await this.startTracer(onStatus);
    onStatus("Looking closer at this place");
    const old = seen.map((outline) => this.mask([outline]));
    const sides = isBox(place)
      ? [Math.max(place.width, place.height) * ROOM]
      : CLOSER.map((part) => Math.max(this.width, this.height) * part);
    for (const [i, side] of sides.entries()) {
      if (i < looks) continue;
      const middle = isBox(place) ? middleOf(place) : place;
      const look = await this.lookCloseUp(tracer, middle, side);
      const { result, outline } = await look(place);
      const traced = this.toTraced(place, outline, result, names);
      if (!traced) continue;
      const mask = this.mask([traced.best]);
      const isSame = old.some(
        (other) => shareIn(mask, other) > 0.95 && shareIn(other, mask) > 0.95,
      );
      if (!isSame) return { ...traced, looks: i + 1 };
    }
    return null;
  }

  /** The guesses that make sense, and the one that the model is most sure of */
  private toTraced(
    place: Place,
    outlineOf: (guess: number) => Outline,
    { scores }: ClickResult,
    names: MapName[],
  ): Traced | null {
    const text = this.textMask(names, this.grid(FIRST_WIDTH));
    // The model makes its first guess only for a box
    const all = (isBox(place) ? [0, 1, 2, 3] : [1, 2, 3])
      .map((i) => ({ outline: outlineOf(i), score: scores[i] }))
      .filter(({ outline }) => outline.length);
    // Leave out guesses that are only the text written on the place
    const places = all.filter(
      ({ outline }) => !text || shareIn(this.mask([outline]), text) < 0.3,
    );
    const guesses = places.length ? places : all;
    if (!guesses.length) return null;
    const { outline: best } = guesses.reduce((a, b) => (b.score > a.score ? b : a));
    const sizes = guesses
      .map(({ outline }) => outline)
      .sort((a, b) => outlineArea(a) - outlineArea(b))
      // Hardly bigger than the one before isn't another choice
      .filter(
        (outline, i, sorted) =>
          outline === best ||
          !i ||
          outlineArea(outline) > outlineArea(sorted[i - 1]) * 1.15,
      );
    return { sizes, best };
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
    const isDone = (candidate: Candidate, mask: Mask) => {
      if (shareIn(mask, done) < 0.4) return false;
      if (!candidate.canOverlap) return true;
      // Something else can be in the same place, so only the same shape is done
      const { kind, outline } = candidate;
      const same = there.shapes.filter((shape) => shape.kind === kind);
      if (shareIn(mask, this.mask(same.map((shape) => shape.outline))) >= 0.4)
        return true;
      const size = outlineArea(outline);
      return [...there.shapes.map((shape) => shape.outline), ...there.skipped]
        .filter((other) => Math.abs(outlineArea(other) - size) < size / 2)
        .some((other) => shareIn(mask, this.mask([other])) > 0.8);
    };
    const text = this.textMask(there.names, this.grid(FIRST_WIDTH));
    const isWanted = (candidate: Candidate) => {
      const mask = this.mask([candidate.outline]);
      // Mostly letters that were left over. Real places often have a name on them too.
      const isText = text && shareIn(mask, text) >= 0.8;
      return !isText && !isDone(candidate, mask);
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
    this.tellSeeing = onStatus;
    const seen = await (this.seen ??= this.seeShapes());
    // Next time it may work
    if (!seen) this.seen = undefined;
    onStatus("Looking over the whole map");
    const grid = this.grid(FIRST_WIDTH);
    const patterns = this.startPatterns();
    const pixels = await this.pictureWithoutNames(names, grid);
    const tones = pixels.filter((_, i) => i % 4 === 1);
    const { quietPoints, lines } = await patterns.call(
      "look",
      [pixels, grid.width, grid.height, this.textMask(names, grid)],
      [pixels.buffer],
    );
    const sea = await this.findSea(quietPoints, lines, tones, onStatus);
    onStatus("Looking over the whole map");
    const nothing = new Uint8Array(grid.width * grid.height);
    const found = await patterns.call("find", [nothing, sea, seen]);
    // The AI looks at a sharp picture right away
    this.hasLookedCloser = !!seen;
    this.candidates = this.toCandidates(found, FIRST_WIDTH);
    this.sea = this.candidates.filter((c) => c.isSea).flatMap((c) => c.outline);
  }

  /**
   * Lets the AI look for mountains and forests, on the picture as it is. That
   * happens once for a map. Without the AI, the colors and the ink have to do.
   */
  private async seeShapes(): Promise<Seen | null> {
    const text = "Getting ready to find shapes. The first time takes a little longer.";
    this.tellSeeing(text);
    try {
      this.looker = await start<LookActions>(
        new Worker(new URL("../../workers/lookShapes.worker.ts", import.meta.url)),
        (part) => this.tellSeeing(text, part as number),
      );
      if (this.isStopped) return null;
      this.looker.onProgress = (part) =>
        this.tellSeeing("Looking for mountains and forests", part as number);
      const image = await this.loadImage();
      const pictures = LOOK_SIZES.map((longest) => {
        const size = sizeFor(this, longest);
        return { ...size, pixels: pictureOf(image, size) };
      });
      return await this.looker.call(
        "see",
        [pictures, this.grid(FIRST_WIDTH)],
        pictures.map(({ pixels }) => pixels.buffer),
      );
    } catch (error) {
      console.warn("Looking for shapes without the AI model", error);
      return null;
    } finally {
      // It is big, and has nothing left to do
      this.looker?.stop();
      this.looker = undefined;
    }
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
    const side = Math.max(box.width, box.height) * ROOM;
    const middle = middleOf(box);
    const look = await this.lookCloseUp(tracer, middle, side);

    const old = this.mask([outline]);
    const points: Point[] = [
      labelPoint(outline),
      middle,
      [box.x + box.width * 0.3, box.y + box.height * 0.3],
    ];
    let best: Outline | null = null;
    let bestScore = 0.85;
    for (const point of points) {
      const { result, outline: outlineOf } = await look(point);
      result.scores.forEach((score, i) => {
        if (score <= bestScore) return;
        const guess = outlineOf(i);
        if (!guess.length) return;
        // It has to be the same place: it covers the old area, and isn't much bigger
        const mask = this.mask([guess]);
        if (shareIn(old, mask) > 0.8 && shareIn(mask, old) > 1 / 3)
          [best, bestScore] = [guess, score];
      });
    }
    return best;
  }

  /** Asks the model about a place. `origin` and `scale` say what it is looking at. */
  private ask(
    tracer: WorkerClient<TraceActions>,
    view: View,
    place: Place,
    [left, top]: Point,
    scale: number,
  ) {
    const at = ([x, y]: Point): Point => [(x - left) * scale, (y - top) * scale];
    if (!isBox(place)) return tracer.call("click", [view, ...at(place)]);
    const { x, y, width, height } = place;
    return tracer.call("box", [view, ...at([x, y]), ...at([x + width, y + height])]);
  }

  /** Shows the model an enlarged square of the map. The result traces places on it. */
  private async lookCloseUp(
    tracer: WorkerClient<TraceActions>,
    [middleX, middleY]: Point,
    side: number,
  ) {
    const origin: Point = [middleX - side / 2, middleY - side / 2];
    const pixels = await this.evenPicture(
      { width: MODEL_SIZE, height: MODEL_SIZE },
      { x: origin[0], y: origin[1], width: side, height: side },
    );
    await tracer.call("look", ["closeUp", pixels], [pixels.buffer]);
    return async (place: Place) => {
      const scale = MODEL_SIZE / side;
      const result = await this.ask(tracer, "closeUp", place, origin, scale);
      const outline = (guess: number) =>
        traceGrid({
          values: guessValues(result, guess),
          width: MODEL_GRID,
          height: MODEL_GRID,
          cell: side / MODEL_GRID,
          origin,
        });
      return { result, outline };
    };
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
        const side = Math.max(this.width, this.height);
        const pixels = await this.evenPicture(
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

  /** The picture, or a part of it, for finding shapes. Names are read from the real one. */
  private async evenPicture(
    to: Parameters<typeof pictureOf>[1],
    part?: Parameters<typeof pictureOf>[2],
  ) {
    const image = await this.loadImage();
    // Measured on the whole map, so every part of it changes in the same way
    this.light ??= { of: lightOf(pictureOf(image, this.grid(FIRST_WIDTH))) };
    return evenLight(pictureOf(image, to, part), this.light.of);
  }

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
    const pixels = await this.evenPicture(grid);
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
      .map(({ kind, isSea, isExact, canOverlap, values, width, height, x, y }) => ({
        kind,
        isSea,
        isRefined: isExact,
        canOverlap,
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
