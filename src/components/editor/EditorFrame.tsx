"use client";

import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { ThemeButton } from "@/components/layout/ThemeButton";
import { Button } from "@/components/ui/Button";
import iconButton from "@/components/ui/IconButton.module.scss";
import { Panel } from "@/components/ui/Panel";
import { toWorldMap } from "@/lib/editor/toWorldMap";
import { useEditorStore } from "@/lib/stores/editorStore";
import { EDITOR_STEPS, type EditorMap, STEP_NAMES } from "@/types/editorMap";
import { MapPreview } from "./MapPreview";
import { MapStage, type MapStageProps } from "./MapStage";
import styles from "./EditorFrame.module.scss";

const SAVED = {
  yes: "Saved on this device",
  saving: "Saving…",
  failed: "Not saved. This device may be full.",
};

interface EditorFrameProps {
  /** With the changes the author is making now, so the preview shows them */
  map: EditorMap;
  picture: string;
  title: string;
  /** What the panel says */
  panel: ReactNode;
  /** Buttons that float over the map */
  toolbar?: ReactNode;
  stage?: Omit<MapStageProps, "picture" | "width" | "height">;
}

/** EditorFrame — the steps on top, the map, and a panel with what to do now. */
export function EditorFrame(props: EditorFrameProps) {
  const { map, picture, title, panel, toolbar, stage } = props;
  const saved = useEditorStore((s) => s.saved);
  const update = useEditorStore((s) => s.update);
  const lastStep = useEditorStore((s) => s.lastStep);
  const undo = useEditorStore((s) => s.undo);
  const step = EDITOR_STEPS.indexOf(map.step);
  // The last step is about the finished map, so it starts with it
  const [wantsPreview, setWantsPreview] = useState(map.step === "finish");
  // Painting needs the picture, so every time it starts with that
  const isPainting = !!toolbar;
  const [wasPainting, setWasPainting] = useState(isPainting);
  const [previewsPainting, setPreviewsPainting] = useState(false);
  if (wasPainting !== isPainting) {
    setWasPainting(isPainting);
    setPreviewsPainting(false);
  }
  const isPreview = isPainting ? previewsPainting : wantsPreview;
  const setPreview = isPainting ? setPreviewsPainting : setWantsPreview;
  const worldMap = useMemo(() => toWorldMap(map, picture), [map, picture]);

  return (
    <main className={styles.root}>
      <header className={styles.top}>
        <Link href="/" className={iconButton.root} aria-label="Back to my maps">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </Link>
        <div className={styles.about}>
          <h1>{map.title || "Untitled map"}</h1>
          <p role={saved === "failed" ? "alert" : undefined} data-saved={saved}>
            {SAVED[saved]}
          </p>
        </div>
        <nav className={styles.steps} aria-label="Steps">
          {EDITOR_STEPS.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-current={i === step ? "step" : undefined}
              // The names have to be read or skipped before anything else
              disabled={!map.names && i > 0}
              onClick={() => void update({ step: name })}
            >
              <span>{i + 1}</span> {STEP_NAMES[name]}
            </button>
          ))}
        </nav>
        <div className={styles.actions}>
          <Button
            data-preview
            // There is nothing to see before the names are read
            disabled={!map.names}
            onClick={() => setPreview(!isPreview)}
          >
            {isPreview ? "Show picture" : "Preview map"}
          </Button>
          <ThemeButton />
        </div>
      </header>

      <div className={styles.stage}>
        <MapStage
          picture={picture}
          width={map.width}
          height={map.height}
          {...stage}
          {...(isPreview && {
            cover: (view) => <MapPreview worldMap={worldMap} view={view} />,
            onPress: undefined,
            brush: undefined,
            onBox: undefined,
          })}
        />
        {toolbar && <div className={styles.toolbar}>{toolbar}</div>}
        {lastStep && !toolbar && (
          <div className={styles.toolbar} role="status">
            <span>{lastStep.text}</span>
            <Button onClick={() => void undo()}>Undo</Button>
          </div>
        )}
      </div>

      <div className={styles.panel}>
        <Panel overline={`Step ${step + 1} of 3`} title={title}>
          {panel}
        </Panel>
      </div>
    </main>
  );
}
