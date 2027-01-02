import { type PackedSymbols, packSymbols, unpackSymbols, withSymbols } from "./symbols";
import {
  EDITOR_STEPS,
  type EditorMap,
  type MapLine,
  type MapName,
  type MapShape,
  type Outline,
  NAME_GROUPS,
  SHAPE_KINDS,
} from "@/types/editorMap";

/**
 * A map as one JSON file, to keep a copy or move it to another device. It is an
 * EditorMap with the picture written as text.
 */
const FORMAT = "fantasy-maps";
/** 2 added the mountains and trees, and the lines */
const VERSION = 2;

type Unknown = Record<string, unknown>;

export async function writeMapFile(map: EditorMap): Promise<Blob> {
  const file = {
    format: FORMAT,
    version: VERSION,
    ...map,
    // The new map gets its own id and date
    id: undefined,
    updatedAt: undefined,
    picture: await toText(map.picture),
    // A map from before symbols were saved gets them when the file is read
    symbols: undefined,
    ...(map.symbols && packSymbols(map.symbols, map.shapes)),
    lines: map.lines ?? [],
  };
  return new Blob([JSON.stringify(file)], { type: "application/json" });
}

/** The map in a file, as a new one. Throws a message for the author if it can't be used. */
export async function readMapFile(file: Blob): Promise<EditorMap> {
  const data = parse(await file.text());
  if (data?.format !== FORMAT) throw notAMap();
  if (typeof data.version === "number" && data.version > VERSION)
    throw new Error(
      "This map was made with a newer version of the site. Reload the page and try again.",
    );
  if (!isMap(data)) throw notAMap();

  const picture = toPicture(data.picture);
  await createImageBitmap(picture).then(
    (image) => image.close(),
    () => {
      throw notAMap();
    },
  );
  const { title, book, width, height, step, names, shapes, skipped } = data;
  const symbols = data.symbols && unpackSymbols({ symbols: data.symbols, named: data.named ?? [] }, shapes);
  return withSymbols({
    title, book, width, height, step, names, shapes, skipped,
    ...(symbols && { symbols }),
    lines: data.lines ?? [],
    isFinished: data.isFinished,
    picture,
    id: crypto.randomUUID(),
    updatedAt: Date.now(),
  });
}

/** "Terra dos Anões" becomes "terra-dos-anoes.map.json". */
export const mapFileName = (title: string) => {
  const name = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `${name || "map"}.map.json`;
};

const notAMap = () =>
  new Error("This file isn't a Fantasy Maps map, or it is broken.");

function parse(text: string): Unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ─── The picture ───

const PICTURE = /^data:(image\/[\w.+-]+);base64,/;

const toText = (picture: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    // Browsers look at the bytes of a picture, so any picture type will do
    const type = picture.type || "image/png";
    reader.readAsDataURL(new Blob([picture], { type }));
  });

function toPicture(text: string): Blob {
  const [start, type] = PICTURE.exec(text)!;
  try {
    const letters = atob(text.slice(start.length));
    return new Blob([Uint8Array.from(letters, (c) => c.charCodeAt(0))], { type });
  } catch {
    throw notAMap();
  }
}

// ─── Is everything there? ───

const isObject = (v: unknown): v is Unknown => typeof v === "object" && !!v;
const isText = (v: unknown) => typeof v === "string";
const isNumber = (v: unknown) => Number.isFinite(v);
const isSize = (v: unknown) => isNumber(v) && (v as number) > 0;
const isListOf = (
  v: unknown,
  isRight: (item: unknown) => boolean,
  atLeast = 0,
): v is unknown[] =>
  Array.isArray(v) && v.length >= atLeast && v.every(isRight);

const isPoint = (v: unknown) => isListOf(v, isNumber, 2);
const isRing = (v: unknown) => isListOf(v, isPoint, 3);
const isArea = (v: unknown) => isListOf(v, isRing, 1);
const isOutline = (v: unknown): v is Outline => isListOf(v, isArea);

const isStyle = (v: unknown) =>
  isObject(v) &&
  ["dark", "blue", "green", "light"].includes(v.color as string) &&
  isSize(v.size) &&
  typeof v.isSlanted === "boolean";

const isName = (v: unknown): v is MapName =>
  isObject(v) &&
  isText(v.id) &&
  isText(v.text) &&
  [v.x, v.y, v.width, v.height, v.angle].every(isNumber) &&
  (v.group === undefined || Object.hasOwn(NAME_GROUPS, v.group as string)) &&
  (v.style == null || isStyle(v.style));

const isShape = (v: unknown): v is MapShape =>
  isObject(v) &&
  isText(v.id) &&
  isText(v.name) &&
  Object.hasOwn(SHAPE_KINDS, v.kind as string) &&
  isOutline(v.outline) &&
  v.outline.length > 0;

const isWhole = (v: unknown) => Number.isInteger(v);

/** `areas` is how many shapes the map has */
const isSymbol = (areas: number) => (v: unknown) =>
  isListOf(v, isNumber, 5) &&
  v.length === 5 &&
  (v[0] === 0 || v[0] === 1) &&
  isSize(v[3]) &&
  isWhole(v[4]) &&
  (v[4] as number) >= -1 &&
  (v[4] as number) < areas;

const isNamed = (symbols: number) => (v: unknown) =>
  Array.isArray(v) &&
  v.length === 2 &&
  isWhole(v[0]) &&
  v[0] >= 0 &&
  v[0] < symbols &&
  isText(v[1]);

const isLine = (v: unknown): v is MapLine =>
  isObject(v) &&
  isText(v.id) &&
  (v.kind === "river" || v.kind === "road") &&
  isText(v.name) &&
  isListOf(v.points, isPoint, 2);

type MapInFile = Omit<EditorMap, "picture" | "symbols"> &
  Partial<PackedSymbols> & { picture: string };

const isMap = (v: Unknown): v is Unknown & MapInFile =>
  isText(v.title) &&
  isText(v.book) &&
  isSize(v.width) &&
  isSize(v.height) &&
  EDITOR_STEPS.some((step) => step === v.step) &&
  (v.names === null || isListOf(v.names, isName)) &&
  isListOf(v.shapes, isShape) &&
  isListOf(v.skipped, isOutline) &&
  (v.symbols === undefined || isListOf(v.symbols, isSymbol(v.shapes.length))) &&
  (v.named === undefined || isListOf(v.named, isNamed(Array.isArray(v.symbols) ? v.symbols.length : 0))) &&
  (v.lines === undefined || isListOf(v.lines, isLine)) &&
  typeof v.isFinished === "boolean" &&
  isText(v.picture) &&
  PICTURE.test(v.picture as string);
