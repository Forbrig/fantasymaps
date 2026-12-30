import { ShapeFinder } from "@/lib/editor/findShapes";
import { lookAtName } from "@/lib/editor/nameStyle";
import type { TextBox } from "@/lib/editor/textBoxes";
import type { Mask } from "@/lib/editor/maskTools";
import { serve } from "./rpc";

const finder = new ShapeFinder();

const actions = {
  look: (...picture: Parameters<ShapeFinder["look"]>) => finder.look(...picture),
  find: (...there: Parameters<ShapeFinder["find"]>) => finder.find(...there),
  lookAtNames: (pixels: Uint8ClampedArray, width: number, height: number, boxes: TextBox[]) =>
    boxes.map((box) => lookAtName({ pixels, width, height }, box)),
  findRest: (done: Mask, sea: Mask | null) => finder.findRest(done, sea),
};
export type PatternActions = typeof actions;

serve(actions);
