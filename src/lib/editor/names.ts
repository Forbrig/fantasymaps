import type { MapName, MapShape, Outline, ShapeKind } from "@/types/editorMap";
import { isInside } from "./geometry";

/** Words that say what a name belongs to */
const KIND_WORDS: [ShapeKind, RegExp][] = [
  ["mountains", /mountain|hills?\b|\bered\b|\bephel\b|downs|peak|\bmount\b/i],
  ["forest", /wood|forest/i],
  ["water", /\bsea\b|\bbay\b|gulf|lake|ocean|river/i],
];

/** What a name says it is: "Sea of Rhûn" is water. */
export const kindInName = (text: string): ShapeKind | undefined =>
  KIND_WORDS.find(([, words]) => words.test(text))?.[0];

/** "THE SEA OF RHÛN" becomes "The Sea of Rhûn". Other names stay as they are. */
export function niceCase(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s(-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    .replace(/ (Of|The|And) /g, (word) => word.toLowerCase());
}

/** "THEVALE" was probably "THE VALE", and "rest" only the end of "Forest". */
export const looksCutOff = (text: string) =>
  /^the\p{L}{3,}$/iu.test(text) || /^\p{Ll}/u.test(text);

/** How much of the text is inside the outline, from 0 to 1 */
function partInside(name: MapName, outline: Outline) {
  const steps = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const inside = steps.filter((step) => {
    const along = (step / steps.length) * name.width;
    return isInside(
      [
        name.x + along * Math.cos(name.angle),
        name.y + along * Math.sin(name.angle),
      ],
      outline,
    );
  });
  return inside.length / steps.length;
}

/** The names written on a shape, the likeliest one first. */
export const namesOn = (
  names: MapName[],
  outline: Outline,
  kind: ShapeKind,
): string[] =>
  names
    .map((name) => {
      const part = partInside(name, outline);
      const said = kindInName(name.text);
      const fits = !said ? 0 : said === kind ? 1 : -0.8;
      return { text: name.text, part, score: part + fits };
    })
    .filter(({ part }) => part > 0.25)
    .sort((a, b) => b.score - a.score)
    .map(({ text }) => text);

/** The name to fill in for a new shape, or "" when none fits or it is taken. */
export const likelyName = (
  names: MapName[],
  outline: Outline,
  kind: ShapeKind,
  shapes: Pick<MapShape, "name">[],
): string =>
  namesOn(names, outline, kind).find((text) => {
    const said = kindInName(text);
    // Any other name on water belongs to a town or island there
    const fits = said ? said === kind : kind !== "water";
    return fits && !shapes.some((s) => s.name === text);
  }) ?? "";

/** Something to double-check about the name of a shape, if anything. */
export function nameWarning(
  text: string,
  others: Pick<MapShape, "name">[],
  names: MapName[],
): string | null {
  const isSame = (other: string) => other.toLowerCase() === text.toLowerCase();
  if (!text) return null;
  if (others.some((shape) => isSame(shape.name)))
    return `There is already a shape called ${text}.`;
  if (names.length && !names.some((name) => isSame(name.text)))
    return `${text} isn't one of the names on this map. Is it right?`;
  return null;
}
