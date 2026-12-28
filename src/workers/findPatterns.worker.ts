import { type Mask, PatternFinder } from "@/lib/editor/findPatterns";
import { serve } from "./rpc";

let finder: PatternFinder;

const actions = {
  /** Looks at a picture. Everything after this is about it, at this size. */
  look(pixels: Uint8ClampedArray, width: number, height: number) {
    finder = new PatternFinder(pixels, width, height);
    return { quietPoints: finder.quietPoints(), lines: finder.lines };
  },
  find: (done: Mask, sea: Mask | null) => finder.find(done, sea),
  findRest: (done: Mask, sea: Mask | null, attempt: 2 | 3) =>
    finder.findRest(done, sea, attempt),
  findLines: (done: Mask, sea: Mask) => finder.findLines(done, sea),
};
export type PatternActions = typeof actions;

serve(actions);
