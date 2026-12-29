import { type DragEvent, useState } from "react";
import styles from "./DropArea.module.scss";

interface DropAreaProps {
  isShort: boolean;
  isBusy: boolean;
  onPick: (file?: File) => void;
}

/** DropArea — drop a picture here, or press it to choose one. */
export function DropArea({ isShort, isBusy, onPick }: DropAreaProps) {
  const [isOver, setIsOver] = useState(false);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    onPick(event.dataTransfer.files[0]);
  };

  return (
    <label
      className={styles.root}
      data-short={isShort ? "" : undefined}
      data-over={isOver ? "" : undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={drop}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M16 23V4M9 11l7-7 7 7M3 22v7h26v-7" />
      </svg>
      <strong>
        {isBusy ? (
          "Opening your map…"
        ) : (
          <>
            <span className={styles.onDesktop}>Drop your map here</span>
            <span className={styles.onPhone}>Add your map</span>
          </>
        )}
      </strong>
      <span>A photo, a scan or a drawing. JPG or PNG.</span>
      <span className={styles.choose}>Choose a picture</span>
      <input
        type="file"
        aria-label="Picture of your map"
        accept="image/jpeg,image/png,image/webp"
        disabled={isBusy}
        onChange={(event) => {
          onPick(event.target.files?.[0]);
          event.target.value = ""; // so the same file can be picked again
        }}
      />
    </label>
  );
}
