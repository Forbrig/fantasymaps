"use client";

import { useUiStore } from "@/lib/stores/uiStore";
import styles from "./Header.module.scss";

interface HeaderProps {
  onToggleSidebar?: () => void;
}

/**
 * Header — top bar with logo, search trigger (mobile), and sidebar toggle.
 *
 * Phase 1 issue #15.
 */
export function Header({ onToggleSidebar }: HeaderProps) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  const handleToggle = () => {
    if (onToggleSidebar) onToggleSidebar();
    else toggleSidebar();
  };

  return (
    <header className={styles.root}>
      <div className={styles.logo}>◆ FantasyMaps</div>
      <button
        type="button"
        className={styles.toggleBtn}
        onClick={handleToggle}
        aria-label="Toggle sidebar"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M3 12h18M3 6h18M3 18h18" />
        </svg>
      </button>
    </header>
  );
}
