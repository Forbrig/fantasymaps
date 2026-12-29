"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import iconButton from "@/components/ui/IconButton.module.scss";
import { useWork } from "@/hooks/useWork";
import {
  type Box,
  isInside,
  nameOutline,
  outlineBox,
  outlinePath,
} from "@/lib/editor/geometry";
import type { MapReader } from "@/lib/editor/mapReader";
import type { TextBox } from "@/lib/editor/textBoxes";
import { useEditorStore } from "@/lib/stores/editorStore";
import type { EditorMap, MapName } from "@/types/editorMap";
import { EditorFrame } from "./EditorFrame";
import { EyeButton } from "./EyeButton";
import { NameBox } from "./NameBox";
import { PictureCrop } from "./PictureCrop";
import { Working } from "./Working";
import styles from "./editor.module.scss";

export interface StepProps {
  map: EditorMap;
  /** Address of the picture */
  picture: string;
  reader: MapReader;
}

const scrollHere = (element: HTMLElement | null) =>
  element?.scrollIntoView?.({ block: "center" });

/** NamesStep — reads the names on the map, and lets the author check them. */
export function NamesStep({ map, picture, reader }: StepProps) {
  const update = useEditorStore((s) => s.update);
  const { work, isBusy, run, cancel } = useWork();
  const [found, setFound] = useState<MapName[]>([]);
  const [shownId, setShownId] = useState<string | null>(null);
  /** The view goes to a name when it is picked, and stays while its box changes */
  const [focus, setFocus] = useState<Box | null>(null);
  /** The box the author is changing, until it is read again */
  const [moved, setMoved] = useState<{ id: string; box: TextBox } | null>(null);
  /** A name being added: "draw" until the author drew a box around it */
  const [added, setAdded] = useState<MapName | "draw" | null>(null);

  const inPlace = (name: MapName) =>
    moved?.id === name.id ? { ...name, ...moved.box } : name;
  const names = (map.names ?? found).map(inPlace);
  const isUnread = !map.names;

  const read = useCallback(async () => {
    const result = await run(
      (onStatus) => reader.readNames(onStatus, setFound),
      "The names could not be read. Check your connection, or go on without them.",
    );
    if (result) await update({ names: result });
  }, [reader, run, update]);

  useEffect(() => {
    if (isUnread) void read();
  }, [isUnread, read]);

  const show = (name: MapName | null) => {
    setShownId(name?.id ?? null);
    setFocus(name && outlineBox(nameOutline(name)));
    // What went wrong with another name doesn't matter anymore
    if (work?.error) cancel();
  };

  const readBox = (box: TextBox) =>
    run(async (onStatus) => {
      const result = await reader.readNameIn(box, onStatus);
      if (!result) throw new Error("No text in the box");
      return result;
    }, "Nothing could be read in this box. You can type the name.");

  /** Reads a name again, only inside the box that the author made */
  const readAgain = async (name: MapName, box: TextBox) => {
    setMoved({ id: name.id, box });
    const read = await readBox(box);
    setMoved(null);
    const fix = (old: MapName): MapName => ({
      ...old,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      // Text that runs down can turn out to run up
      angle:
        read && Math.cos(read.angle - box.angle) < 0
          ? box.angle + Math.PI
          : box.angle,
      text: read?.text ?? old.text,
      isFixed: old.isFixed || (!!read && !read.isDoubtful),
    });
    if (draft) return setAdded((now) => (now && now !== "draw" ? fix(now) : now));
    // The list can have changed while this was read
    const list = useEditorStore.getState().map?.names;
    if (list?.some((n) => n.id === name.id))
      await update(
        { names: list.map((n) => (n.id === name.id ? fix(n) : n)) },
        `Changed the box of ${name.text || "a name"}`,
      );
  };

  const change = (id: string, text: string) =>
    update({
      names: names.map((n) => (n.id === id ? { ...n, text, isFixed: true } : n)),
    });
  const remove = ({ id, text }: MapName) => {
    show(null);
    void update(
      { names: names.filter((n) => n.id !== id) },
      `Removed ${text || "a name"}`,
    );
  };

  const goToShapes = (list: MapName[]) =>
    update({
      step: "shapes",
      names: list
        .filter((n) => n.text.trim())
        .map((n) => ({ ...n, text: n.text.trim(), isDoubtful: false })),
    });

  const addIn = async ({ x, y, width, height }: Box) => {
    const drawn = { x: x + width / 2, y: y + height / 2, width, height, angle: 0 };
    // On a phone the box can be tiny, so move in to see it well
    setFocus(outlineBox(nameOutline(drawn)));
    const read = await readBox(drawn);
    const name = read ?? { id: crypto.randomUUID(), text: "", ...drawn };
    // They may have cancelled while it was read
    setAdded((now) => (now === "draw" ? name : now));
  };
  const stopAdding = () => {
    cancel();
    setAdded(null);
    setFocus(null);
  };

  const draft = added && added !== "draw" ? inPlace(added) : null;
  const shown = draft ?? names.find((n) => n.id === shownId);
  const doubtful = names.filter((n) => n.isDoubtful);
  const fine = names.filter((n) => !n.isDoubtful);
  const left = doubtful.filter((n) => !n.isFixed).length;

  const boxHelp = work ? (
    <Working work={work} />
  ) : (
    <p className={styles.hint}>
      {shown?.text
        ? "Not the whole name, or two in one? Fit the box around one name."
        : "Fit the box around the name."}{" "}
      Drag the dots to resize it, and the round arrow to turn it. It is read
      again when you let go.
    </p>
  );

  const row = (name: MapName) => (
    <li
      key={name.id}
      className={styles.row}
      ref={shownId === name.id ? scrollHere : undefined}
    >
      <EyeButton
        name={name.text || "this name"}
        isOn={shownId === name.id}
        onClick={() => show(shownId === name.id ? null : name)}
      />
      <div className={styles.rowText}>
        <PictureCrop
          picture={picture}
          width={map.width}
          height={map.height}
          name={name}
        />
        <input
          className={styles.input}
          value={name.text}
          aria-label="Name"
          onChange={(event) => void change(name.id, event.target.value)}
        />
        {shownId === name.id && boxHelp}
      </div>
      <button
        type="button"
        className={iconButton.root}
        aria-label={`Remove ${name.text}`}
        title="Not a name"
        onClick={() => remove(name)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </li>
  );

  let title = "Check the names";
  let panel;
  if (isUnread) {
    title = "Reading the names";
    panel = (
      <>
        <p className={styles.note}>
          The names written on your map are read first. You can fix them after.
        </p>
        {work && <Working work={work} onRetry={read} />}
        <div className={styles.actions}>
          <Button
            onClick={() => {
              cancel();
              void goToShapes([]);
            }}
          >
            Skip names
          </Button>
        </div>
      </>
    );
  } else if (draft) {
    title = "Add a name";
    panel = (
      <form
        className={styles.list}
        style={{ gap: "var(--space-lg)" }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!draft.text.trim()) return;
          void update({ names: [...names, { ...draft, isDoubtful: false }] });
          stopAdding();
        }}
      >
        <PictureCrop
          picture={picture}
          width={map.width}
          height={map.height}
          name={draft}
        />
        {boxHelp}
        <label className={styles.field}>
          <span>{draft.text ? "Is this right?" : "What is written here?"}</span>
          <input
            className={styles.input}
            value={draft.text}
            // Without text the box may need a change first, and a phone would cover it with the keyboard
            autoFocus={!!draft.text}
            onChange={(event) => setAdded({ ...draft, text: event.target.value })}
          />
        </label>
        <div className={styles.actions}>
          <Button onClick={stopAdding}>Cancel</Button>
          <Button look="primary" type="submit" disabled={!draft.text.trim() || isBusy}>
            Confirm
          </Button>
        </div>
      </form>
    );
  } else if (added === "draw") {
    title = "Add a name";
    panel = (
      <>
        <p className={styles.note}>
          Draw a box around the name on the map. Only what is inside it is read.
        </p>
        <p className={styles.hint}>
          Zoom in when the name is small. To move the map, hold the scroll wheel and
          drag, or use two fingers.
        </p>
        {work && <Working work={work} />}
        <div className={styles.actions}>
          <Button onClick={stopAdding}>Cancel</Button>
        </div>
      </>
    );
  } else if (!names.length) {
    title = "No names on this map";
    panel = (
      <>
        <p className={styles.note}>
          That is fine. You can name the shapes in the next step.
        </p>
        <div className={styles.actions}>
          <Button onClick={() => setAdded("draw")}>Add a name by hand</Button>
          <Button look="primary" onClick={() => void goToShapes([])}>
            Go to Shapes
          </Button>
        </div>
      </>
    );
  } else {
    panel = (
      <>
        <p className={styles.note}>
          {left
            ? `${left} of ${names.length} names were hard to read. Compare them with the map.`
            : `${names.length} names. Press one on the map to check it.`}
        </p>
        {doubtful.length > 0 && (
          <ul className={styles.list}>{doubtful.map(row)}</ul>
        )}
        {fine.length > 0 && (
          <details
            className={styles.more}
            open={fine.some((n) => n.id === shownId) || undefined}
          >
            <summary>
              {fine.length} {fine.length === 1 ? "name was" : "names were"} easy to read
            </summary>
            <ul className={styles.list}>{fine.map(row)}</ul>
          </details>
        )}
        <div className={styles.actions}>
          <Button
            onClick={() => {
              show(null);
              setAdded("draw");
            }}
          >
            Add a missing name
          </Button>
          <Button look="primary" onClick={() => void goToShapes(names)}>
            Confirm names
          </Button>
        </div>
      </>
    );
  }

  const area = shown && nameOutline(shown);
  return (
    <EditorFrame
      map={map}
      picture={picture}
      title={title}
      panel={panel}
      stage={{
        focus,
        spotlight: area,
        onPress: (point) => {
          if (added) return;
          // Pressing a name on the map shows it in the list
          const pressed = names.find((n) => isInside(point, nameOutline(n)));
          show(pressed && pressed.id !== shownId ? pressed : null);
        },
        onBox: added === "draw" && !isBusy ? (box) => void addIn(box) : undefined,
        cover:
          shown && !isUnread && !isBusy
            ? (view) => (
                <NameBox
                  key={shown.id}
                  box={shown}
                  map={map}
                  view={view}
                  onChange={(box) => setMoved({ id: shown.id, box })}
                  onDone={(box) => void readAgain(shown, box)}
                />
              )
            : undefined,
        children: names.map((name) => (
          <path
            key={name.id}
            className={
              name.isDoubtful && !name.isFixed
                ? styles.doubtfulName
                : styles.name
            }
            d={outlinePath(nameOutline(name))}
          />
        )),
      }}
    />
  );
}
