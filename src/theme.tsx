import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const key = "penny-theme";
export function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  function apply(next: boolean) {
    document.documentElement.dataset.theme = next ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", next ? "#101915" : "#183f36");
    setDark(next);
  }
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      let theme;
      try {
        theme = localStorage.getItem(key);
      } catch {
        return;
      }
      apply(theme ? theme === "dark" : media.matches);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) sync();
    }
    window.addEventListener("storage", onStorage);
    media.addEventListener("change", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      media.removeEventListener("change", sync);
    };
  }, []);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      className="theme-toggle"
      type="button"
      title={label}
      aria-label={label}
      onClick={() => {
        apply(!dark);
        try {
          localStorage.setItem(key, dark ? "light" : "dark");
        } catch {
          /* Keep the choice for this page if storage is blocked. */
        }
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
