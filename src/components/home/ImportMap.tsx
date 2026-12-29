import { useRef, useState } from "react";
import { LinkButton } from "@/components/ui/Button";
import { readMapFile } from "@/lib/editor/mapFile";
import { saveMap } from "@/lib/editor/mapStorage";
import styles from "./ImportMap.module.scss";

/** ImportMap — adds a map from a file to "My maps". */
export function ImportMap({ onImported }: { onImported: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const importMap = async (file?: File) => {
    if (!file) return;
    setError(null);
    setMessage("Opening the map…");
    try {
      const map = await readMapFile(file);
      await saveMap(map).catch(() => {
        throw new Error("The map could not be saved. This device may be full.");
      });
      setMessage(`${map.title || "Untitled map"} was added to My maps.`);
      onImported();
    } catch (problem) {
      setMessage(null);
      setError(
        problem instanceof Error ? problem.message : "This file could not be opened.",
      );
    }
  };

  return (
    <div className={styles.root}>
      <p>
        Have a map file?{" "}
        <LinkButton onClick={() => input.current?.click()}>Import a map</LinkButton>
      </p>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Map file"
        accept=".json,application/json"
        onChange={(event) => {
          void importMap(event.target.files?.[0]);
          event.target.value = ""; // so the same file can be picked again
        }}
      />
      {message && <p role="status">{message}</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
