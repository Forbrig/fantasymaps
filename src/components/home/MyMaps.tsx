import { useState } from "react";
import { Button, ButtonLink, LinkButton } from "@/components/ui/Button";
import { usePictureUrl } from "@/hooks/usePictureUrl";
import { mapFileName, writeMapFile } from "@/lib/editor/mapFile";
import { deleteMap } from "@/lib/editor/mapStorage";
import { download } from "@/lib/utils/download";
import { EDITOR_STEPS, type EditorMap, STEP_NAMES } from "@/types/editorMap";
import styles from "./MyMaps.module.scss";

interface MyMapsProps {
  maps: EditorMap[];
  onDeleted: () => void;
}

/** MyMaps — the maps someone made in this browser. */
export function MyMaps({ maps, onDeleted }: MyMapsProps) {
  return (
    <div className={styles.root}>
      <h2>My maps</h2>
      <ul>
        {maps.map((map) => (
          <MyMap key={map.id} map={map} onDeleted={onDeleted} />
        ))}
      </ul>
    </div>
  );
}

function MyMap({ map, onDeleted }: { map: EditorMap; onDeleted: () => void }) {
  const picture = usePictureUrl(map.picture);
  const [failed, setFailed] = useState<"exported" | "deleted" | null>(null);
  /** Deleting can't be undone, so it asks first */
  const [asks, setAsks] = useState<"no" | "yes" | "kept">("no");
  const title = map.title || "Untitled map";
  const step = EDITOR_STEPS.indexOf(map.step) + 1;

  const exportMap = async () => {
    setFailed(null);
    try {
      download(await writeMapFile(map), mapFileName(map.title));
    } catch (problem) {
      console.error(problem);
      setFailed("exported");
    }
  };
  const remove = async () => {
    setFailed(null);
    try {
      await deleteMap(map.id);
      onDeleted();
    } catch (problem) {
      console.error(problem);
      setFailed("deleted");
      setAsks("no");
    }
  };

  return (
    <li>
      {/* eslint-disable-next-line @next/next/no-img-element -- only in this browser */}
      <img src={picture ?? undefined} alt="" />
      <div className={styles.about}>
        <strong>{title}</strong>
        <span>
          {asks === "yes"
            ? "Delete this map? This can't be undone."
            : map.isFinished
              ? "Finished"
              : `Step ${step} of 3: ${STEP_NAMES[map.step]}`}
        </span>
        {failed && <span role="alert">This map could not be {failed}.</span>}
      </div>
      {asks === "yes" ? (
        <>
          <div className={styles.more}>
            <LinkButton key="keep" autoFocus onClick={() => setAsks("kept")}>
              Keep it
            </LinkButton>
          </div>
          <Button onClick={() => void remove()}>Yes, delete</Button>
        </>
      ) : (
        <>
          <div className={styles.more}>
            {map.isFinished && (
              <LinkButton
                aria-label={`Export ${title}`}
                onClick={() => void exportMap()}
              >
                Export
              </LinkButton>
            )}
            <LinkButton
              key="delete"
              // Back to where the keyboard was
              autoFocus={asks === "kept"}
              aria-label={`Delete ${title}`}
              onClick={() => setAsks("yes")}
            >
              Delete
            </LinkButton>
          </div>
          <ButtonLink
            href={map.isFinished ? `/?map=${map.id}` : `/editor?id=${map.id}`}
            aria-label={`${map.isFinished ? "Open" : "Continue"} ${title}`}
          >
            {map.isFinished ? "Open" : "Continue"}
          </ButtonLink>
        </>
      )}
    </li>
  );
}
