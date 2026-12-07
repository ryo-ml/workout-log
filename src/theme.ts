import { useSyncExternalStore } from "react";

/** The choice in the Settings sheet. "system" follows the phone setting. */
export type ThemeChoice = "system" | "light" | "dark";

// Keep the key and the rules in sync with the inline script in index.html,
// which applies the theme before the first render.
const STORAGE_KEY = "theme";
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function readChoice(): ThemeChoice {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        return value === "light" || value === "dark" ? value : "system";
    } catch {
        // Storage can be unavailable (e.g. blocked by the browser). Fall back to the phone setting.
        return "system";
    }
}

let choice = readChoice();

function apply() {
    const dark = choice === "dark" || (choice === "system" && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    // The browser bar on phones: --bg-tint of each theme in tokens.css.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#121212" : "#f3f7ff");
}

darkQuery.addEventListener("change", () => {
    if (choice === "system") {
        apply();
    }
});

/** Saves the choice on this device and applies it at once. */
export function setThemeChoice(next: ThemeChoice) {
    choice = next;
    try {
        if (next === "system") {
            localStorage.removeItem(STORAGE_KEY);
        } else {
            localStorage.setItem(STORAGE_KEY, next);
        }
    } catch {
        // The choice still applies until the page is reloaded.
    }
    apply();
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** The current choice, updated when setThemeChoice is called. */
export function useThemeChoice(): ThemeChoice {
    return useSyncExternalStore(subscribe, () => choice);
}
