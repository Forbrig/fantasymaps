"use client";

import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { brushOutline, strokePath } from "@/lib/editor/raster";
import { type Box, boxOf, outlinePath } from "@/lib/editor/geometry";
import { fitBox, type StageView, zoomAt } from "@/lib/editor/stageView";
import type { Outline, Point } from "@/types/editorMap";
import styles from "./MapStage.module.scss";

export interface Brush {
  tool: "add" | "remove";
  /** Width on the screen, so zooming in gives a finer brush */
  size: number;
  outline: Outline | null;
  onChange: (outline: Outline) => void;
}

export interface MapStageProps {
  picture: string;
  width: number;
  height: number;
  /** Shapes drawn on the map, in picture pixels */
  children?: ReactNode;
  /** The view moves to this part of the map when it changes */
  focus?: Box | null;
  /** Everything except this part gets a dark shade */
  spotlight?: Outline | null;
  /** While there is a brush, dragging paints instead of moving the map */
  brush?: Brush | null;
  /** While this is set, dragging draws a box instead of moving the map */
  onBox?: (box: Box) => void;
  /** Drawn over the picture. It gets the view, to stay in the right place */
  cover?: (view: StageView) => ReactNode;
  /** A name to show at a spot of the map */
  label?: { text: string; at: Point } | null;
  /** The author pressed a spot, without dragging */
  onPress?: (point: Point) => void;
}

const DRAG_STARTS_AT = 6;

/** MapStage — the picture to work on. Drag to move, scroll or pinch to zoom. */
export function MapStage(props: MapStageProps) {
  const { picture, width, height, children, focus, spotlight, brush } = props;
  const { cover, label, onBox, onPress } = props;
  const isDrawing = !!brush || !!onBox;
  const root = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<StageView>({ x: 0, y: 0, scale: 0.2 });
  const [isGliding, setIsGliding] = useState(false);
  const [stroke, setStroke] = useState<Point[]>([]);
  const [cursor, setCursor] = useState<Point | null>(null);

  const pointers = useRef(new Map<number, Point>());
  const pressed = useRef<Point | null>(null);

  const show = useCallback((box: Box, maxScale?: number) => {
    const { clientWidth, clientHeight } = root.current!;
    setView(fitBox(box, clientWidth, clientHeight, maxScale));
  }, []);
  const showAll = useCallback(
    () => show({ x: 0, y: 0, width, height }),
    [show, width, height],
  );

  useLayoutEffect(showAll, [showAll]);

  const focusKey = focus && [focus.x, focus.y, focus.width, focus.height].join();
  useEffect(() => {
    if (!focusKey) return;
    const [x, y, w, h] = focusKey.split(",").map(Number);
    // Some of the map around it helps to see where it is
    const room = Math.max(w, h) * 0.6 + 40;
    const left = Math.max(0, x - room);
    const top = Math.max(0, y - room);
    setIsGliding(true);
    show(
      {
        x: left,
        y: top,
        width: Math.min(width, x + w + room) - left,
        height: Math.min(height, y + h + room) - top,
      },
      3,
    );
  }, [focusKey, show, width, height]);

  const zoom = useCallback((by: number, at?: Point) => {
    const { clientWidth, clientHeight } = root.current!;
    setView((old) =>
      zoomAt(old, by, at ?? [clientWidth / 2, clientHeight / 2]),
    );
  }, []);

  const spotOf = useCallback(
    (event: { clientX: number; clientY: number }): Point => {
      const { left, top } = root.current!.getBoundingClientRect();
      return [event.clientX - left, event.clientY - top];
    },
    [],
  );

  // React can't stop the page from scrolling, so this listens by itself
  useEffect(() => {
    const element = root.current!;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setIsGliding(false);
      const step = event.deltaMode ? event.deltaY * 30 : event.deltaY;
      zoom(Math.exp(-Math.max(-120, Math.min(120, step)) / 300), spotOf(event));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoom, spotOf]);

  const toPicture = ([x, y]: Point): Point => [
    (x - view.x) / view.scale,
    (y - view.y) / view.scale,
  ];

  const onPointerDown = (event: PointerEvent) => {
    // The middle button always moves the map, also while drawing
    const isMiddle = event.button === 1;
    if (event.button && !isMiddle) return;
    const spot = spotOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, spot);
    setIsGliding(false);
    const isFirst = pointers.current.size === 1;
    pressed.current = isFirst && !isMiddle ? spot : null;
    // A second finger means zooming, not drawing
    setStroke(isDrawing && isFirst && !isMiddle ? [toPicture(spot)] : []);
  };

  const onPointerMove = (event: PointerEvent) => {
    const spot = spotOf(event);
    if (brush) setCursor(event.pointerType === "touch" ? null : spot);
    const old = pointers.current.get(event.pointerId);
    if (!old) return;

    if (pointers.current.size > 1) {
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)![1];
      const apart = (point: Point) =>
        Math.max(1, Math.hypot(point[0] - other[0], point[1] - other[1]));
      zoom(apart(spot) / apart(old), [
        (spot[0] + other[0]) / 2,
        (spot[1] + other[1]) / 2,
      ]);
    } else if (stroke.length) {
      setStroke([...stroke, toPicture(spot)]);
      return void pointers.current.set(event.pointerId, spot);
    }
    if (pressed.current) {
      const [x, y] = pressed.current;
      if (Math.hypot(spot[0] - x, spot[1] - y) < DRAG_STARTS_AT) return;
      pressed.current = null;
    }
    const share = pointers.current.size;
    setView((now) => ({
      ...now,
      x: now.x + (spot[0] - old[0]) / share,
      y: now.y + (spot[1] - old[1]) / share,
    }));
    pointers.current.set(event.pointerId, spot);
  };

  const drawnBox = (): Box => {
    const clamp = (value: number, end: number) => Math.max(0, Math.min(end, value));
    return boxOf(
      [stroke[0], stroke.at(-1)!].map(([x, y]) => [clamp(x, width), clamp(y, height)]),
    );
  };

  const onPointerEnd = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (event.type === "pointercancel") pressed.current = null;
    else if (brush && stroke.length)
      brush.onChange(
        brushOutline(brush.outline, stroke, brush.size / view.scale, brush.tool, {
          width,
          height,
        }),
      );
    else if (onBox && stroke.length) {
      const box = drawnBox();
      // Smaller than this was only a press
      if (Math.min(box.width, box.height) * view.scale >= DRAG_STARTS_AT)
        onBox(box);
    } else if (pressed.current && !isDrawing) {
      const [x, y] = toPicture(pressed.current);
      if (x >= 0 && y >= 0 && x <= width && y <= height) onPress?.([x, y]);
    }
    pressed.current = null;
    setStroke([]);
  };

  return (
    <div
      ref={root}
      className={styles.root}
      data-testid="map-stage"
      data-brush={isDrawing ? "" : undefined}
      onPointerDown={onPointerDown}
      // Browsers scroll with the middle button, unless they are told not to
      onMouseDown={(event) => event.button === 1 && event.preventDefault()}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={() => setCursor(null)}
    >
      <svg className={styles.map} role="img" aria-label="Your map">
        <g
          className={isGliding ? styles.gliding : undefined}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <image href={picture} width={width} height={height} />
          {children}
          {spotlight && (
            <path
              className={styles.shade}
              d={`M-9e4 -9e4H9e4V9e4H-9e4Z${outlinePath(spotlight)}`}
            />
          )}
          {brush && stroke.length > 0 && (
            <path
              className={brush.tool === "add" ? styles.adding : styles.removing}
              d={strokePath(stroke)}
              strokeWidth={brush.size / view.scale}
            />
          )}
          {onBox && stroke.length > 1 && (
            <rect className={styles.box} {...drawnBox()} />
          )}
        </g>
        {brush && cursor && (
          <circle
            className={styles.cursor}
            cx={cursor[0]}
            cy={cursor[1]}
            r={brush.size / 2}
          />
        )}
      </svg>
      {cover?.(view)}
      {label && (
        <span
          className={styles.label}
          style={{
            left: label.at[0] * view.scale + view.x,
            top: label.at[1] * view.scale + view.y,
          }}
        >
          {label.text}
        </span>
      )}
      <div
        className={styles.zoom}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.5)}>
          +
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.5)}>
          −
        </button>
        <button type="button" onClick={showAll} aria-label="Show the whole map">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
