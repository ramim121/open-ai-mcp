"use client";

import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "./icons";

/** Light unless the visitor picks dark. The choice is kept in their browser. */
export function ThemeButton() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);

  function toggle() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage is blocked, so the choice lasts until the page is reloaded.
    }
  }

  return (
    <>
      <meta name="theme-color" content={dark ? "#0c0d0e" : "#ffffff"} />
      <button type="button" className="theme-button" role="switch" aria-checked={dark} aria-label="Dark theme"
        title={dark ? "Switch to light" : "Switch to dark"} onClick={toggle}>
        <MoonIcon /><SunIcon />
      </button>
    </>
  );
}
