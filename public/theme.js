"use strict";
// Apply the saved choice before the first paint, even on an offline copy.
const Theme = (() => {
  const key = "babel-theme";
  let system;
  try {
    system = window.matchMedia?.("(prefers-color-scheme: dark)");
  } catch {
    // When the preference is unavailable the site starts in light mode.
  }
  let choice;
  try {
    choice = localStorage.getItem(key);
  } catch {
    // Storage can be disabled. The switch still works for this visit.
  }
  function apply() {
    const dark =
      choice === "dark" || (choice !== "light" && system?.matches === true);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .getElementById("theme-switch")
      ?.setAttribute("aria-checked", String(dark));
  }
  if (system?.addEventListener) system.addEventListener("change", apply);
  else system?.addListener?.(apply);
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      choice = e.newValue;
      apply();
    }
  });
  apply();
  function toggle() {
    choice =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    apply();
    try {
      localStorage.setItem(key, choice);
    } catch {
      // Keep using the in-memory choice.
    }
  }
  function control(label) {
    return `<button id="theme-switch" data-act="theme" role="switch" aria-label="${label}" title="${label}" aria-checked="${document.documentElement.dataset.theme === "dark"}">
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path class="moon" d="M20.8 13.2A9 9 0 0 1 10.8 3.2a9 9 0 1 0 10 10Z"/>
        <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>
      </svg></button>`;
  }
  return { control, toggle };
})();

function initialLanguage() {
  const requested = new URLSearchParams(location.search).get("lang");
  if (requested && /^(pt|en)(-|$)/i.test(requested)) return requested;
  try {
    const saved = localStorage.getItem("babel-language");
    if (saved === "pt" || saved === "en") return saved;
  } catch {
    // Browsers can disable storage for private or local files.
  }
  return navigator.language || navigator.languages?.[0] || "en";
}
