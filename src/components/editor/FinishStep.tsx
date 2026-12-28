"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { outlinePath } from "@/lib/editor/geometry";
import { useEditorStore } from "@/lib/stores/editorStore";
import { SHAPE_KINDS } from "@/types/editorMap";
import { EditorFrame } from "./EditorFrame";
import type { StepProps } from "./NamesStep";
import styles from "./editor.module.scss";

/** FinishStep — the title, a last check, and saving. */
export function FinishStep({ map, picture }: Omit<StepProps, "reader">) {
  const update = useEditorStore((s) => s.update);
  const router = useRouter();
  const nameless = map.shapes.filter((shape) => !shape.name).length;

  const save = async () => {
    await update({ title: map.title.trim(), book: map.book.trim(), isFinished: true });
    // When it isn't saved, the top bar says why
    if (useEditorStore.getState().saved === "yes")
      router.push(`/?map=${map.id}&saved=1`);
  };

  return (
    <EditorFrame
      map={map}
      picture={picture}
      title="Your map is ready"
      panel={
        <>
          <label className={styles.field}>
            <span>Title</span>
            <input
              className={styles.input}
              value={map.title}
              onChange={(event) => void update({ title: event.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span>Book or world</span>
            <input
              className={styles.input}
              value={map.book}
              onChange={(event) => void update({ book: event.target.value })}
            />
          </label>
          <ul className={styles.list}>
            <li className={styles.row}>
              <span className={styles.rowText}>Names</span>
              <strong>{map.names?.length ?? 0}</strong>
            </li>
            {Object.entries(SHAPE_KINDS).map(([kind, label]) => (
              <li key={kind} className={styles.row}>
                <span className={styles.rowText}>{label}</span>
                <strong>{map.shapes.filter((s) => s.kind === kind).length}</strong>
              </li>
            ))}
          </ul>
          {nameless > 0 && (
            <div>
              <p className={styles.note}>
                {nameless === 1 ? "1 shape has" : `${nameless} shapes have`} no
                name. Readers won&apos;t be able to find{" "}
                {nameless === 1 ? "it" : "them"}.
              </p>
              <Button look="quiet" onClick={() => void update({ step: "shapes" })}>
                Look at the shapes
              </Button>
            </div>
          )}
          <p className={styles.hint}>
            Only you can see this map. It is saved in this browser, and nothing is
            uploaded.
          </p>
          <div className={styles.actions}>
            <Button
              look="primary"
              disabled={!map.title.trim()}
              onClick={() => void save()}
            >
              Save map
            </Button>
          </div>
        </>
      }
      stage={{
        children: map.shapes.map((shape) => (
          <path
            key={shape.id}
            className={styles[shape.kind]}
            d={outlinePath(shape.outline)}
          />
        )),
      }}
    />
  );
}
