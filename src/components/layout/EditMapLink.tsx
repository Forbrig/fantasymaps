import Link from "next/link";
import styles from "@/components/ui/IconButton.module.scss";

/** EditMapLink — goes back to the editor, for maps made in this browser. */
export function EditMapLink({ id }: { id: string }) {
  return (
    <Link
      href={`/editor?id=${id}`}
      className={styles.root}
      aria-label="Edit this map"
      title="Edit this map"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 20l1-5L16 4l4 4L9 19l-5 1zM14 6l4 4" />
      </svg>
    </Link>
  );
}
