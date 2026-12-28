import Link from "next/link";
import { ThemeButton } from "@/components/layout/ThemeButton";
import styles from "./MapsHeader.module.scss";

/** MapsHeader — the top of the pages around the maps. */
export function MapsHeader() {
  return (
    <header className={styles.root}>
      <Link href="/" className={styles.brand}>
        <span aria-hidden="true">◆</span> Fantasy Maps
      </Link>
      <ThemeButton />
    </header>
  );
}
