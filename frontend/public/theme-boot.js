// Applies the saved theme before first paint. The CSP forbids inline scripts, so this loads as a file.
// Mirrors ThemeService: keep `themes` in step with themeOptions in src/models/theme.ts (ThemeService.test.ts checks).
(function () {
  var themes = {
    classic: ["classic", "classic"],
    aurora: ["classic", "volt"],
    "aurora-prism": ["classic", "prism"],
  };
  var schemes = ["system", "light", "dark"];
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="household-hub-default-theme"]');
  var id = meta && meta.content;
  var scheme = "system";
  try {
    var saved = JSON.parse(localStorage.getItem("hh.theme"));
    if (saved && themes.hasOwnProperty(saved.theme)) id = saved.theme;
    if (saved && schemes.indexOf(saved.scheme) >= 0) scheme = saved.scheme;
  } catch (error) {
    // Unreadable storage leaves the default.
  }
  var override = new URLSearchParams(location.search).get("theme");
  if (override && themes.hasOwnProperty(override)) id = override;
  if (!id || !themes.hasOwnProperty(id)) id = "classic";

  var dark =
    scheme === "dark" ||
    (scheme === "system" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  root.setAttribute("data-theme-family", themes[id][0]);
  root.setAttribute("data-palette", themes[id][1]);
  root.setAttribute("data-scheme", dark ? "dark" : "light");
  root.style.colorScheme = scheme === "system" ? "light dark" : scheme;
})();
