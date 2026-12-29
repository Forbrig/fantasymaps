"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useWork } from "@/hooks/useWork";
import {
  isInside,
  labelPoint,
  outlineArea,
  outlineBox,
  outlinePath,
} from "@/lib/editor/geometry";
import { BATCH, type Suggestion } from "@/lib/editor/mapReader";
import { useEditorStore } from "@/lib/stores/editorStore";
import {
  type EditorMap,
  type MapShape,
  type Outline,
  type Point,
  SHAPE_KINDS,
} from "@/types/editorMap";
import { EditorFrame } from "./EditorFrame";
import { type Edge, EdgeTools, newEdge } from "./EdgeTools";
import { EyeButton } from "./EyeButton";
import type { StepProps } from "./NamesStep";
import { ShapeDetails, type ShapeDraft, ShapeForm } from "./ShapeForm";
import { Working } from "./Working";
import styles from "./editor.module.scss";

/** The shape the author is looking at now */
type Draft = ShapeDraft &
  (
    | { from: "suggestion" }
    /** Other guesses for the spot that was pressed, from small to big */
    | { from: "press"; guesses: Outline[] }
    | { from: "map"; id: string }
  );

const QUESTIONS = {
  water: "Is this water?",
  forest: "Is this a forest?",
  mountains: "Are these mountains?",
  region: "Is this a region?",
};

const toShape = ({ kind, name, outline }: ShapeDraft): MapShape => ({
  id: crypto.randomUUID(),
  kind,
  name: name.trim(),
  outline,
});

/** How everything was before the author answered a suggestion */
interface Past {
  draft: Draft;
  waiting: Suggestion[];
  shapes: MapShape[];
  skipped: Outline[];
}

const isStarted = (map: EditorMap) => map.shapes.length + map.skipped.length > 0;

/** ShapesStep — suggests shapes a few at a time. The author approves, fixes or skips each one. */
export function ShapesStep({ map, picture, reader }: StepProps) {
  const update = useEditorStore((s) => s.update);
  const { work, isBusy, run, cancel } = useWork();
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Earlier suggestions of this round, to go back to */
  const [past, setPast] = useState<Past[]>([]);
  /** Suggestions still to check after the current one */
  const [waiting, setWaiting] = useState<Suggestion[]>([]);
  const [batchSize, setBatchSize] = useState(0);
  const [edge, setEdge] = useState<Edge | null>(null);
  /** The shape under the mouse, on the map or in the list */
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  /** Show the whole map, after a round of suggestions */
  const [isOverview, setIsOverview] = useState(false);
  const [isNothingLeft, setIsNothingLeft] = useState(false);

  const { shapes } = map;
  const names = map.names ?? [];

  const showSuggestions = useCallback((list: Suggestion[]) => {
    const [first, ...rest] = list;
    setDraft(first ? { ...first, from: "suggestion" } : null);
    setIsOverview(!first);
    setWaiting(rest);
  }, []);

  const findMore = useCallback(async () => {
    setShownId(null);
    // Read the map from the store, because it may just have changed
    const now = useEditorStore.getState().map!;
    const found = await run(
      (onStatus) =>
        reader.suggest({ ...now, names: now.names ?? [] }, onStatus),
      "Something went wrong while looking for shapes.",
    );
    if (!found) return;
    setBatchSize(found.length);
    setPast([]);
    setIsNothingLeft(!found.length);
    showSuggestions(found);
  }, [reader, run, showSuggestions]);

  // The first shapes come without asking
  const isNew = !isStarted(map);
  const [shouldStart] = useState(isNew);
  useEffect(() => {
    if (shouldStart) void findMore();
  }, [shouldStart, findMore]);

  const remember = () =>
    setPast([...past, { draft: draft!, waiting, shapes, skipped: map.skipped }]);
  const goBack = () => {
    const last = past.at(-1);
    if (!last) return;
    void update({ shapes: last.shapes, skipped: last.skipped });
    setDraft(last.draft);
    setWaiting(last.waiting);
    setPast(past.slice(0, -1));
    setIsOverview(false);
  };

  const approve = () => {
    if (!draft) return;
    const shape = toShape(draft);
    if (draft.from === "map") {
      const { id } = draft;
      void update({
        shapes: shapes.map((s) => (s.id === id ? { ...shape, id } : s)),
      });
      setDraft(null);
    } else {
      void update({ shapes: [...shapes, shape] });
      if (draft.from === "suggestion") {
        remember();
        showSuggestions(waiting);
      } else setDraft(null);
    }
  };
  const approveAll = () => {
    remember();
    void update({ shapes: [...shapes, ...[draft!, ...waiting].map(toShape)] });
    showSuggestions([]);
  };
  const skip = () => {
    remember();
    void update({ skipped: [...map.skipped, draft!.outline] });
    showSuggestions(waiting);
  };
  const remove = (id: string, name: string) => {
    void update(
      { shapes: shapes.filter((s) => s.id !== id) },
      `Removed ${name || "a shape"}`,
    );
    setDraft(null);
  };

  const press = async (point: Point) => {
    setShownId(null);
    setIsOverview(false);
    // The smallest one wins, because a forest can lie inside a region
    const [existing] = shapes
      .filter((s) => isInside(point, s.outline))
      .sort((a, b) => outlineArea(a.outline) - outlineArea(b.outline));
    if (existing) return setDraft({ ...existing, from: "map" });

    const guesses = await run(
      (onStatus) => reader.traceAt(point, names, onStatus),
      "This spot could not be traced.",
    );
    if (!guesses?.length) return;
    // The middle guess fits most often
    const outline = guesses[Math.floor((guesses.length - 1) / 2)];
    setDraft({
      ...reader.describe(outline, { ...map, names }),
      from: "press",
      guesses,
    });
  };

  const drawByHand = () => {
    setShownId(null);
    setEdge(newEdge(null));
  };
  const confirmEdge = (outline: Outline) => {
    setEdge(null);
    setDraft(
      draft
        ? // The other sizes would throw the painting away
          { ...draft, outline, ...(draft.from === "press" && { guesses: [] }) }
        : {
            ...reader.describe(outline, { ...map, names }),
            from: "press",
            guesses: [],
          },
    );
  };

  const hover = (id: string) => ({
    onPointerEnter: () => setHoveredId(id),
    onPointerLeave: () => setHoveredId(null),
  });

  let title: string;
  let panel;
  if (edge) {
    title = draft ? "Fix the edge" : "Draw a shape";
    panel = (
      <>
        <p className={styles.note}>
          {draft
            ? "Paint over the map to add to the shape, or to remove from it."
            : "Paint over the place on the map."}
        </p>
        <p className={styles.hint}>
          Zoom in for a finer brush. To move the map, hold the scroll wheel and
          drag, or use two fingers.
        </p>
      </>
    );
  } else if (isBusy) {
    title = "Finding shapes";
    panel = (
      <>
        <Working work={work!} />
        <div className={styles.actions}>
          <Button onClick={cancel}>Cancel</Button>
        </div>
      </>
    );
  } else if (draft) {
    const change = (changes: Partial<ShapeDraft>) =>
      setDraft({ ...draft, ...changes });
    const number = batchSize - waiting.length;
    title = draft.from === "suggestion" ? QUESTIONS[draft.kind] : "This shape";
    panel = (
      <>
        {draft.from === "suggestion" && (
          <div className={styles.field}>
            <div className={styles.progress}>
              <span>
                Suggestion {number} of {batchSize}
              </span>
              {past.length > 0 && (
                <Button look="quiet" onClick={goBack}>
                  Go back
                </Button>
              )}
            </div>
            <div className={styles.count} aria-hidden="true">
              {Array.from({ length: batchSize }, (_, i) => (
                <i
                  key={i}
                  className={styles.dot}
                  data-done={i < number ? "" : undefined}
                />
              ))}
            </div>
          </div>
        )}
        <ShapeForm
          shape={draft}
          onChange={change}
          names={names}
          others={
            draft.from === "map" ? shapes.filter((s) => s.id !== draft.id) : shapes
          }
        />
        <details
          key={draft.from}
          className={styles.more}
          open={draft.from !== "suggestion"}
        >
          <summary>Change it</summary>
          <div className={styles.details}>
            <ShapeDetails shape={draft} onChange={change} names={names} />
            {draft.from === "press" && draft.guesses.length > 1 && (
              <div
                className={styles.choices}
                role="group"
                aria-label="How much of the map"
              >
                {draft.guesses.map((outline, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={outline === draft.outline}
                    onClick={() => change({ outline })}
                  >
                    {["Small", "Medium", "Large"].at(
                      draft.guesses.length === 2 ? i * 2 : i,
                    )}
                  </button>
                ))}
              </div>
            )}
            <Button onClick={() => setEdge(newEdge(draft.outline))}>
              Fix the edge
            </Button>
          </div>
        </details>
        <div className={styles.actions}>
          {draft.from === "suggestion" && <Button onClick={skip}>No, skip</Button>}
          {draft.from === "press" && (
            <Button onClick={() => setDraft(null)}>Cancel</Button>
          )}
          {draft.from === "map" && (
            <Button onClick={() => remove(draft.id, draft.name)}>Remove</Button>
          )}
          <Button look="primary" onClick={approve}>
            {draft.from === "map"
              ? "Done"
              : draft.from === "press"
                ? "Add it"
                : "Yes, add it"}
          </Button>
          {draft.from === "suggestion" && waiting.length > 0 && (
            <Button look="quiet" onClick={approveAll}>
              Add all {waiting.length + 1}
            </Button>
          )}
        </div>
      </>
    );
  } else {
    title =
      shapes.length === 1
        ? "1 shape on the map"
        : `${shapes.length} shapes on the map`;
    panel = (
      <>
        {work && <Working work={work} />}
        <p className={styles.note}>
          {isNothingLeft
            ? "Nothing else was found. Press a place on the map to add it yourself."
            : "Look for more, or press a place on the map to add or change it."}
        </p>
        {past.length > 0 && isOverview && (
          <Button look="quiet" onClick={goBack}>
            Go back to the last suggestion
          </Button>
        )}
        {shapes.length > 0 && (
          <ul className={styles.list}>
            {shapes.map((shape) => (
              <li
                key={shape.id}
                className={styles.row}
                data-hovered={hoveredId === shape.id ? "" : undefined}
                {...hover(shape.id)}
              >
                <EyeButton
                  name={shape.name || "this shape"}
                  isOn={shownId === shape.id}
                  onClick={() =>
                    setShownId(shownId === shape.id ? null : shape.id)
                  }
                />
                <div className={styles.rowText}>
                  <strong>{shape.name || "No name yet"}</strong>
                  <span className={styles.hint}>{SHAPE_KINDS[shape.kind]}</span>
                </div>
                <Button
                  look="quiet"
                  aria-label={`Change ${shape.name || "this shape"}`}
                  onClick={() => {
                    setShownId(null);
                    setDraft({ ...shape, from: "map" });
                  }}
                >
                  Change
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.actions}>
          <Button onClick={() => void findMore()}>Find {BATCH} more</Button>
          <Button look="primary" onClick={() => void update({ step: "finish" })}>
            Go to Finish
          </Button>
          <Button look="quiet" onClick={drawByHand}>
            Draw one by hand
          </Button>
        </div>
      </>
    );
  }

  const shown = shapes.find((s) => s.id === shownId)?.outline;
  const current = edge ? edge.outline : draft?.outline;
  const area = shown ?? draft?.outline;
  const isListOpen = !draft && !edge && !isBusy;
  const hovered = isListOpen
    ? shapes.find((s) => s.id === hoveredId)
    : undefined;
  const wholeMap = { x: 0, y: 0, width: map.width, height: map.height };
  const hiddenId = draft?.from === "map" ? draft.id : null;

  return (
    <EditorFrame
      map={map}
      picture={picture}
      title={title}
      panel={panel}
      toolbar={
        edge && (
          <EdgeTools
            edge={edge}
            onChange={setEdge}
            onConfirm={confirmEdge}
            onCancel={() => setEdge(null)}
          />
        )
      }
      stage={{
        // While painting, only the author moves the view
        focus: edge
          ? undefined
          : area
            ? outlineBox(area)
            : isOverview
              ? wholeMap
              : undefined,
        spotlight: shown,
        label: hovered && {
          text: hovered.name || SHAPE_KINDS[hovered.kind],
          at: labelPoint(hovered.outline),
        },
        brush: edge && {
          tool: edge.tool,
          size: edge.size,
          outline: edge.outline,
          onChange: (outline) =>
            setEdge({
              ...edge,
              outline,
              before: [...edge.before, edge.outline],
            }),
        },
        onPress: (point) => {
          if (!isBusy && !draft) void press(point);
        },
        children: (
          <>
            {/* The small ones on top, so the mouse can reach them */}
            {shapes
              .filter((s) => s.id !== hiddenId)
              .sort((a, b) => outlineArea(b.outline) - outlineArea(a.outline))
              .map((shape) => (
                <path
                  key={shape.id}
                  className={styles[shape.kind]}
                  data-hovered={hovered === shape ? "" : undefined}
                  {...(isListOpen && hover(shape.id))}
                  d={outlinePath(shape.outline)}
                />
              ))}
            {current && (
              <path className={styles.current} d={outlinePath(current)} />
            )}
          </>
        ),
      }}
    />
  );
}
