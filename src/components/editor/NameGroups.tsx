import type { SortedKind } from "@/lib/editor/nameKinds";
import { type MapName, NAME_GROUPS, type NameGroup } from "@/types/editorMap";
import { PictureCrop } from "./PictureCrop";
import styles from "./NameGroups.module.scss";

/** A group of names, or the ones that were hard to read */
export type OpenGroup = NameGroup | "check";

export const countNames = (count: number) =>
  `${count} ${count === 1 ? "name" : "names"}`;

/** The name to show for a group: easy to read, and not too long or short */
const sampleOf = (names: MapName[]) => {
  const oddness = ({ isDoubtful, text }: MapName) =>
    (isDoubtful ? 100 : 0) + Math.abs(text.length - 9);
  return names.reduce((a, b) => (oddness(b) < oddness(a) ? b : a));
};

interface NameGroupsProps {
  names: MapName[];
  kinds: Map<string, SortedKind>;
  /** How many hard ones are left to check */
  left: number;
  picture: string;
  width: number;
  height: number;
  onOpen: (group: OpenGroup) => void;
  onHover: (group: OpenGroup | null) => void;
}

/** NameGroups — all names, sorted by what they are. */
export function NameGroups(props: NameGroupsProps) {
  const { names, kinds, left, picture, width, height, onOpen, onHover } = props;
  const button = (group: OpenGroup) => ({
    type: "button" as const,
    onClick: () => onOpen(group),
    onPointerEnter: () => onHover(group),
    onPointerLeave: () => onHover(null),
  });
  return (
    <>
      {left > 0 && (
        <button {...button("check")} className={styles.check}>
          <span className={styles.text}>
            <strong>
              {left} {left === 1 ? "was" : "were"} hard to read
            </strong>
            <small>Check these first</small>
          </span>
          <Arrow />
        </button>
      )}
      <ul className={styles.list}>
        {(Object.keys(NAME_GROUPS) as NameGroup[]).map((group) => {
          const inside = names.filter((n) => kinds.get(n.id)!.group === group);
          if (!inside.length) return null;
          const { many, shown } = NAME_GROUPS[group];
          return (
            <li key={group}>
              <button {...button(group)} className={styles.group}>
                <span className={styles.sample}>
                  <PictureCrop
                    picture={picture}
                    width={width}
                    height={height}
                    name={sampleOf(inside)}
                  />
                </span>
                <span className={styles.text}>
                  <strong>{many}</strong>
                  <small>
                    {countNames(inside.length)}, {shown}
                  </small>
                </span>
                <Arrow />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const Arrow = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
);
