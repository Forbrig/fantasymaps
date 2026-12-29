import { describe, expect, it } from "vitest";
import { dragBox, turnBox } from "@/lib/editor/dragBox";

const map = { width: 1000, height: 800 };
const box = { x: 500, y: 400, width: 200, height: 40, angle: 0 };

describe("dragging the box around a name", () => {
  it("moves one edge, and the opposite one stays", () => {
    expect(dragBox(box, "right", [-60, 99], map)).toEqual({ ...box, x: 470, width: 140 });
    expect(dragBox(box, "left", [-60, 99], map)).toEqual({ ...box, x: 470, width: 260 });
    expect(dragBox(box, "bottom", [99, 20], map)).toEqual({ ...box, y: 410, height: 60 });
    expect(dragBox(box, "top", [99, 20], map)).toEqual({ ...box, y: 410, height: 20 });
  });

  it("follows the tilt of the name", () => {
    const steep = dragBox({ ...box, angle: Math.PI / 2 }, "right", [99, 60], map);
    expect(steep.width).toBeCloseTo(260);
    expect(steep.x).toBeCloseTo(500);
    expect(steep.y).toBeCloseTo(430);
  });

  it("moves the whole box, but not off the map", () => {
    expect(dragBox(box, "all", [30, -10], map)).toEqual({ ...box, x: 530, y: 390 });
    expect(dragBox(box, "all", [9000, -9000], map)).toEqual({ ...box, x: 1000, y: 0 });
  });

  it("never gets too small to grab, or turns inside out", () => {
    const tiny = dragBox(box, "right", [-9000, 0], map);
    expect(tiny.width).toBe(5);
    expect(tiny.x - tiny.width / 2).toBe(400);
  });
});

describe("turning the box around a name", () => {
  it("turns as far as the hand goes around the middle", () => {
    const turned = turnBox(box, [0, -50], [50, 0]);
    expect(turned.angle).toBeCloseTo(Math.PI / 2);
    expect(turned).toEqual({ ...box, angle: turned.angle });
    // How far away the hand is doesn't matter
    expect(turnBox(box, [0, -50], [-300, -300]).angle).toBeCloseTo(-Math.PI / 4);
  });

  it("goes on from the tilt it had, and never winds up", () => {
    const tilted = { ...box, angle: 3 };
    const { angle } = turnBox(tilted, [0, -50], [50, 0]);
    expect(angle).toBeCloseTo(3 + Math.PI / 2 - 2 * Math.PI);
  });
});
