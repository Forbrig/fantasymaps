export type Theme = "light" | "dark";

const STORAGE_KEY = "fantasymaps-theme";

/**
 * Runs in the page head, before anything is drawn, so a saved dark theme
 * doesn't flash light first. Light is the default.
 */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${STORAGE_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

/** The theme lives in the data-theme attribute of <html>, see tokens.css. */
export const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked. The theme still changes for this visit.
  }
}

export function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
