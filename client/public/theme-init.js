(() => {
  try {
    const pref = localStorage.getItem("collabboard-theme") || "system";
    const resolved =
      pref === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : pref;
    document.documentElement.setAttribute("data-theme", resolved);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
})();
