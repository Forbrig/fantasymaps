import { createSession, downloadAll, loadOnnx, type Onnx } from "./onnx";
import { reportProgress, serve } from "./rpc";

/**
 * Runs MobileSAM, a small version of Segment Anything. It looks at a picture
 * once, and then says which area belongs to a clicked point, or to a box.
 */
const FILES = { "trace-look.bin": 27976321, "trace-click.bin": 16754860 };
const SIZE = 1024;
const MEAN = [123.675, 116.28, 103.53];
const SPREAD = [58.395, 57.12, 57.375];

let onnx: typeof Onnx;
let looker: Onnx.InferenceSession;
let clicker: Onnx.InferenceSession;
/** What it saw: the whole map, and a close-up of one part */
const seen: Partial<Record<View, Onnx.Tensor>> = {};

export type View = "map" | "closeUp";
export interface ClickResult {
  /** Four guesses of 256 x 256, one after the other. Above 0 is inside */
  masks: Float32Array;
  /** How sure it is about each guess, from 0 to 1 */
  scores: number[];
}

/** `labels` says what each point is, in the way the model knows them */
async function guess(view: View, coords: number[], labels: number[]): Promise<ClickResult> {
  const { masks, scores } = await clicker.run({
    emb: seen[view]!,
    coords: new onnx.Tensor("float32", coords, [1, labels.length, 2]),
    labels: new onnx.Tensor("float32", labels, [1, labels.length]),
  });
  return {
    masks: masks.data as Float32Array,
    scores: Array.from(scores.data as Float32Array),
  };
}

const actions = {
  async start(models: string) {
    onnx = await loadOnnx(models);
    const [look, click] = await downloadAll(models, FILES, reportProgress);
    clicker = (await createSession(onnx, click, false)).session;
    looker = (await createSession(onnx, look, true)).session;
  },
  /** `pixels` is a picture of 1024 x 1024 */
  async look(view: View, pixels: Uint8ClampedArray) {
    const count = SIZE * SIZE;
    const input = new Float32Array(3 * count);
    for (let i = 0; i < count; i++)
      if (pixels[i * 4 + 3])
        for (let c = 0; c < 3; c++)
          input[c * count + i] = (pixels[i * 4 + c] - MEAN[c]) / SPREAD[c];
    const { emb } = await looker.run({
      image: new onnx.Tensor("float32", input, [1, 3, SIZE, SIZE]),
    });
    const data = (await emb.getData()) as Float32Array;
    seen[view] = new onnx.Tensor("float32", data, [1, 256, 64, 64]);
  },
  // The second point only says that there are no more points
  click: (view: View, x: number, y: number) => guess(view, [x, y, 0, 0], [1, -1]),
  box: (view: View, left: number, top: number, right: number, bottom: number) =>
    guess(view, [left, top, right, bottom], [2, 3]),
};
export type TraceActions = typeof actions;

serve(actions);
