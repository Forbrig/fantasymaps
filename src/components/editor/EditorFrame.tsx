"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeButton } from "@/components/layout/ThemeButton";
import { Button } from "@/components/ui/Button";
import iconButton from "@/components/ui/IconButton.module.scss";
import { Panel } from "@/components/ui/Panel";
import { useEditorStore } from "@/lib/stores/editorStore";
import { EDITOR_STEPS, type EditorMap, type EditorStep } from "@/types/editorMap";
import { MapStage, type MapStageProps } from "./MapStage";
import styles from "./EditorFrame.module.scss";

const STEP_NAMES: Record<EditorStep, string> = {
  names: "Names",
  shapes: "Shapes",
  finish: "Finish",
};

const SAVED = {
  yes: "Saved on this device",
  saving: "Saving…",
  failed: "Not saved. This device may be full.",
};

interface EditorFrameProps {
  map: EditorMap;
  picture: string;
  title: string;
  /** What the panel says */
  panel: ReactNode;
  /** Buttons that float over the map */
  toolbar?: ReactNode;
  stage?: Omit<MapStageProps, "picture" | "width" | "height">;
  /** Shown instead of the picture to work on */
  preview?: ReactNode;
}

/** EditorFrame — the steps on top, the map, and a panel with what to do now. */
export function EditorFrame(props: EditorFrameProps) {
  const { map, picture, title, panel, toolbar, stage, preview } = props;
  const saved = useEditorStore((s) => s.saved);
  const update = useEditorStore((s) => s.update);
  const lastStep = useEditorStore((s) => s.lastStep);
  const undo = useEditorStore((s) => s.undo);
  const step = EDITOR_STEPS.indexOf(map.step);

  return (
    <main className={styles.root}>
      <header className={styles.top}>
        <Link href="/maps" className={iconButton.root} aria-label="Back to my maps">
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
          {map.names && map.step !== "finish" && (
            <Button onClick={() => void update({ step: "finish" })}>
              Preview map
            </Button>
          )}
          <ThemeButton />
        </div>
      </header>

      <div className={styles.stage}>
        {preview ?? (
          <MapStage
            picture={picture}
            width={map.width}
            height={map.height}
            {...stage}
          />
        )}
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
