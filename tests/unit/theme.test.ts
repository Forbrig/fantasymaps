import { beforeEach, describe, expect, it } from "vitest";
import { getTheme, setTheme, THEME_SCRIPT } from "@/lib/theme";

const loadPage = () => {
  delete document.documentElement.dataset.theme;
  new Function(THEME_SCRIPT)();
};

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    loadPage();
  });

  it("starts light", () => {
    expect(getTheme()).toBe("light");
  });

  it("remembers the dark theme on the next visit", () => {
    setTheme("dark");
    loadPage();
    expect(getTheme()).toBe("dark");
  });

  it("goes back to light", () => {
    setTheme("dark");
    setTheme("light");
    loadPage();
    expect(getTheme()).toBe("light");
  });
});
