import type { Seen } from "@/lib/editor/findSeen";
import { enlarge, howLikely, PatchSheet, TILE, tileStarts } from "@/lib/editor/patches";
import { createSession, downloadAll, loadOnnx, type Onnx } from "./onnx";
import { reportProgress, serve } from "./rpc";

/**
 * Runs DINOv3, a model by Meta that looks at pictures, and says where it sees
 * mountains and forests. What those look like was learned from 29 marked maps.
 */
const FILES = {
  "shapes-look.bin": 137969,
  "shapes-look-data.bin": 86347776,
  "shapes-learned.bin": 6152,
};
/** The name that the model knows its second file by */
const DATA = "model.onnx_data";
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

let onnx: typeof Onnx;
let looker: Onnx.InferenceSession;
let learned: Float32Array;

export interface Picture {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
}

/** One tile of a picture, the way the model wants it. Nothing is white. */
function cutTile({ pixels, width }: Picture, left: number, top: number, w: number, h: number) {
  const input = new Float32Array(3 * w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = ((y + top) * width + x + left) * 4;
      const cover = pixels[at + 3] / 255;
      for (let c = 0; c < 3; c++) {
        const value = (pixels[at + c] / 255) * cover + 1 - cover;
        input[c * w * h + y * w + x] = (value - MEAN[c]) / SPREAD[c];
      }
    }
  return new onnx.Tensor("float32", input, [1, 3, h, w]);
}

const actions = {
  async start(models: string) {
    onnx = await loadOnnx(models);
    const [model, data, weights] = await downloadAll(models, FILES, reportProgress);
    learned = new Float32Array(weights.slice().buffer);
    looker = (await createSession(onnx, model, true, [{ path: DATA, data }])).session;
  },
  /** Looks at the same map in several sizes. The answer is the average, as big as `to`. */
  async see(pictures: Picture[], to: { width: number; height: number }): Promise<Seen> {
    const jobs = pictures.flatMap((picture) => {
      const sheet = new PatchSheet(picture);
      return tileStarts(picture.height).flatMap((y) =>
        tileStarts(picture.width).map((x) => ({ picture, sheet, x, y })),
      );
    });
    for (const [i, { picture, sheet, x, y }] of jobs.entries()) {
      const width = Math.min(TILE, picture.width);
      const height = Math.min(TILE, picture.height);
      const { last_hidden_state: seen } = await looker.run(
        { [looker.inputNames[0]]: cutTile(picture, x, y, width, height) },
        ["last_hidden_state"],
      );
      sheet.add((await seen.getData()) as Float32Array, x, y, { width, height });
      seen.dispose();
      reportProgress((i + 1) / jobs.length);
    }
    const sheets = [...new Set(jobs.map(({ sheet }) => sheet))];
    const all = sheets.map((sheet) =>
      howLikely(sheet, learned).map((likely) =>
        enlarge(likely, { width: sheet.columns, height: sheet.rows }, to),
      ),
    );
    const [mountains, forest] = [0, 1].map((kind) =>
      all[0][kind].map((_, i) => all.reduce((sum, one) => sum + one[kind][i], 0) / all.length),
    );
    return { mountains, forest };
  },
};
export type LookActions = typeof actions;

serve(actions);
