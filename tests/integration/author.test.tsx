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
  readNameAt: vi.fn(),
  suggest: vi.fn(),
  traceAt: vi.fn(),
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
  id: text, text, x: 150, y: 150, width: 60, height: 20, angle: 0, isDoubtful,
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
const heading = (text: string) => screen.findByRole("heading", { name: text });
const saved = async () => (await loadMap("mine"))!;

beforeEach(async () => {
  vi.resetAllMocks();
  URL.createObjectURL = () => "blob:picture";
  URL.revokeObjectURL = () => {};
  reader.readNames.mockResolvedValue([name("Old Forest"), name("Bre", true)]);
  reader.suggest.mockResolvedValue(suggestions);
  const { MapReader } = await import("@/lib/editor/mapReader");
  vi.mocked(MapReader).mockImplementation(function () {
    return reader as never;
  });
  for (const { id } of await listMaps()) await deleteMap(id);
});

describe("an author", () => {
  it("goes from a drawing to a finished map", async () => {
    await openEditor();

    await heading("Check the names");
    expect(screen.getByText(/1 of 2 names were hard to read/)).toBeVisible();
    fireEvent.change(screen.getByDisplayValue("Bre"), { target: { value: "Bree" } });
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
    press("Remove Bree");
    await heading("No names on this map");
    press("Undo");
    expect(await screen.findByDisplayValue("Bree")).toBeVisible();
    expect((await saved()).names).toHaveLength(1);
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
    reader.traceAt.mockResolvedValue([small, large]);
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
