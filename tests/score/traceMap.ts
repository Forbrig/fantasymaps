import { readFile } from "node:fs/promises";
// Comes with Next.js, which uses it for pictures
import sharp from "sharp";
import { vi } from "vitest";
import { MapReader, type Suggestion } from "@/lib/editor/mapReader";
import type { MapName } from "@/types/editorMap";

/**
 * Runs the app's own MapReader and workers in Node. Only what needs a browser
 * is replaced: the canvas, the worker threads, and downloading the AI models.
 */
vi.mock("@/lib/editor/raster", () => import("./raster"));

const workers = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("@/workers/rpc", () => ({
  reportProgress: () => {},
  serve: (actions: Record<string, unknown>) => void workers.push(actions),
  WorkerClient: class {
    // Which worker it is, known by a function that only this one has
    private readonly own: string;
    constructor({ address }: { address: string }) {
      const owns = { findPatterns: "findRest", lookShapes: "see", traceClick: "click" };
      this.own = Object.entries(owns).find(([name]) => address.includes(name))![1];
    }
    async call(name: string, args: unknown[]) {
      const worker = workers.find((actions) => this.own in actions)!;
      return (worker[name] as (...a: unknown[]) => unknown)(...args);
    }
    stop() {}
  },
}));
vi.mock("@/workers/onnx", () => ({
  loadOnnx: () => import("onnxruntime-web"),
  downloadAll: (_: string, files: Record<string, number>) =>
    Promise.all(
      Object.keys(files).map((name) => readFile(`public/models/${name}`)),
    ),
  createSession: async (
    onnx: typeof import("onnxruntime-web"),
    model: Uint8Array,
    _: boolean,
    externalData?: { path: string; data: Uint8Array }[],
  ) => {
    const session = await onnx.InferenceSession.create(model, { externalData });
    // The AI library puts its own Worker there
    vi.stubGlobal("Worker", NamedWorker);
    return { session };
  },
}));

vi.stubGlobal("window", { location: { href: "http://localhost/" } });
class NamedWorker {
  readonly address: string;
  constructor(address: string | URL) {
    this.address = String(address);
  }
}
vi.stubGlobal("createImageBitmap", async (picture: Blob) => {
  const { data, info } = await sharp(await picture.arrayBuffer())
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
});

/** Takes every suggestion until nothing is left, without fixing anything. */
export async function traceMap(
  picture: Uint8Array<ArrayBuffer>,
  size: { width: number; height: number },
  names: MapName[] = [],
): Promise<Suggestion[]> {
  vi.stubGlobal("Worker", NamedWorker);
  await import("@/workers/findPatterns.worker");
  await import("@/workers/lookShapes.worker");
  await import("@/workers/traceClick.worker");
  const reader = new MapReader(new Blob([picture]), size.width, size.height);
  const shapes: Suggestion[] = [];
  for (;;) {
    const more = await reader.suggest({ shapes, names, skipped: [] }, () => {});
    if (!more.length) return shapes;
    shapes.push(...more);
  }
}
