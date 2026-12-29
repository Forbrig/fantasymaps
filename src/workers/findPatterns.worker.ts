import { ShapeFinder } from "@/lib/editor/findShapes";
import type { Mask } from "@/lib/editor/maskTools";
import { serve } from "./rpc";

const finder = new ShapeFinder();

const actions = {
  look: (...picture: Parameters<ShapeFinder["look"]>) => finder.look(...picture),
  find: (done: Mask, sea: Mask | null) => finder.find(done, sea),
  findRest: (done: Mask, sea: Mask | null) => finder.findRest(done, sea),
};
export type PatternActions = typeof actions;

serve(actions);
