import { ColorFinder } from "./findColors";
import { PatternFinder } from "./findPatterns";
import { type Seen, SeenFinder } from "./findSeen";
import type { FoundArea, Mask } from "./maskTools";

/**
 * Finds the shapes on a map. The AI says where mountains and forests are, and
 * the colors or the ink where the water is. Without the AI, colors say the most
 * on a painted map. For every kind that has no color of its own there, the ink
 * is looked at.
 */
export class ShapeFinder {
  private patterns!: PatternFinder;
  private colors!: ColorFinder;
  /** The kinds that were found by their color */
  private painted = new Set<string>();

  private names: Mask | null = null;
  private hasSeen = false;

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

  /**
   * The clear areas. `done` is where shapes already are, `sea` the open sea if it
   * is known, and `seen` what the AI saw, if it could look.
   */
  find(done: Mask, sea: Mask | null, seen: Seen | null = null): FoundArea[] {
    this.hasSeen = !!seen;
    if (seen) return this.findWithSeen(seen, done, sea);
    const found = this.colors.isPainted ? this.colors.find(done, this.names) : [];
    this.painted = new Set(found.map(({ kind }) => kind));
    return [...found, ...this.withoutPainted(this.patterns.find(done, sea))].sort(
      (a, b) => b.size - a.size,
    );
  }

  private findWithSeen(seen: Seen, done: Mask, sea: Mask | null): FoundArea[] {
    const { width, height } = this.colors;
    const { water, flatForest, areas } = this.colors.isPainted
      ? this.colors.findFlat(done, this.names)
      : this.waterInInk(done, sea);
    const found = new SeenFinder(width, height).find(seen, { water, flatForest, done });
    return [...areas, ...found].sort((a, b) => b.size - a.size);
  }

  private waterInInk(done: Mask, sea: Mask | null) {
    const areas = this.patterns.find(done, sea).filter(({ kind }) => kind === "water");
    const nothing = new Uint8Array(done.length);
    // The sea is certain. What looks like a lake can also be a part of a mountain.
    return { water: sea ?? nothing, flatForest: nothing, areas };
  }

  /**
   * A second look, meant for a sharper picture: only what is still empty. The AI
   * looks at a sharper picture right away, so it doesn't need one.
   */
  findRest = (done: Mask, sea: Mask | null): FoundArea[] =>
    this.hasSeen ? [] : this.withoutPainted(this.patterns.findRest(done, sea));

  private withoutPainted = (areas: FoundArea[]) =>
    areas.filter(({ kind }) => !this.painted.has(kind));
}
