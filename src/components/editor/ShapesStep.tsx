"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useWork } from "@/hooks/useWork";
import { isInside, outlineArea, outlineBox, outlinePath } from "@/lib/editor/geometry";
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
import { type ShapeDraft, ShapeForm } from "./ShapeForm";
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

const toShape = ({ kind, name, outline }: ShapeDraft): MapShape => ({
  id: crypto.randomUUID(),
  kind,
  name: name.trim(),
  outline,
});

const isStarted = (map: EditorMap) => map.shapes.length + map.skipped.length > 0;

/** ShapesStep — suggests shapes a few at a time. The author approves, fixes or skips each one. */
export function ShapesStep({ map, picture, reader }: StepProps) {
  const update = useEditorStore((s) => s.update);
  const { work, isBusy, run, cancel } = useWork();
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Suggestions still to check after the current one */
  const [waiting, setWaiting] = useState<Suggestion[]>([]);
  const [batchSize, setBatchSize] = useState(0);
  const [edge, setEdge] = useState<Edge | null>(null);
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
    setIsNothingLeft(!found.length);
    showSuggestions(found);
  }, [reader, run, showSuggestions]);

  // The first shapes come without asking
  const isNew = !isStarted(map);
  const [shouldStart] = useState(isNew);
  useEffect(() => {
    if (shouldStart) void findMore();
  }, [shouldStart, findMore]);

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
      if (draft.from === "suggestion") showSuggestions(waiting);
      else setDraft(null);
    }
  };
  const approveAll = () => {
    void update({ shapes: [...shapes, ...[draft!, ...waiting].map(toShape)] });
    showSuggestions([]);
  };
  const skip = () => {
    void update({ skipped: [...map.skipped, draft!.outline] });
    showSuggestions(waiting);
  };
  const remove = (id: string) => {
    void update({ shapes: shapes.filter((s) => s.id !== id) });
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
        ? { ...draft, outline }
        : {
            ...reader.describe(outline, { ...map, names }),
            from: "press",
            guesses: [],
          },
    );
  };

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
          Zoom in for a finer brush. To move the map, use two fingers or the
          scroll wheel.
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
    const number = batchSize - waiting.length;
    title = draft.from === "suggestion" ? "Check the shapes" : "This shape";
    panel = (
      <>
        {draft.from === "suggestion" && (
          <div className={styles.field}>
            <span>
              Suggestion {number} of {batchSize}
            </span>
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
          onChange={(changes) => setDraft({ ...draft, ...changes })}
          names={names}
          others={
            draft.from === "map" ? shapes.filter((s) => s.id !== draft.id) : shapes
          }
        />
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
                onClick={() =>
                  setDraft({
                    ...draft,
                    ...reader.describe(outline, { ...map, names }),
                  })
                }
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
        <div className={styles.actions}>
          {draft.from === "suggestion" && <Button onClick={skip}>Skip</Button>}
          {draft.from === "press" && (
            <Button onClick={() => setDraft(null)}>Cancel</Button>
          )}
          {draft.from === "map" && (
            <Button onClick={() => remove(draft.id)}>Remove</Button>
          )}
          <Button look="primary" onClick={approve}>
            {draft.from === "map" ? "Done" : "Approve"}
          </Button>
          {draft.from === "suggestion" && waiting.length > 0 && (
            <Button look="quiet" onClick={approveAll}>
              Approve all {waiting.length + 1}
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
        {shapes.length > 0 && (
          <ul className={styles.list}>
            {shapes.map((shape) => (
              <li key={shape.id} className={styles.row}>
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
          <Button onClick={drawByHand}>Draw one by hand</Button>
          <Button onClick={() => void findMore()}>Find {BATCH} more</Button>
          <Button look="primary" onClick={() => void update({ step: "finish" })}>
            Go to Finish
          </Button>
        </div>
      </>
    );
  }

  const shown = shapes.find((s) => s.id === shownId)?.outline;
  const current = edge ? edge.outline : draft?.outline;
  const area = shown ?? draft?.outline;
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
            {shapes
              .filter((s) => s.id !== hiddenId)
              .map((shape) => (
                <path
                  key={shape.id}
                  className={styles[shape.kind]}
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
