// Puts the files that run the AI models where the browser can load them.
import { cpSync, mkdirSync } from "node:fs";

const from = "node_modules/onnxruntime-web/dist/";
const to = "public/models/onnx/";
mkdirSync(to, { recursive: true });
for (const file of [
  "ort.webgpu.min.mjs",
  "ort-wasm-simd-threaded.asyncify.mjs",
  "ort-wasm-simd-threaded.asyncify.wasm",
])
  cpSync(from + file, to + file);
