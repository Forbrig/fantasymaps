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
        background: "#0f1620",
        borderTop: "1px solid #2a3540",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "11px",
        color: "#90989f",
        flexShrink: 0,
      }}
    >
      <span>© 2026 FantasyMaps</span>
      <a
        href="https://github.com/Forbrig/fantasymaps"
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: "#d4875a", textDecoration: "none" }}
      >
        GitHub ↗
      </a>
    </footer>
  );
}
