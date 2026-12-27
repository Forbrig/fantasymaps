"use client";

/**
 * Footer — minimal footer with copyright and GitHub link.
 *
 * Phase 1 issue #15.
 */
export function Footer() {
  return (
    <footer
      style={{
        padding: "12px 20px",
        background: "var(--color-bg-surface)",
        borderTop: "1px solid var(--color-border-default)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        font: "var(--text-caption)",
        color: "var(--color-text-secondary)",
        flexShrink: 0,
      }}
    >
      <span>© 2026 FantasyMaps</span>
      <a
        href="https://github.com/Forbrig/fantasymaps"
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: "var(--color-text-accent)", textDecoration: "none" }}
      >
        GitHub ↗
      </a>
    </footer>
  );
}
