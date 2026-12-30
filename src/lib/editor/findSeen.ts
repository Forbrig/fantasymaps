import { type FoundArea, type Mask, MaskTools } from "./maskTools";

/** How sure the AI is that there are mountains or a forest in every spot, from 0 to 1 */
export interface Seen {
  mountains: Float32Array;
  forest: Float32Array;
}

/** From here on the AI is sure enough. Chosen on 29 marked maps. */
const SURE = 0.3;
/** On a faint drawing it is never sure. When even its best spots are below this, it may be less sure. */
const CLEAR = 0.5;
/** Below this it is only guessing */
const LEAST_SURE = 0.08;
/** Fewer pixels are a speck, on a picture of about 1400 pixels wide */
const SMALLEST = 500;

/** Turns what the AI saw into shapes, together with what the colors say. */
export class SeenFinder extends MaskTools {
  find(
    { mountains, forest }: Seen,
    there: { water: Mask; flatForest: Mask; done: Mask },
  ): FoundArea[] {
    const { water, flatForest } = there;
    const taken = this.grow(there.done, 2);
    // Where the colors show the forests, the weak spots are something else
    const leastForest = flatForest.includes(1) ? SURE : this.leastSure(forest);
    const leastMountain = this.leastSure(mountains);
    const isMountain = mountains.map((v) => (v > leastMountain ? 1 : 0));
    const isForest = forest.map((v, i) => (v > leastForest || flatForest[i] ? 1 : 0));
    const areas = (found: Float32Array, kind: "mountains" | "forest") => {
      const free = Uint8Array.from(found, (v, i) => (v && !water[i] && !taken[i] ? 1 : 0));
      return this.parts(this.fillHoles(this.open(free, 3), 250))
        .filter(({ pixels }) => pixels.length >= SMALLEST)
        .map((part) => ({ ...this.cut(part, kind), canOverlap: true }));
    };
    return [...areas(isMountain, "mountains"), ...areas(isForest, "forest")];
  }

  /** How sure the AI has to be on this map. Its best spots tell how clear the drawing is. */
  private leastSure(likely: Float32Array): number {
    const best = likely.slice().sort()[Math.floor(likely.length * 0.99)];
    return Math.max(LEAST_SURE, Math.min(SURE, (SURE * best) / CLEAR));
  }
}
