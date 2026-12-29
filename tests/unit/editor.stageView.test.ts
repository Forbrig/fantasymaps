import { describe, expect, it } from "vitest";
import { fitBox, zoomAt, sameViewOnMap } from "@/lib/editor/stageView";
import { pixelToLngLat } from "@/lib/mapBounds";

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

describe("sameViewOnMap", () => {
  /** Where MapLibre draws a pixel of the picture on the screen */
  const onScreen = (
    map: { width: number; height: number },
    view: { longitude: number; latitude: number; zoom: number },
    screen: { width: number; height: number },
    [x, y]: [number, number],
  ) => {
    const world = 512 * 2 ** view.zoom;
    const flat = ([lng, lat]: [number, number]) => [
      (lng / 360) * world,
      (-Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)) * world,
    ];
    const [px, py] = flat(pixelToLngLat(map, x, y));
    const [cx, cy] = flat([view.longitude, view.latitude]);
    return [px - cx + screen.width / 2, py - cy + screen.height / 2];
  };

  it.each([
    ["wide", { width: 3525, height: 2475 }],
    ["tall", { width: 1000, height: 2400 }],
  ])("puts a %s finished map exactly over the picture", (_, map) => {
    const view = { x: 130, y: -45, scale: 0.4 };
    const screen = { width: 900, height: 700 };
    const same = sameViewOnMap(view, map, screen);
    for (const [x, y] of [[0, 0], [700, 300], [map.width, map.height]] as [number, number][]) {
      const [sx, sy] = onScreen(map, same, screen, [x, y]);
      expect(sx).toBeCloseTo(x * view.scale + view.x, 3);
      expect(sy).toBeCloseTo(y * view.scale + view.y, 3);
    }
  });
});
