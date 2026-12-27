import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/tokens.css", "utf8");

const themeTokens = (theme: string) => {
  const block = css.split(`[data-theme="${theme}"] {`)[1].split("}")[0];
  return [...block.matchAll(/(--color-[\w-]+):/g)].map((m) => m[1]).sort();
};

describe("design tokens", () => {
  it("defines the same colors in the light and dark themes", () => {
    expect(themeTokens("light").length).toBeGreaterThan(0);
    expect(themeTokens("dark")).toEqual(themeTokens("light"));
  });

  it("only uses tokens that exist", () => {
    const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
    const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(used.filter((name) => !defined.has(name))).toEqual([]);
  });
});
