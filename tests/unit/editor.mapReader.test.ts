import { beforeEach, describe, expect, it, vi } from "vitest";
import { MapReader } from "@/lib/editor/mapReader";
import type { FoundArea } from "@/lib/editor/maskTools";
import type { Outline, ShapeKind } from "@/types/editorMap";

// These look over a whole picture, which takes long on a busy computer
vi.setConfig({ testTimeout: 30_000 });

// Node has no canvas and no workers. The finder answers with ready-made areas.
vi.mock("@/lib/editor/raster", () => import("../score/raster"));
const found = vi.hoisted(() => ({
  areas: [] as unknown[],
  /** The picture that the finder got */
  seen: [] as number[],
  /** What the AI model was asked, and its answer */
  asked: [] as unknown[][],
  guesses: { masks: new Float32Array(), scores: [] as number[] },
}));
vi.mock("@/workers/rpc", () => ({
  WorkerClient: class {
    call = async (name: string, args: unknown[]) => {
      if (name === "look") found.seen = [...(args[0] as Uint8ClampedArray)];
      if (name === "look") return { quietPoints: [], lines: new Uint8Array() };
      if (name === "click" || name === "box") {
        found.asked.push([name, ...args]);
        return found.guesses;
      }
      return name === "find" ? found.areas : [];
    };
    stop() {}
  },
}));
vi.stubGlobal("Worker", class {});
vi.stubGlobal("createImageBitmap", async () => ({
  width: 1400, height: 700, data: new Uint8Array(1400 * 700 * 4),
}));

const area = (kind: ShapeKind, x: number, size: number, more = {}): FoundArea => ({
  kind, x, y: 100, width: size + 2, height: size + 2, size: size * size,
  values: Float32Array.from({ length: (size + 2) ** 2 }, (_, i) => {
    const [column, row] = [i % (size + 2), Math.floor(i / (size + 2))];
    return column && row && column <= size && row <= size ? 0.5 : -0.5;
  }),
  ...more,
});
const square = (x: number, size: number): Outline => [
  [[[x, 100], [x + size, 100], [x + size, 100 + size], [x, 100 + size], [x, 100]]],
];
const kindsAfter = async (there: {
  shapes?: { kind: ShapeKind; outline: Outline }[];
  skipped?: Outline[];
}) => {
  const shapes = (there.shapes ?? []).map((shape) => ({ ...shape, name: "" }));
  const suggestions = await new MapReader(new Blob(), 1400, 700).suggest(
    { shapes, skipped: there.skipped ?? [], names: [] },
    () => {},
  );
  return suggestions.map(({ kind }) => kind);
};

describe("suggesting shapes that lie on each other", () => {
  beforeEach(() => {
    found.areas = [
      area("mountains", 100, 400, { canOverlap: true }),
      area("forest", 200, 100, { canOverlap: true }),
    ];
  });
  const mountains = { kind: "mountains" as const, outline: square(100, 400) };

  it("still suggests a forest on mountains that were added or skipped", async () => {
    expect(await kindsAfter({ shapes: [mountains] })).toEqual(["forest"]);
    expect(await kindsAfter({ skipped: [mountains.outline] })).toEqual(["forest"]);
  });

  it("doesn't suggest the same place again, also when the author changed its kind", async () => {
    const forest = { kind: "forest" as const, outline: square(200, 100) };
    expect(await kindsAfter({ shapes: [mountains, forest] })).toEqual([]);
    const region = { kind: "region" as const, outline: mountains.outline };
    expect(await kindsAfter({ shapes: [region] })).toEqual(["forest"]);
  });

  it("leaves out whatever is covered on an ink drawing", async () => {
    found.areas = [area("forest", 200, 100)];
    expect(await kindsAfter({ shapes: [mountains] })).toEqual([]);
  });
});

it("finds shapes on a faded picture as if it wasn't faded", async () => {
  const { length } = new Uint8Array(1400 * 700 * 4);
  const data = new Uint8Array(length).map((_, i) => (i % 4 === 3 ? 255 : i < length / 2 ? 120 : 220));
  vi.stubGlobal("createImageBitmap", async () => ({ width: 1400, height: 700, data }));
  found.areas = [];
  await kindsAfter({});
  expect(found.seen.slice(0, 4)).toEqual([0, 0, 0, 255]);
  expect(found.seen.slice(-4)).toEqual([255, 255, 255, 255]);
});

describe("tracing what is inside a box", () => {
  /** Four guesses, each a square that starts in the corner of what the model sees */
  const guesses = (sizes: number[], scores: number[]) => ({
    masks: Float32Array.from({ length: 4 * 256 * 256 }, (_, i) => {
      const [guess, at] = [Math.floor(i / 65536), i % 65536];
      return at % 256 < sizes[guess] && at / 256 < sizes[guess] ? 1 : -1;
    }),
    scores,
  });
  const box = { x: 350, y: 175, width: 200, height: 100 };
  const reader = () => new MapReader(new Blob(), 1400, 700);
  beforeEach(() => {
    found.asked = [];
    found.guesses = guesses([40, 20, 60, 100], [0.9, 0.5, 0.6, 0.7]);
  });

  it("gives the model the corners, and starts with the guess it is most sure of", async () => {
    const traced = await reader().traceAt(box, [], () => {});
    const scale = 1024 / 1400;
    expect(found.asked).toEqual([
      ["box", "map", ...[350, 175, 550, 275].map((v) => v * scale)],
    ]);
    // The first guess is made for boxes. A press never uses it.
    expect(traced!.sizes).toHaveLength(4);
    expect(traced!.best).toBe(traced!.sizes[1]);
    const pressed = await reader().traceAt([450, 225], [], () => {});
    expect(pressed!.sizes).toHaveLength(3);
  });

  it("looks closer once, with some room around the box", async () => {
    const closer = await reader().traceCloser(box, 0, [], [], () => {});
    expect(closer!.looks).toBe(1);
    const [name, view, left, top, right, bottom] = found.asked[0] as [string, string, ...number[]];
    expect([name, view]).toEqual(["box", "closeUp"]);
    // In the middle of the picture, and most of its width
    expect(left + right).toBeCloseTo(1024);
    expect(top + bottom).toBeCloseTo(1024);
    expect((right - left) / 1024).toBeCloseTo(1 / 1.7);
    expect(await reader().traceCloser(box, 1, [], [], () => {})).toBeNull();
  });
});
