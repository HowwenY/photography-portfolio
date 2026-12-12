(() => {
  const root = document.documentElement;
  const key = "howwen-photography-theme";
  let button;

  function apply(dark) {
    root.dataset.theme = dark ? "dark" : "light";
    if (button) {
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    }
  }

  function restore() {
    try {
      apply(localStorage.getItem(key) === "dark");
    } catch {
      // Manual switching still works if the browser blocks storage.
    }
  }

  restore();
  window.addEventListener("pageshow", restore);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) restore();
  });
  document.addEventListener("DOMContentLoaded", () => {
    button = document.querySelector(".theme-toggle");
    apply(root.dataset.theme === "dark");
    button.hidden = false;
    button.addEventListener("click", () => {
      apply(root.dataset.theme !== "dark");
      try {
        localStorage.setItem(key, root.dataset.theme);
      } catch {
        // Keep the selection for this page.
      }
    });
  });
})();
