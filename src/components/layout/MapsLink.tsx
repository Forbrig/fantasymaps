import Link from "next/link";
import styles from "@/components/ui/IconButton.module.scss";

/** MapsLink — goes to the home screen, with all maps. */
export function MapsLink() {
  return (
    <Link
      href="/"
      className={styles.root}
      aria-label="All maps"
      title="All maps"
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
        <path d="M9 4L3 7v13l6-3 6 3 6-3V4l-6 3-6-3zM9 4v13M15 7v13" />
      </svg>
    </Link>
  );
}
