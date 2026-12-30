"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useWork } from "@/hooks/useWork";
import {
  type Box,
  isInside,
  labelPoint,
  outlineArea,
  outlineBox,
  outlinePath,
} from "@/lib/editor/geometry";
import { BATCH, type Place, type Suggestion, type Traced } from "@/lib/editor/mapReader";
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
import type { StepProps } from "./NamesStep";
import { Progress } from "./Progress";
import { ShapeDetails, type ShapeDraft, ShapeForm } from "./ShapeForm";
import { ShapeList } from "./ShapeList";
import { TraceChoice } from "./TraceChoice";
import { Working } from "./Working";
import styles from "./editor.module.scss";

/** A place that the author pressed or drew a box around, and what came out of it */
interface Trace {
  place: Place;
  sizes: Outline[];
  /** How many closer looks there were */
  looks: number;
  /** Set when a closer look found nothing new */
  isDone?: boolean;
  /** How the shape was before the last try */
  before: { outline: Outline; sizes: Outline[] }[];
}

/** The shape the author is looking at now */
type Draft = ShapeDraft &
  (
    | { from: "suggestion" }
    | { from: "press"; trace?: Trace }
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
  at: number;
  shapes: MapShape[];
  skipped: Outline[];
}

const isStarted = (map: EditorMap) => map.shapes.length + map.skipped.length > 0;

/** ShapesStep — suggests shapes a few at a time. The author approves, fixes or skips each one. */
export function ShapesStep({ map, picture, reader }: StepProps) {
  const update = useEditorStore((s) => s.update);
  const { work, isBusy, run, cancel } = useWork();
  const [draft, setDraft] = useState<Draft | null>(null);
  /** The last suggestions, and which one is next */
  const [round, setRound] = useState<Suggestion[] | null>(null);
  const [at, setAt] = useState(0);
  const [past, setPast] = useState<Past[]>([]);
  const [edge, setEdge] = useState<Edge | null>(null);
  /** The author is drawing a box around a place */
  const [isBoxing, setIsBoxing] = useState(false);
  /** The shape under the mouse, on the map or in the list */
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);

  const { shapes } = map;
  const names = map.names ?? [];

  const showSuggestion = useCallback((list: Suggestion[], next: number) => {
    setRound(list);
    setAt(next);
    setDraft(list[next] ? { ...list[next], from: "suggestion" } : null);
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
    setPast([]);
    showSuggestion(found, 0);
  }, [reader, run, showSuggestion]);

  // The first shapes come without asking
  const isNew = !isStarted(map);
  const [shouldStart] = useState(isNew);
  useEffect(() => {
    if (shouldStart) void findMore();
  }, [shouldStart, findMore]);

  /** Saves the answer to a suggestion, and goes to the next one */
  const answer = (changes: Partial<EditorMap>, next = at + 1) => {
    setPast([...past, { at, shapes, skipped: map.skipped }]);
    void update(changes);
    // With the author's changes, in case they come back to it
    showSuggestion(round!.with(at, draft!), next);
  };
  const goBack = () => {
    const { at: last, ...before } = past.at(-1)!;
    void update(before);
    showSuggestion(round!, last);
    setPast(past.slice(0, -1));
  };
  const addAll = () => {
    const rest = [draft!, ...round!.slice(at + 1)].map(toShape);
    answer({ shapes: [...shapes, ...rest] }, round!.length);
  };
  const skip = () => answer({ skipped: [...map.skipped, draft!.outline] });
  const add = () => {
    const changes = { shapes: [...shapes, toShape(draft!)] };
    if (draft!.from === "suggestion") return answer(changes);
    void update(changes);
    setDraft(null);
  };
  const saveChanges = (id: string) => {
    const changed = { ...toShape(draft!), id };
    void update({ shapes: shapes.map((s) => (s.id === id ? changed : s)) });
    setDraft(null);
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
    setRound(null);
    // The smallest one wins, because a forest can lie inside a region
    const [existing] = shapes
      .filter((s) => isInside(point, s.outline))
      .sort((a, b) => outlineArea(a.outline) - outlineArea(b.outline));
    if (existing) return setDraft({ ...existing, from: "map" });
    await traceNew(point, "This spot could not be traced.");
  };

  const traceNew = async (place: Place, whenItFails: string) => {
    const traced = await run(async (onStatus) => {
      const found = await reader.traceAt(place, names, onStatus);
      if (!found) throw new Error("The AI found nothing at this place");
      return found;
    }, whenItFails);
    if (!traced) return;
    const { sizes, best } = traced;
    setIsBoxing(false);
    setRound(null);
    setDraft({
      ...reader.describe(best, { ...map, names }),
      from: "press",
      trace: { place, sizes, looks: 0, before: [] },
    });
  };

  const startBox = () => {
    cancel();
    setShownId(null);
    setIsBoxing(true);
  };
  const stopBox = () => {
    cancel();
    setIsBoxing(false);
  };
  const traceBox = (box: Box) =>
    traceNew(box, "Nothing could be traced in this box. Try another one.");

  /** Traces the place again, from closer by */
  const tryAgain = async (old: ShapeDraft, trace: Trace) => {
    const seen = [...trace.before.map(({ outline }) => outline), old.outline];
    const traced = await run<(Traced & { looks: number }) | null>(
      (onStatus) =>
        reader.traceCloser(trace.place, trace.looks, seen, names, onStatus),
      "This place could not be traced again.",
    );
    // Cancelled or failed, so the shape stays as it was
    if (traced === undefined) return;
    if (!traced)
      return setDraft({ ...old, from: "press", trace: { ...trace, isDone: true } });
    const { best, sizes, looks } = traced;
    const guess = reader.describe(old.outline, { ...map, names });
    const isUntouched = guess.kind === old.kind && guess.name === old.name;
    setDraft({
      ...(isUntouched
        ? reader.describe(best, { ...map, names })
        : { ...old, outline: best }),
      from: "press",
      trace: {
        place: trace.place,
        sizes,
        looks,
        before: [...trace.before, { outline: old.outline, sizes: trace.sizes }],
      },
    });
  };
  /** Back to the shape before the last try. What the author filled in stays. */
  const undoTry = (now: ShapeDraft, trace: Trace) => {
    const { outline, sizes } = trace.before.at(-1)!;
    setDraft({
      ...now,
      outline,
      from: "press",
      trace: { ...trace, sizes, before: trace.before.slice(0, -1) },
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
          {
            ...draft,
            outline,
            ...(draft.from === "press" &&
              draft.trace && { trace: { ...draft.trace, sizes: [] } }),
          }
        : {
            ...reader.describe(outline, { ...map, names }),
            from: "press",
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
    const trace = draft.from === "press" ? draft.trace : undefined;
    const change = (changes: Partial<ShapeDraft>) =>
      setDraft({ ...draft, ...changes });
    title = draft.from === "suggestion" ? QUESTIONS[draft.kind] : "This shape";
    panel = (
      <>
        {draft.from === "suggestion" && (
          <Progress
            number={at + 1}
            total={round!.length}
            onBack={past.length ? goBack : undefined}
          />
        )}
        <ShapeForm
          shape={draft}
          onChange={change}
          names={names}
          others={
            draft.from === "map" ? shapes.filter((s) => s.id !== draft.id) : shapes
          }
        />
        {trace && (
          <TraceChoice
            {...trace}
            error={work?.error}
            current={draft.outline}
            onChange={(outline) => change({ outline })}
            onTryAgain={() => void tryAgain(draft, trace)}
            onGoBack={() => undoTry(draft, trace)}
          />
        )}
        <details
          key={draft.from}
          className={styles.more}
          open={draft.from !== "suggestion"}
        >
          <summary>Change it</summary>
          <div className={styles.details}>
            <ShapeDetails shape={draft} onChange={change} names={names} />
            <Button onClick={() => setEdge(newEdge(draft.outline))}>
              Fix the edge
            </Button>
          </div>
        </details>
        <div className={styles.actions}>
          {draft.from === "suggestion" && (
            <>
              <Button onClick={skip}>No, skip</Button>
              <Button look="primary" onClick={add}>
                Yes, add it
              </Button>
              {at + 1 < round!.length && (
                <Button look="quiet" onClick={addAll}>
                  Add all {round!.length - at}
                </Button>
              )}
            </>
          )}
          {draft.from === "press" && (
            <>
              <Button onClick={() => setDraft(null)}>Cancel</Button>
              <Button look="primary" onClick={add}>
                Add it
              </Button>
            </>
          )}
          {draft.from === "map" && (
            <>
              <Button onClick={() => remove(draft.id, draft.name)}>Remove</Button>
              <Button look="primary" onClick={() => saveChanges(draft.id)}>
                Done
              </Button>
            </>
          )}
        </div>
      </>
    );
  } else if (isBoxing) {
    title = "Draw a box";
    panel = (
      <>
        <p className={styles.note}>
          Draw a box around the whole place on the map. The AI traces what is
          inside it.
        </p>
        <p className={styles.hint}>
          Zoom in when the place is small. To move the map, hold the scroll wheel
          and drag, or use two fingers.
        </p>
        {work && <Working work={work} />}
        <div className={styles.actions}>
          <Button onClick={stopBox}>Cancel</Button>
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
          {round?.length === 0
            ? "Nothing else was found. Draw a box around a place to add it yourself, or press it on the map."
            : "Look for more, or draw a box around a place to add it. You can also press a place to add or change it."}
        </p>
        {past.length > 0 && round && (
          <Button look="quiet" onClick={goBack}>
            Go back to the last suggestion
          </Button>
        )}
        {shapes.length > 0 && (
          <ShapeList
            shapes={shapes}
            shownId={shownId}
            onShow={setShownId}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            onChange={(shape) => {
              setShownId(null);
              setDraft({ ...shape, from: "map" });
            }}
          />
        )}
        <div className={styles.actions}>
          <Button onClick={() => void findMore()}>Find {BATCH} more</Button>
          <Button look="primary" onClick={() => void update({ step: "finish" })}>
            Go to Finish
          </Button>
          <Button onClick={startBox}>Draw a box</Button>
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
  const isListOpen = !draft && !edge && !isBoxing && !isBusy;
  const hovered = isListOpen
    ? shapes.find((s) => s.id === hoveredId)
    : undefined;
  // Everything after a round of suggestions, or the shape the author is looking at
  const focus = area
    ? outlineBox(area)
    : round && { x: 0, y: 0, width: map.width, height: map.height };
  const hiddenId = draft?.from === "map" ? draft.id : null;
  // The preview shows the shape the author is looking at before it is added
  const mapWithDraft = useMemo(() => {
    if (!draft || !current) return map;
    const id = hiddenId ?? "draft";
    const others = map.shapes.filter((s) => s.id !== id);
    const { kind, name } = draft;
    return { ...map, shapes: [...others, { id, kind, name, outline: current }] };
  }, [map, draft, current, hiddenId]);

  return (
    <EditorFrame
      map={mapWithDraft}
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
        // While drawing, only the author moves the view
        focus: edge || isBoxing ? undefined : focus,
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
        onBox: isBoxing && !isBusy ? (box) => void traceBox(box) : undefined,
        onPress: (point) => {
          if (!isBusy && !isBoxing && !draft) void press(point);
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
                  onPointerEnter={() => setHoveredId(shape.id)}
                  onPointerLeave={() => setHoveredId(null)}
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
