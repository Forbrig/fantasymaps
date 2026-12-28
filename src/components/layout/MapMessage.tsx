"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import styles from "./MapMessage.module.scss";

interface MapMessageProps {
  /** The map in the address isn't in this browser */
  isMissing: boolean;
}

/** MapMessage — a short message over the map, until it is closed. */
export function MapMessage({ isMissing }: MapMessageProps) {
  const isSaved = useSearchParams().has("saved");
  const [isClosed, setIsClosed] = useState(false);
  if (isClosed || (!isSaved && !isMissing)) return null;

  return (
    <div className={styles.root} role="status">
      {isMissing
        ? "That map isn't in this browser, so here is Middle-earth."
        : "Your map is saved in this browser."}
      <button type="button" onClick={() => setIsClosed(true)}>
        OK
      </button>
    </div>
  );
}
