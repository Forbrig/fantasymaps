import "fake-indexeddb/auto";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EditorPage } from "@/components/editor/EditorPage";
import { MapsPage } from "@/components/maps/MapsPage";
import { deleteMap, listMaps, loadMap, saveMap } from "@/lib/editor/mapStorage";
import type { WorldMap } from "@/types/worldMap";
import type { EditorMap, MapName, Outline } from "@/types/editorMap";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=mine"),
  useRouter: () => ({ push }),
}));

// The AI models don't run in the test browser, so this one has its answers ready
const reader = vi.hoisted(() => ({
  readNames: vi.fn(),
  readNameIn: vi.fn(),
  addStyles: vi.fn(),
  suggest: vi.fn(),
  traceAt: vi.fn(),
  traceCloser: vi.fn(),
  describe: vi.fn(),
  stop: vi.fn(),
}));
vi.mock("@/lib/editor/mapReader", () => ({
  BATCH: 5,
  MapReader: vi.fn(function () {
    return reader;
  }),
}));

// The test browser can't draw a real map
vi.mock("@/components/editor/MapPreview", () => ({
  MapPreview: ({ worldMap }: { worldMap: WorldMap }) => (
    <div data-testid="preview" data-shapes={worldMap.drawing?.shapes.length}>
      {worldMap.title}
    </div>
  ),
}));

const square = (x: number, y: number, size = 100): Outline => [
  [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]],
];
const name = (text: string, isDoubtful = false): MapName => ({
  id: text, text, x: 150, y: 150, width: 60, height: 20, angle: 0, style: null, isDoubtful,
});
const map: EditorMap = {
  id: "mine", title: "My map", book: "", picture: new Blob(["picture"]),
  width: 1000, height: 700, step: "names", names: null, shapes: [], skipped: [],
  isFinished: false, updatedAt: 1,
};
const suggestions = [
  { kind: "forest", name: "Old Forest", outline: square(100, 100) },
  { kind: "water", name: "", outline: square(300, 100) },
  { kind: "mountains", name: "", outline: square(500, 100) },
];

const openEditor = async (changes: Partial<EditorMap> = {}) => {
  await saveMap({ ...map, ...changes });
  render(<EditorPage />);
  await screen.findByRole("navigation", { name: "Steps" });
};
const button = (label: string | RegExp) => screen.getByRole("button", { name: label });
const press = (label: string | RegExp) => fireEvent.click(button(label));
/** Drags something on the map sideways. In the test browser 1 pixel is 20 on the map. */
const drag = (element: HTMLElement, by: number) => {
  element.setPointerCapture = () => {};
  fireEvent.pointerDown(element, { pointerId: 1, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(element, { pointerId: 1, clientX: 100 + by, clientY: 100 });
  fireEvent.pointerUp(element, { pointerId: 1, clientX: 100 + by, clientY: 100 });
};
/** Draws a box of 200 by 200 on the map */
const drawSquare = () => {
  const stage = screen.getByTestId("map-stage");
  stage.setPointerCapture = () => {};
  fireEvent.pointerDown(stage, { pointerId: 1, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(stage, { pointerId: 1, clientX: 15, clientY: 15 });
  fireEvent.pointerUp(stage, { pointerId: 1, clientX: 15, clientY: 15 });
};
const heading = (text: string) => screen.findByRole("heading", { name: text });
const saved = async () => (await loadMap("mine"))!;

beforeEach(async () => {
  vi.resetAllMocks();
  URL.createObjectURL = () => "blob:picture";
  URL.revokeObjectURL = () => {};
  reader.readNames.mockResolvedValue([name("Old Forest"), name("Bre", true)]);
  reader.addStyles.mockImplementation(async (names: MapName[]) =>
    names.map((n) => ({ ...n, style: null })),
  );
  reader.suggest.mockResolvedValue(suggestions);
  const { MapReader } = await import("@/lib/editor/mapReader");
  vi.mocked(MapReader).mockImplementation(function () {
    return reader as never;
  });
  for (const { id } of await listMaps()) await deleteMap(id);
});

describe("an author", () => {
  it("gets the lettering of an older map read, without touching anything else", async () => {
    const { style: _, ...old } = name("Old Forest");
    const style = { color: "green" as const, size: 9, isSlanted: true };
    reader.addStyles.mockResolvedValue([{ ...old, style }]);
    await openEditor({ step: "shapes", names: [old], skipped: [square(0, 0)] });
    await waitFor(async () => expect((await saved()).names).toEqual([{ ...old, style }]));
    expect(reader.addStyles).toHaveBeenCalledTimes(1);
  });

  it("loses the circle of a city from names that were read before, but only looks once", async () => {
    const typed = { ...name("O Condado"), id: "typed", isFixed: true };
    reader.addStyles.mockImplementation(async (names: MapName[]) =>
      names.map((n) => (n.text === "O Rosby" ? { ...n, text: "Rosby" } : n)),
    );
    await openEditor({ names: [name("O Rosby"), name("O Meio"), name("Bree"), typed] });
    await waitFor(async () =>
      expect((await saved()).names!.map(({ text }) => text)).toEqual(["Rosby", "O Meio", "Bree", "O Condado"]),
    );
    expect(reader.addStyles.mock.calls.map(([names]) => names.length)).toEqual([2]);
  });

  it("goes from a drawing to a finished map", async () => {
    await openEditor();

    await heading("Check the names");
    press(/1 was hard to read/);
    fireEvent.change(screen.getByDisplayValue("Bre"), { target: { value: "Bree" } });
    press("Back to all groups");
    expect(screen.queryByText(/hard to read/)).toBeNull();
    press("Confirm names");

    await heading("Is this a forest?");
    expect(screen.getByText("Suggestion 1 of 3")).toBeVisible();
    expect(screen.getByLabelText("Name")).toHaveValue("Old Forest");
    press("Yes, add it");
    expect(screen.getByText("Suggestion 2 of 3")).toBeVisible();
    press("No, skip");
    fireEvent.click(screen.getByLabelText("Region"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Shire" } });
    press("Yes, add it");

    await heading("2 shapes on the map");
    press("Go to Finish");
    await heading("Your map is ready");
    expect(screen.getByTestId("preview")).toHaveTextContent("My map");
    fireEvent.change(screen.getByLabelText("Book or world"), {
      target: { value: "A book" },
    });
    press("Save map");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/?map=mine&saved=1"));
    expect(await saved()).toMatchObject({
      book: "A book",
      isFinished: true,
      names: [{ text: "Old Forest" }, { text: "Bree", isDoubtful: false }],
      shapes: [
        { kind: "forest", name: "Old Forest" },
        { kind: "region", name: "Shire" },
      ],
      skipped: [suggestions[1].outline],
    });
  });

  it("brings back a name that was removed by mistake", async () => {
    await openEditor({ names: [name("Bree", true)] });
    press(/Other names/);
    press("Remove Bree");
    await heading("No names on this map");
    press("Undo");
    expect(await screen.findByDisplayValue("Bree")).toBeVisible();
    expect((await saved()).names).toHaveLength(1);
  });

  it("makes a box smaller when two names were read as one", async () => {
    const both = { ...name("The Eyrie The Vale", true), width: 200 };
    reader.readNameIn.mockResolvedValue({ ...name("The Eyrie"), id: "new" });
    await openEditor({ names: [both] });
    press(/1 was hard to read/);
    press("Show The Eyrie The Vale on the map");
    drag(screen.getByTitle("Move the right edge"), -5);

    expect(await screen.findByDisplayValue("The Eyrie")).toBeVisible();
    // 5 pixels are 100 on the map, and the left edge stays where it was
    const box = { x: 100, y: 150, width: 100, height: 20 };
    expect(reader.readNameIn.mock.calls[0][0]).toMatchObject(box);
    await waitFor(async () =>
      expect((await saved()).names).toMatchObject([
        { ...box, id: both.id, text: "The Eyrie", isFixed: true },
      ]),
    );

    press("Undo");
    expect(await screen.findByDisplayValue("The Eyrie The Vale")).toBeVisible();
    expect((await saved()).names).toMatchObject([{ width: 200, x: 150 }]);
  });

  it("keeps the text when nothing can be read in the new box", async () => {
    reader.readNameIn.mockResolvedValue(null);
    await openEditor({ names: [name("Bree", true)] });
    press(/1 was hard to read/);
    press("Show Bree on the map");
    drag(screen.getByTitle("Move the box"), 5);
    expect(await screen.findByText(/Nothing could be read in this box/)).toBeVisible();
    expect(screen.getByDisplayValue("Bree")).toBeVisible();
    expect((await saved()).names).toMatchObject([{ x: 250, text: "Bree" }]);
  });

  describe("sorting the names", () => {
    const written = (text: string, size: number, isSlanted = false, more = {}): MapName => ({
      ...name(text), style: { color: "dark", size, isSlanted }, ...more,
    });
    const towns = ["Rosby", "Uplands", "Karhold", "Pinkmaiden"].map((text) => written(text, 10));
    const names = [
      ...towns, written("Winterfell", 14), written("The Neck", 9, true, { x: 700, y: 500 }),
    ];
    const groupOf = async (text: string) => (await saved()).names!.find((n) => n.text === text)?.group;
    const choose = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });

    it("shows them in groups, by how they are written", async () => {
      await openEditor({ names });
      expect(screen.getByText(/^6 names, sorted by how they are written/)).toBeVisible();
      expect(button(/Towns/)).toHaveTextContent("4 names, shown close up");
      expect(button(/Cities/)).toHaveTextContent("1 name, shown early");
      expect(screen.queryByRole("button", { name: /Roads/ })).toBeNull();
      press(/Cities/);
      await heading("Cities");
      expect(screen.getByDisplayValue("Winterfell")).toBeVisible();
      expect(screen.queryByDisplayValue("Rosby")).toBeNull();
      press("Back to all groups");
      await heading("Check the names");
    });

    it("moves a whole group at once, and back", async () => {
      await openEditor({ names });
      press(/Towns/);
      choose("All 4 names are", "city");
      await heading("Cities");
      expect(screen.getByLabelText("All 5 names are")).toHaveValue("city");
      await waitFor(async () => expect(await groupOf("Rosby")).toBe("city"));
      press("Undo");
      expect(await screen.findByLabelText("The name is")).toBeVisible();
      await waitFor(async () => expect(await groupOf("Rosby")).toBeUndefined());
    });

    it("removes a group of things that are no names, and the others stay where they are", async () => {
      await openEditor({ names });
      press(/Towns/);
      choose("All 4 names are", "");
      await heading("Check the names");
      expect(button(/Cities/)).toHaveTextContent("1 name");
      await waitFor(async () => expect((await saved()).names).toHaveLength(2));
      press("Undo");
      expect(await screen.findByDisplayValue("Rosby")).toBeVisible();
    });

    it("moves one name, and goes back when the group is empty", async () => {
      await openEditor({ names });
      press(/Cities/);
      expect(screen.queryByLabelText("What Winterfell is")).toBeNull();
      press("Show Winterfell on the map");
      choose("What Winterfell is", "kingdom");
      await heading("Check the names");
      expect(button(/Kingdoms/)).toHaveTextContent("1 name");
      expect(screen.getByRole("status")).toHaveTextContent("Moved Winterfell to kingdoms");
      await waitFor(async () => expect(await groupOf("Winterfell")).toBe("kingdom"));
    });

    it("opens the group of a name pressed on the map", async () => {
      await openEditor({ names });
      const stage = screen.getByTestId("map-stage");
      stage.setPointerCapture = () => {};
      // 1 pixel is 20 on the map, counted from its middle at 500, 350
      fireEvent.pointerDown(stage, { pointerId: 1, clientX: 10, clientY: 7.5 });
      fireEvent.pointerUp(stage, { pointerId: 1, clientX: 10, clientY: 7.5 });
      await heading("Areas and islands");
      expect(button("Show The Neck on the map")).toHaveAttribute("aria-pressed", "true");
    });

    it("sorts the hard ones while they are checked", async () => {
      await openEditor({ names: [...names, { ...written("Oldtwn", 10), isDoubtful: true }] });
      press(/1 was hard to read/);
      await heading("Hard to read");
      choose("What Oldtwn is", "city");
      // It stays here, because its text still needs a look
      expect(screen.getByDisplayValue("Oldtwn")).toBeVisible();
      await waitFor(async () => expect(await groupOf("Oldtwn")).toBe("city"));
    });
  });

  describe("adding a missing name", () => {
    /** Draws a box on the map. In the test browser 1 pixel is 20 on the map. */
    const draw = (from: number, to: number) => {
      const stage = screen.getByTestId("map-stage");
      stage.setPointerCapture = () => {};
      fireEvent.pointerDown(stage, { pointerId: 1, clientX: from, clientY: from });
      fireEvent.pointerMove(stage, { pointerId: 1, clientX: to, clientY: to });
      fireEvent.pointerUp(stage, { pointerId: 1, clientX: to, clientY: to });
    };
    const start = async () => {
      await openEditor({ names: [name("Bree", true)] });
      press("Add a missing name");
      expect(screen.getByText(/Draw a box around the name/)).toBeVisible();
    };

    it("reads only inside the box they drew", async () => {
      reader.readNameIn.mockResolvedValue({ ...name("Mirkwood"), id: "new", x: 210, angle: 0.4 });
      await start();
      draw(5, 15);
      await screen.findByDisplayValue("Mirkwood");
      const [box] = reader.readNameIn.mock.lastCall!;
      expect(box).toMatchObject({ width: 200, height: 200, angle: 0 });
      press("Confirm");
      // The box that the reader fitted around the text, which can be tilted
      await waitFor(async () =>
        expect((await saved()).names).toMatchObject([
          { text: "Bree" },
          { text: "Mirkwood", x: 210, angle: 0.4 },
        ]),
      );
    });

    it("draws in any direction but not off the map, and a press is no box", async () => {
      reader.readNameIn.mockResolvedValue({ ...name("Mirkwood"), id: "new" });
      await start();
      reader.readNameIn.mockClear();
      draw(5, 6);
      expect(reader.readNameIn).not.toHaveBeenCalled();
      draw(20, -500);
      await screen.findByDisplayValue("Mirkwood");
      const [{ x, y, width, height }] = reader.readNameIn.mock.lastCall!;
      expect([x - width / 2, y - height / 2]).toEqual([0, 0]);
    });

    it("keeps the box when nothing was read, and reads again after turning it", async () => {
      reader.readNameIn.mockResolvedValueOnce(null);
      await start();
      draw(5, 15);
      const turn = await screen.findByTitle("Turn the box");
      expect(screen.getByRole("alert")).toHaveTextContent("Nothing could be read");
      expect(screen.getByLabelText("What is written here?")).toHaveValue("");
      reader.readNameIn.mockResolvedValue({ ...name("Mirkwood"), id: "new", angle: 1.5 });
      turn.setPointerCapture = () => {};
      // A quarter turn around the middle, which is at 0, 0 in the test browser
      fireEvent.pointerDown(turn, { pointerId: 1, clientX: 0, clientY: -40 });
      fireEvent.pointerMove(turn, { pointerId: 1, clientX: 40, clientY: 0 });
      fireEvent.pointerUp(turn, { pointerId: 1, clientX: 40, clientY: 0 });
      await screen.findByDisplayValue("Mirkwood");
      const [box] = reader.readNameIn.mock.lastCall!;
      expect(box).toMatchObject({ width: 200, height: 200 });
      expect(box.angle).toBeCloseTo(Math.PI / 2);
      press("Confirm");
      // Their own box stays
      await waitFor(async () =>
        expect((await saved()).names).toMatchObject([
          { text: "Bree" },
          { text: "Mirkwood", width: 200 },
        ]),
      );
    });

    it("adds nothing after a cancel", async () => {
      let finish = (_: MapName) => {};
      reader.readNameIn.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      await start();
      draw(5, 15);
      press("Cancel");
      finish(name("Mirkwood"));
      await heading("Check the names");
      expect(screen.queryByText("What is written here?")).toBeNull();
    });
  });

  it("goes back to an earlier suggestion, and forgets the answer", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    press("Yes, add it");
    press("No, skip");
    press("Go back");
    press("Go back");
    await heading("Is this a forest?");
    expect(screen.getByText("Suggestion 1 of 3")).toBeVisible();
    await waitFor(async () =>
      expect(await saved()).toMatchObject({ shapes: [], skipped: [] }),
    );
  });

  it("keeps the kind and name of a shape when its size changes", async () => {
    const [small, large] = [square(0, 0, 10), square(0, 0, 400)];
    reader.traceAt.mockResolvedValue({ sizes: [small, large], best: small });
    reader.describe.mockReturnValue({ kind: "forest", name: "", outline: small });
    const shape = { id: "s", kind: "water" as const, name: "Sea", outline: square(900, 600, 50) };
    await openEditor({ step: "shapes", names: [], shapes: [shape] });
    const stage = screen.getByTestId("map-stage");
    stage.setPointerCapture = () => {};
    // The test browser has no sizes, so this is a spot near the middle
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 5, clientY: 5 });
    await heading("This shape");
    fireEvent.click(screen.getByLabelText("Mountains"));
    press("Large");
    expect(screen.getByLabelText("Mountains")).toBeChecked();
    press("Add it");
    await waitFor(async () =>
      expect((await saved()).shapes[1]).toMatchObject({ kind: "mountains", outline: large }),
    );
  });

  it("lets go of a name that was filled in, also when it is the only one there", async () => {
    await openEditor({ step: "shapes", names: [name("Old Forest")] });
    const label = await screen.findByRole("button", { name: "Old Forest", hidden: true });
    expect(label).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(label);
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(label).toHaveAttribute("aria-pressed", "false");
    // It can be chosen again
    fireEvent.click(label);
    expect(screen.getByLabelText("Name")).toHaveValue("Old Forest");
    fireEvent.click(label);
    press("Yes, add it");
    await waitFor(async () =>
      expect((await loadMap("mine"))!.shapes[0]).toMatchObject({ kind: "forest", name: "" }),
    );
  });

  it("approves a whole round at once", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    press("Add all 3");
    await heading("3 shapes on the map");
  });

  it("takes a quick look at the finished map, and stays where they were", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    press("Yes, add it");
    press("Preview map");
    expect(screen.getByTestId("preview")).toBeVisible();
    expect(screen.getByText("Suggestion 2 of 3")).toBeVisible();
    // Dragging and zooming still work, so both can be compared at the same spot
    expect(screen.getByTestId("map-stage")).toBeVisible();

    press("Show picture");
    expect(screen.queryByTestId("preview")).toBeNull();
    expect(screen.getByText("Suggestion 2 of 3")).toBeVisible();
    await waitFor(async () =>
      expect(await saved()).toMatchObject({ step: "shapes", shapes: [{ kind: "forest" }] }),
    );
  });

  it("shows a suggestion on the preview before it is added", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    press("Preview map");
    const shown = () => screen.getByTestId("preview").dataset.shapes;
    expect(shown()).toBe("1");
    // The skipped one goes away, and the next one takes its place
    press("No, skip");
    await heading("Is this water?");
    expect(shown()).toBe("1");
    press("Yes, add it");
    await heading("Are these mountains?");
    expect(shown()).toBe("2");
    expect((await saved()).shapes).toHaveLength(1);
  });

  it("doesn't add a place by pressing on the preview", async () => {
    const shape = { id: "s", kind: "forest" as const, name: "Wood", outline: square(0, 0) };
    await openEditor({ step: "shapes", names: [], shapes: [shape] });
    press("Preview map");
    const stage = screen.getByTestId("map-stage");
    stage.setPointerCapture = () => {};
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(reader.traceAt).not.toHaveBeenCalled();
  });

  it("sees the picture while painting an edge", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    press("Preview map");
    fireEvent.click(screen.getByText("Fix the edge"));
    expect(screen.queryByTestId("preview")).toBeNull();
  });

  it("can preview the map while painting, without painting by accident", async () => {
    await openEditor({ step: "shapes", names: [] });
    await heading("Is this a forest?");
    fireEvent.click(screen.getByText("Fix the edge"));
    const stage = screen.getByTestId("map-stage");
    expect(stage).toHaveAttribute("data-brush");
    press("Preview map");
    // The shape that is being painted is already on it
    expect(screen.getByTestId("preview")).toHaveAttribute("data-shapes", "1");
    expect(stage).not.toHaveAttribute("data-brush");
    press("Show picture");
    expect(stage).toHaveAttribute("data-brush");
    // The next time starts with the picture again
    press("Preview map");
    press("Cancel");
    fireEvent.click(screen.getByText("Fix the edge"));
    expect(screen.queryByTestId("preview")).toBeNull();
  });

  it("always sees the preview button, also before the names are read", async () => {
    reader.readNames.mockReturnValue(new Promise(() => {}));
    await openEditor({ step: "names" });
    expect(screen.getByRole("button", { name: "Preview map" })).toBeDisabled();
  });

  describe("pressing a place", () => {
    const [small, big, closer] = [square(10, 10, 50), square(0, 0, 200), square(20, 20, 90)];
    const pressMap = async () => {
      reader.traceAt.mockResolvedValue({ sizes: [small, big], best: big });
      reader.describe.mockImplementation((outline: Outline) => ({
        kind: outline === big ? "region" : "forest", name: "", outline,
      }));
      await openEditor({ step: "shapes", names: [], skipped: [square(900, 600, 9)] });
      const stage = screen.getByTestId("map-stage");
      stage.setPointerCapture = () => {};
      fireEvent.pointerDown(stage, { pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(stage, { pointerId: 1, clientX: 5, clientY: 5 });
      await heading("This shape");
    };

    it("starts with the best guess, and tries again from closer by", async () => {
      await pressMap();
      expect(button("Large")).toHaveAttribute("aria-pressed", "true");
      reader.traceCloser.mockResolvedValue({ sizes: [closer], best: closer, looks: 1 });
      press("Try again");
      await waitFor(() => expect(screen.queryByRole("button", { name: "Large" })).toBeNull());
      expect(reader.traceCloser.mock.lastCall!.slice(1, 3)).toEqual([0, [big]]);
      press("Add it");
      // Nobody chose a kind, so it fits the new shape
      await waitFor(async () =>
        expect((await saved()).shapes).toMatchObject([{ outline: closer, kind: "forest" }]),
      );
    });

    it("goes back when the new one is worse, and keeps what they filled in", async () => {
      await pressMap();
      expect(screen.queryByRole("button", { name: "Go back" })).toBeNull();
      fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Mirkwood" } });
      reader.traceCloser.mockResolvedValue({ sizes: [closer], best: closer, looks: 1 });
      press("Try again");
      fireEvent.click(await screen.findByRole("button", { name: "Go back" }));
      expect(button("Large")).toHaveAttribute("aria-pressed", "true");
      press("Add it");
      await waitFor(async () =>
        expect((await saved()).shapes).toMatchObject([{ outline: big, name: "Mirkwood" }]),
      );
    });

    it("says when there is nothing else to try, and keeps the shape", async () => {
      await pressMap();
      reader.traceCloser.mockResolvedValue(null);
      press("Try again");
      await screen.findByText(/no other idea/);
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
      expect(button("Add it")).toBeEnabled();
    });

    it("keeps the shape when they cancel", async () => {
      await pressMap();
      reader.traceCloser.mockImplementation((...args) => {
        args.at(-1)("Looking closer");
        return new Promise(() => {});
      });
      press("Try again");
      await screen.findByText("Looking closer");
      press("Cancel");
      expect(button("Large")).toHaveAttribute("aria-pressed", "true");
      expect(button("Try again")).toBeEnabled();
    });
  });

  describe("drawing a box around a place", () => {
    const [found, closer] = [square(110, 110, 150), square(120, 120, 120)];
    const region = { id: "r", kind: "region" as const, name: "The North", outline: square(0, 0, 600) };
    const start = async () => {
      reader.traceAt.mockResolvedValue({ sizes: [found], best: found });
      reader.describe.mockImplementation((outline: Outline) => ({ kind: "forest", name: "", outline }));
      await openEditor({ step: "shapes", names: [], shapes: [region] });
      press("Draw a box");
      expect(screen.getByText(/Draw a box around the whole place/)).toBeVisible();
    };
    const drawBox = () => drag(screen.getByTestId("map-stage"), 10);

    it("traces the place inside, also on top of another shape", async () => {
      await start();
      // Dragged sideways only, so it is flat: a press or a line is no box
      drawBox();
      expect(reader.traceAt).not.toHaveBeenCalled();
      drawSquare();
      await heading("This shape");
      expect(reader.traceAt.mock.lastCall![0]).toMatchObject({ width: 200, height: 200 });
      press("Add it");
      await waitFor(async () =>
        expect((await saved()).shapes).toMatchObject([{ id: "r" }, { kind: "forest", outline: found }]),
      );
      // Dragging moves the map again
      expect(button("Draw a box")).toBeEnabled();
    });

    it("tries again with the same box", async () => {
      await start();
      drawSquare();
      await heading("This shape");
      reader.traceCloser.mockResolvedValue({ sizes: [closer], best: closer, looks: 1 });
      press("Try again");
      await screen.findByRole("button", { name: "Go back" });
      expect(reader.traceCloser.mock.lastCall![0]).toEqual(reader.traceAt.mock.lastCall![0]);
    });

    it("lets them draw another box when nothing was found, or after a cancel", async () => {
      await start();
      reader.traceAt.mockResolvedValueOnce(null);
      vi.spyOn(console, "error").mockImplementationOnce(() => {});
      drawSquare();
      expect(await screen.findByRole("alert")).toHaveTextContent("Nothing could be traced");
      reader.traceAt.mockImplementationOnce((...args) => {
        args.at(-1)("Looking at the map");
        return new Promise(() => {});
      });
      drawSquare();
      await screen.findByText("Looking at the map");
      press("Cancel");
      drawSquare();
      await heading("This shape");
    });

    it("can be left without drawing", async () => {
      await start();
      press("Cancel");
      await heading("1 shape on the map");
      drawSquare();
      expect(reader.traceAt).not.toHaveBeenCalled();
    });
  });

  it("can look at the picture once more before saving", async () => {
    await openEditor({ step: "finish", names: [] });
    expect(screen.getByTestId("preview")).toBeVisible();
    press("Show picture");
    expect(screen.queryByTestId("preview")).toBeNull();
    await heading("Your map is ready");
  });

  it("is told when there is nothing left to find", async () => {
    reader.suggest.mockResolvedValue([]);
    await openEditor({ step: "shapes", names: [] });
    expect(await screen.findByText(/Nothing else was found/)).toBeVisible();
  });

  it("can go on when the names can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reader.readNames.mockRejectedValue(new Error("offline"));
    await openEditor();
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be read");
    press("Skip names");
    await heading("Is this a forest?");
  });

  it("changes and removes a shape, and nothing is suggested again on return", async () => {
    const shape = { id: "s", kind: "forest" as const, name: "Wood", outline: square(0, 0) };
    await openEditor({ step: "shapes", names: [], shapes: [shape] });
    expect(reader.suggest).not.toHaveBeenCalled();
    press("Change Wood");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Mirkwood" } });
    press("Done");
    await waitFor(async () =>
      expect((await saved()).shapes).toEqual([{ ...shape, name: "Mirkwood" }]),
    );
    press("Change Mirkwood");
    press("Remove");
    await heading("0 shapes on the map");
    press("Undo");
    await heading("1 shape on the map");
    expect(screen.getByText("Mirkwood")).toBeVisible();
  });

  it("lights up a shape from the list and from the map", async () => {
    const shape = { id: "s", kind: "forest" as const, name: "Wood", outline: square(0, 0) };
    await openEditor({ step: "shapes", names: [], shapes: [shape] });
    const row = screen.getByRole("listitem");
    const onMap = screen.getByTestId("map-stage").querySelector("path.forest, path[class*=forest]")!;
    fireEvent.pointerEnter(row);
    expect(onMap).toHaveAttribute("data-hovered");
    fireEvent.pointerLeave(row);
    expect(onMap).not.toHaveAttribute("data-hovered");
    fireEvent.pointerEnter(onMap);
    expect(row).toHaveAttribute("data-hovered");
  });

  it("finds the map again on the page with all maps", async () => {
    await saveMap({ ...map, step: "shapes" });
    render(<MapsPage />);
    const card = (await screen.findByText("My map")).closest("li")!;
    expect(within(card).getByText("Step 2 of 3")).toBeVisible();
    expect(within(card).getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/editor?id=mine",
    );
  });
});
