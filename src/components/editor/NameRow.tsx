import type { ReactNode } from "react";
import iconButton from "@/components/ui/IconButton.module.scss";
import { type MapName, NAME_GROUPS, type NameGroup } from "@/types/editorMap";
import { EyeButton } from "./EyeButton";
import { PictureCrop } from "./PictureCrop";
import styles from "./editor.module.scss";

export const scrollHere = (element: HTMLElement | null) =>
  element?.scrollIntoView?.({ block: "center" });

/** The groups to pick from in a select */
export const groupOptions = (label: "one" | "many") =>
  Object.entries(NAME_GROUPS).map(([group, labels]) => (
    <option key={group} value={group}>
      {labels[label]}
    </option>
  ));

interface NameRowProps {
  name: MapName;
  group: NameGroup;
  picture: string;
  width: number;
  height: number;
  /** It is the one shown on the map */
  isShown: boolean;
  /** The author can pick another group */
  canMove: boolean;
  /** What to say about its box while it is shown */
  help: ReactNode;
  onShow: () => void;
  onRename: (text: string) => void;
  onMove: (group: NameGroup) => void;
  onRemove: () => void;
}

/** NameRow — one name to check: how it looks on the map, its text, and what it is. */
export function NameRow(props: NameRowProps) {
  const { name, group, picture, width, height, isShown, canMove, help } = props;
  return (
    <li className={styles.row} ref={isShown ? scrollHere : undefined}>
      <EyeButton
        name={name.text || "this name"}
        isOn={isShown}
        onClick={props.onShow}
      />
      <div className={styles.rowText}>
        <PictureCrop picture={picture} width={width} height={height} name={name} />
        <input
          className={styles.input}
          value={name.text}
          aria-label="Name"
          onChange={(event) => props.onRename(event.target.value)}
        />
        {canMove && (
          <select
            className={styles.input}
            value={group}
            aria-label={`What ${name.text || "this name"} is`}
            onChange={(event) => props.onMove(event.target.value as NameGroup)}
          >
            {groupOptions("one")}
          </select>
        )}
        {isShown && help}
      </div>
      <button
        type="button"
        className={iconButton.root}
        aria-label={`Remove ${name.text}`}
        title="Not a name"
        onClick={props.onRemove}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </li>
  );
}
