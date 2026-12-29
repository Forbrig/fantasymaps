"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import iconButton from "@/components/ui/IconButton.module.scss";
import { useWork } from "@/hooks/useWork";
import {
  isInside,
  nameOutline,
  outlineBox,
  outlinePath,
} from "@/lib/editor/geometry";
import type { MapReader } from "@/lib/editor/mapReader";
import { useEditorStore } from "@/lib/stores/editorStore";
import type { EditorMap, MapName, Point } from "@/types/editorMap";
import { EditorFrame } from "./EditorFrame";
import { EyeButton } from "./EyeButton";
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
  /** A name being added: "pick" until the author presses the map */
  const [added, setAdded] = useState<MapName | "pick" | null>(null);

  const names = map.names ?? found;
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

  const change = (id: string, text: string) =>
    update({ names: names.map((n) => (n.id === id ? { ...n, text, isDoubtful: false } : n)) });
  const remove = ({ id, text }: MapName) => {
    setShownId(null);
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

  const addAt = async (point: Point) => {
    const name = await run(
      (onStatus) => reader.readNameAt(point, onStatus),
      "This spot could not be read.",
    );
    // When nothing is read there, the author types it
    const size = Math.max(map.width, map.height) / 100;
    const [x, y] = point;
    setAdded(
      name ?? {
        id: crypto.randomUUID(),
        text: "",
        x,
        y,
        width: size * 6,
        height: size,
        angle: 0,
      },
    );
  };
  const stopAdding = () => {
    cancel();
    setAdded(null);
  };

  const draft = added === "pick" ? null : added;
  const shown = draft ?? names.find((n) => n.id === shownId);
  // A name stays in its place in the list while it is being corrected
  const [seen] = useState(() => new Set<string>());
  useMemo(() => names.forEach((n) => n.isDoubtful && seen.add(n.id)), [names, seen]);
  const doubtful = names.filter((n) => seen.has(n.id));
  const fine = names.filter((n) => !seen.has(n.id));
  const left = names.filter((n) => n.isDoubtful).length;

  const row = (name: MapName) => (
    <li
      key={name.id}
      className={styles.row}
      ref={shownId === name.id ? scrollHere : undefined}
    >
      <EyeButton
        name={name.text || "this name"}
        isOn={shownId === name.id}
        onClick={() => setShownId(shownId === name.id ? null : name.id)}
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
          setAdded(null);
        }}
      >
        <PictureCrop
          picture={picture}
          width={map.width}
          height={map.height}
          name={draft}
        />
        <label className={styles.field}>
          <span>{draft.text ? "Is this right?" : "What is written here?"}</span>
          <input
            className={styles.input}
            value={draft.text}
            autoFocus
            onChange={(event) => setAdded({ ...draft, text: event.target.value })}
          />
        </label>
        <div className={styles.actions}>
          <Button onClick={stopAdding}>Cancel</Button>
          <Button look="primary" type="submit" disabled={!draft.text.trim()}>
            Confirm
          </Button>
        </div>
      </form>
    );
  } else if (added === "pick") {
    title = "Add a name";
    panel = (
      <>
        <p className={styles.note}>Press the name on the map.</p>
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
          <Button onClick={() => setAdded("pick")}>Add a name by hand</Button>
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
              setShownId(null);
              setAdded("pick");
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
        focus: area && outlineBox(area),
        spotlight: area,
        onPress: (point) => {
          if (added === "pick" && !isBusy) return void addAt(point);
          if (added) return;
          // Pressing a name on the map shows it in the list
          const pressed = names.find((n) => isInside(point, nameOutline(n)));
          setShownId(pressed && pressed.id !== shownId ? pressed.id : null);
        },
        children: names.map((name) => (
          <path
            key={name.id}
            className={name.isDoubtful ? styles.doubtfulName : styles.name}
            d={outlinePath(nameOutline(name))}
          />
        )),
      }}
    />
  );
}
