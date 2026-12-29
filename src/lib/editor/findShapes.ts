import { ColorFinder } from "./findColors";
import { PatternFinder } from "./findPatterns";
import type { FoundArea, Mask } from "./maskTools";

/**
 * Finds the shapes on a map. On a painted map colors say the most. For every
 * kind that has no color of its own there, the ink is looked at.
 */
export class ShapeFinder {
  private patterns!: PatternFinder;
  private colors!: ColorFinder;
  /** The kinds that were found by their color */
  private painted = new Set<string>();

  private names: Mask | null = null;

  /**
   * Looks at a picture. Everything after this is about it, at this size.
   * `names` is where letters were wiped from it.
   */
  look(
    pixels: Uint8ClampedArray,
    width: number,
    height: number,
    names: Mask | null = null,
  ) {
    this.names = names;
    this.patterns = new PatternFinder(pixels, width, height);
    this.colors = new ColorFinder(pixels, width, height);
    return {
      // A painted sea is found by its color, so there is no need to search for it
      quietPoints: this.colors.isPainted ? [] : this.patterns.quietPoints(),
      lines: this.patterns.lines,
    };
  }

  /** The clear areas. `done` is where shapes already are, `sea` the open sea if it is known. */
  find(done: Mask, sea: Mask | null): FoundArea[] {
    const found = this.colors.isPainted ? this.colors.find(done, this.names) : [];
    this.painted = new Set(found.map(({ kind }) => kind));
    return [...found, ...this.withoutPainted(this.patterns.find(done, sea))].sort(
      (a, b) => b.size - a.size,
    );
  }

  /** A second look, meant for a sharper picture: only what is still empty. */
  findRest = (done: Mask, sea: Mask | null): FoundArea[] =>
    this.withoutPainted(this.patterns.findRest(done, sea));

  private withoutPainted = (areas: FoundArea[]) =>
    areas.filter(({ kind }) => !this.painted.has(kind));
}
