import { expect, it } from "vitest";
import { fitBox, zoomAt } from "@/lib/editor/stageView";

it("puts a part of the map in the middle of the screen", () => {
  const view = fitBox({ x: 100, y: 100, width: 200, height: 100 }, 1048, 848);
  expect(view.scale).toBe(5);
  expect(200 * view.scale + view.x).toBe(524);
  expect(150 * view.scale + view.y).toBe(424);
});

it("keeps the spot under the mouse in place while zooming", () => {
  const old = { x: 10, y: 20, scale: 1 };
  const view = zoomAt(old, 2, [110, 120]);
  expect(100 * view.scale + view.x).toBe(110);
  expect(100 * view.scale + view.y).toBe(120);
});

it("doesn't zoom in forever", () => {
  expect(zoomAt({ x: 0, y: 0, scale: 7 }, 10, [0, 0]).scale).toBe(8);
});
