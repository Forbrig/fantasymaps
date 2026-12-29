import "fake-indexeddb/auto";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/page";
import { writeMapFile } from "@/lib/editor/mapFile";
import { deleteMap, listMaps, saveMap } from "@/lib/editor/mapStorage";
import type { EditorMap } from "@/types/editorMap";

const push = vi.hoisted(() => vi.fn());
const address = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(address.query),
  useRouter: () => ({ push }),
}));
vi.mock("next/dynamic", () => ({ default: () => () => <div>The open map</div> }));

const map: EditorMap = {
  id: "mine", title: "Old Harbor", book: "", picture: new Blob(["picture"], { type: "image/png" }),
  width: 1000, height: 700, step: "finish", names: [], shapes: [], skipped: [],
  isFinished: true, updatedAt: 1,
};
const row = async (title: string) => (await screen.findByText(title)).closest("li")!;
const pick = (label: string, file: Blob) =>
  fireEvent.change(screen.getByLabelText(label), {
    target: { files: [new File([file], "drawing.png", { type: file.type })] },
  });

beforeEach(async () => {
  push.mockReset();
  address.query = "";
  URL.createObjectURL = vi.fn(() => "blob:file");
  URL.revokeObjectURL = () => {};
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 1000, height: 700, close() {} })),
  );
  for (const { id } of await listMaps()) await deleteMap(id);
});

describe("the home screen", () => {
  it("offers the maps of the app, and hides My maps when there are none", async () => {
    render(<Page />);
    const links = screen.getAllByRole("link", { name: /^Open/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/?map=middle-earth",
      "/?map=westeros",
    ]);
    await act(async () => void (await listMaps()));
    expect(screen.queryByRole("heading", { name: "My maps" })).toBeNull();
  });

  it("makes way for the map when the address names one", () => {
    address.query = "map=westeros";
    render(<Page />);
    expect(screen.getByText("The open map")).toBeVisible();
    expect(screen.queryByText("Read with a map")).toBeNull();
  });

  it("goes on with an unfinished map, which can't be exported yet", async () => {
    await saveMap({ ...map, title: "Coast", step: "shapes", isFinished: false });
    render(<Page />);
    const coast = within(await row("Coast"));
    expect(coast.getByText("Step 2 of 3: Shapes")).toBeVisible();
    expect(coast.getByRole("link", { name: /Continue/ })).toHaveAttribute("href", "/editor?id=mine");
    expect(coast.queryByRole("button", { name: /Export/ })).toBeNull();
  });

  it("exports a finished map as a file", async () => {
    await saveMap(map);
    const names: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        names.push(this.download);
      });
    render(<Page />);
    const harbor = within(await row("Old Harbor"));
    expect(harbor.getByRole("link", { name: /Open/ })).toHaveAttribute("href", "/?map=mine");
    fireEvent.click(harbor.getByRole("button", { name: /Export/ }));
    await waitFor(() => expect(names).toEqual(["old-harbor.map.json"]));
    click.mockRestore();
  });

  it("deletes a map, but asks first", async () => {
    await saveMap(map);
    await saveMap({ ...map, id: "other", title: "Coast", isFinished: false });
    render(<Page />);
    const harbor = within(await row("Old Harbor"));

    fireEvent.click(harbor.getByRole("button", { name: "Delete Old Harbor" }));
    expect(harbor.getByText(/can't be undone/)).toBeVisible();
    expect(harbor.getByRole("button", { name: "Keep it" })).toHaveFocus();
    fireEvent.click(harbor.getByRole("button", { name: "Keep it" }));
    expect(harbor.getByRole("link", { name: /Open/ })).toBeVisible();
    expect(harbor.getByRole("button", { name: "Delete Old Harbor" })).toHaveFocus();
    expect(await listMaps()).toHaveLength(2);

    fireEvent.click(harbor.getByRole("button", { name: "Delete Old Harbor" }));
    fireEvent.click(harbor.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(screen.queryByText("Old Harbor")).toBeNull());
    expect(screen.getByText("Coast")).toBeVisible();
    expect((await listMaps()).map(({ id }) => id)).toEqual(["other"]);
  });

  it("says when a map could not be deleted", async () => {
    await saveMap(map);
    render(<Page />);
    const harbor = within(await row("Old Harbor"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const remove = vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new Error("blocked");
    });
    fireEvent.click(harbor.getByRole("button", { name: "Delete Old Harbor" }));
    fireEvent.click(harbor.getByRole("button", { name: "Yes, delete" }));
    expect(await harbor.findByRole("alert")).toHaveTextContent("could not be deleted");
    remove.mockRestore();
    log.mockRestore();
    expect(await listMaps()).toHaveLength(1);
  });

  it("imports a map next to the one that is already there", async () => {
    await saveMap(map);
    render(<Page />);
    await row("Old Harbor");
    pick("Map file", await writeMapFile(map));
    expect(await screen.findByText(/was added to My maps/)).toBeVisible();
    await waitFor(() =>
      expect(screen.getAllByText("Old Harbor")).toHaveLength(2),
    );
    expect(await listMaps()).toHaveLength(2);
  });

  it("says when a file isn't a map, and saves nothing", async () => {
    render(<Page />);
    pick("Map file", new Blob(["hello"]));
    expect(await screen.findByRole("alert")).toHaveTextContent("isn't a Fantasy Maps map");
    expect(await listMaps()).toHaveLength(0);
  });

  it("starts a map from a picture", async () => {
    render(<Page />);
    pick("Picture of your map", new Blob(["picture"], { type: "image/png" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [saved] = await listMaps();
    expect(saved.title).toBe("drawing");
    expect(push).toHaveBeenCalledWith(`/editor?id=${saved.id}`);
  });
});
