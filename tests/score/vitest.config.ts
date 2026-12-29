import { resolve } from "path";
import { defineConfig } from "vitest/config";

/** Runs only the score: "npm run score" */
export default defineConfig({
  test: {
    root: resolve(__dirname, "../.."),
    include: ["tests/score/*.score.ts"],
    testTimeout: 300_000,
    reporters: [["default", { summary: false }]],
    disableConsoleIntercept: true,
  },
  resolve: { alias: { "@": resolve(__dirname, "../../src") } },
});
