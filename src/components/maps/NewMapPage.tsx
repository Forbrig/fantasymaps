"use client";

import { type DragEvent, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TEST_DRAWINGS } from "@/data/testDrawings";
import { useStartMap } from "@/hooks/useStartMap";
import { asset } from "@/lib/utils/asset";
import { MapsHeader } from "./MapsHeader";
import styles from "./NewMapPage.module.scss";

const NEXT_STEPS = [
  ["Names", "The names on the map are read. You check them."],
  ["Shapes", "Seas, forests and mountains are found. You approve or fix each one."],
  ["Finish", "Give it a title and save it. Then it opens like any other map."],
];

/** NewMapPage — pick a drawing to turn into a map. */
export function NewMapPage() {
  const { isBusy, error, startWithFile, startWithTest } = useStartMap();
  const [isOver, setIsOver] = useState(false);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    startWithFile(event.dataTransfer.files[0]);
  };

  return (
    <main className={styles.root}>
      <MapsHeader />
      <h1 className={styles.title}>Turn a drawing into a map</h1>

      <label
        className={styles.drop}
        data-over={isOver ? "" : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={drop}
      >
        <strong>{isBusy ? "Opening your map…" : "Drop your map here"}</strong>
        <span>A photo, a scan or a drawing. JPG or PNG.</span>
        <span className={styles.choose}>Choose a picture</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isBusy}
          onChange={(event) => {
            startWithFile(event.target.files?.[0]);
            event.target.value = ""; // so the same file can be picked again
          }}
        />
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <section>
        <h2 className={styles.heading}>No drawing yet? Try one of these</h2>
        <ul className={styles.tests}>
          {TEST_DRAWINGS.map((drawing) => (
            <li key={drawing.title}>
              {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
              <img src={asset(drawing.minimap)} alt="" />
              <div>
                <strong>{drawing.title}</strong>
                <span>{drawing.book}</span>
              </div>
              <Button
                disabled={isBusy}
                aria-label={`Try ${drawing.title}`}
                onClick={() => startWithTest(drawing)}
              >
                Try it
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={styles.heading}>What happens next</h2>
        <ol className={styles.steps}>
          {NEXT_STEPS.map(([name, text]) => (
            <li key={name}>
              <strong>{name}</strong> {text}
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          Everything happens on your device. Your drawing isn&apos;t uploaded. The
          first time, up to 100 MB is downloaded to read and trace maps.
        </p>
      </section>
      <ButtonLink look="quiet" href="/maps">
        Back to all maps
      </ButtonLink>
    </main>
  );
}
