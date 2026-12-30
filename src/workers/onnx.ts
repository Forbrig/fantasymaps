import type * as Onnx from "onnxruntime-web";

/** What the workers share: loading the AI runtime and the model files. */
export type { Onnx };

type Session = Onnx.InferenceSession;

/** `models` is the full address of the models folder. */
export async function loadOnnx(models: string): Promise<typeof Onnx> {
  const onnx: typeof Onnx = await import(
    /* webpackIgnore: true */ /* turbopackIgnore: true */ `${models}onnx/ort.webgpu.min.mjs`
  );
  onnx.env.wasm.wasmPaths = `${models}onnx/`;
  onnx.env.wasm.numThreads = self.crossOriginIsolated ? 4 : 1;
  return onnx;
}

/** Downloads files together and reports how far along all of them are. */
export async function downloadAll(
  models: string,
  sizes: Record<string, number>,
  onProgress: (part: number) => void,
): Promise<Uint8Array[]> {
  const total = Object.values(sizes).reduce((a, b) => a + b);
  let received = 0;
  return Promise.all(
    Object.entries(sizes).map(async ([name, size]) => {
      const response = await fetch(models + name);
      if (!response.ok || !response.body)
        throw new Error(`Could not download ${name} (${response.status})`);
      const file = new Uint8Array(size);
      const reader = response.body.getReader();
      for (let at = 0; ; ) {
        const { done, value } = await reader.read();
        if (done) return file;
        file.set(value, at);
        at += value.length;
        received += value.length;
        onProgress(received / total);
      }
    }),
  );
}

/** Uses the graphics card if it can, and the processor if not. */
export async function createSession(
  onnx: typeof Onnx,
  model: Uint8Array,
  wantsGpu: boolean,
  /** The rest of a model that is split in more files */
  externalData?: { path: string; data: Uint8Array }[],
): Promise<{ session: Session; usesGpu: boolean }> {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (wantsGpu && (await gpu?.requestAdapter().catch(() => null))) {
    try {
      const session = await onnx.InferenceSession.create(model, {
        executionProviders: ["webgpu"],
        externalData,
      });
      return { session, usesGpu: true };
    } catch (error) {
      console.warn("The graphics card didn't work, using the processor", error);
    }
  }
  const session = await onnx.InferenceSession.create(model, {
    executionProviders: ["wasm"],
    externalData,
  });
  return { session, usesGpu: false };
}
