"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useWork } from "@/hooks/useWork";
import {
  type Box,
  isInside,
  nameOutline,
  outlineBox,
  outlinePath,
} from "@/lib/editor/geometry";
import type { MapReader } from "@/lib/editor/mapReader";
import { keepGroups, kindsOf } from "@/lib/editor/nameKinds";
import type { TextBox } from "@/lib/editor/textBoxes";
import { useEditorStore } from "@/lib/stores/editorStore";
import {
  type EditorMap,
  type MapName,
  NAME_GROUPS,
  type NameGroup,
} from "@/types/editorMap";
import { EditorFrame } from "./EditorFrame";
import { NameBox } from "./NameBox";
import { countNames, NameGroups, type OpenGroup } from "./NameGroups";
import { groupOptions, NameRow, scrollHere } from "./NameRow";
import { PictureCrop } from "./PictureCrop";
import { Working } from "./Working";
import styles from "./editor.module.scss";

export interface StepProps {
  map: EditorMap;
  /** Address of the picture */
  picture: string;
  reader: MapReader;
}

/** NamesStep — reads the names on the map, and lets the author check them, group by group. */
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
  const [open, setOpen] = useState<OpenGroup | null>(null);
  /** The group under the mouse in the list */
  const [hovered, setHovered] = useState<OpenGroup | null>(null);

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
      style: read ? read.style : old.style,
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
  const moveTo = (group: NameGroup, moved: MapName[], what: string) =>
    void update(
      {
        names: keepGroups(names).map((n) =>
          moved.some(({ id }) => id === n.id) ? { ...n, group } : n,
        ),
      },
      `Moved ${what} to ${NAME_GROUPS[group].many.toLowerCase()}`,
    );
  const remove = ({ id, text }: MapName) => {
    show(null);
    void update(
      { names: keepGroups(names).filter((n) => n.id !== id) },
      `Removed ${text || "a name"}`,
    );
  };

  const goToShapes = (list: MapName[]) =>
    update({
      step: "shapes",
      names: keepGroups(list)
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
  const left = names.filter((n) => n.isDoubtful && !n.isFixed).length;
  const kinds = kindsOf(names);
  const isIn = (name: MapName, group: OpenGroup) =>
    group === "check" ? !!name.isDoubtful : kinds.get(name.id)!.group === group;
  const inside = open ? names.filter((n) => isIn(n, open)) : [];
  const isListed = ({ id }: MapName) => inside.some((n) => n.id === id);
  /** The group whose names stand out on the map */
  const lit = inside.length ? open : hovered;
  const showWholeMap = () => {
    show(null);
    setFocus({ x: 0, y: 0, width: map.width, height: map.height });
  };
  const openGroup = (group: OpenGroup | null) => {
    showWholeMap();
    setHovered(null);
    setOpen(group);
  };
  const moveAll = (group: NameGroup | "") => {
    const old = NAME_GROUPS[open as NameGroup].many.toLowerCase();
    showWholeMap();
    if (group) {
      setOpen(group);
      return moveTo(group, inside, old);
    }
    // The group stays open, so Undo shows it again
    void update(
      { names: keepGroups(names).filter((n) => !isListed(n)) },
      `Removed all ${old}`,
    );
  };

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
            onChange={(event) =>
              setAdded({ ...draft, text: event.target.value, isFixed: true })
            }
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
  } else if (open && inside.length) {
    const isCheck = open === "check";
    title = isCheck ? "Hard to read" : NAME_GROUPS[open].many;
    panel = (
      <Fragment key={open}>
        {isCheck ? (
          <p className={styles.note} ref={scrollHere}>
            Compare each one with the map. Fix the text, or press the cross if it
            isn&apos;t a name.
          </p>
        ) : (
          <label className={styles.field} ref={scrollHere}>
            <span>
              {inside.length === 1 ? "The name is" : `All ${inside.length} names are`}
            </span>
            <select
              className={styles.input}
              value={open}
              onChange={(event) => moveAll(event.target.value as NameGroup | "")}
            >
              {groupOptions("many")}
              <option value="">
                {inside.length === 1
                  ? "Not a name, remove it"
                  : "Not names, remove them all"}
              </option>
            </select>
          </label>
        )}
        <ul className={styles.list}>
          {inside.map((name) => (
            <NameRow
              key={name.id}
              name={name}
              group={kinds.get(name.id)!.group}
              picture={picture}
              width={map.width}
              height={map.height}
              isShown={shownId === name.id}
              canMove={isCheck || shownId === name.id}
              help={boxHelp}
              onShow={() => show(shownId === name.id ? null : name)}
              onRename={(text) => void change(name.id, text)}
              onMove={(group) => {
                // It leaves this list, unless it still has to be checked
                if (!isCheck) showWholeMap();
                moveTo(group, [name], name.text || "a name");
              }}
              onRemove={() => remove(name)}
            />
          ))}
        </ul>
        <div className={styles.actions}>
          <Button look="primary" onClick={() => openGroup(null)}>
            Back to all groups
          </Button>
        </div>
      </Fragment>
    );
  } else {
    const others = names.filter((n) => isIn(n, "other")).length;
    panel = (
      <Fragment key="groups">
        <p className={styles.note} ref={scrollHere}>
          {countNames(names.length)}
          {others > names.length / 2
            ? ". Their lettering looks much alike, so most of them are not sorted."
            : ", sorted by how they are written on your map."}
        </p>
        <NameGroups
          names={names}
          kinds={kinds}
          left={left}
          picture={picture}
          width={map.width}
          height={map.height}
          onOpen={openGroup}
          onHover={setHovered}
        />
        <div className={styles.actions}>
          <Button
            onClick={() => {
              openGroup(null);
              setAdded("draw");
            }}
          >
            Add a missing name
          </Button>
          <Button look="primary" onClick={() => void goToShapes(names)}>
            Confirm names
          </Button>
        </div>
      </Fragment>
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
          const next = pressed && pressed.id !== shownId ? pressed : null;
          show(next);
          if (next && !(open && isIn(next, open)))
            setOpen(kinds.get(next.id)!.group);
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
            data-lit={hovered && lit === hovered && isIn(name, lit) ? "" : undefined}
            data-faint={lit && !isIn(name, lit) ? "" : undefined}
            d={outlinePath(nameOutline(name))}
          />
        )),
      }}
    />
  );
}
