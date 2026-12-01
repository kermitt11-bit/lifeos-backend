// Hash router. Routes look like  #/food/kitchen/recipe/lemon-chicken?x=1
// Deep links work from iOS Shortcuts, the home screen and the back gesture.

import { signal } from "./signal.js";

function parse() {
  const raw = (location.hash || "#/home").replace(/^#\/?/, "");
  const [pathPart, queryPart = ""] = raw.split("?");
  const path = pathPart.split("/").filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(queryPart));
  return { path: path.length ? path : ["home"], query, raw };
}

export const route = signal(parse());

window.addEventListener("hashchange", () => {
  route.value = parse();
  // new screen starts at the top, like a native push
  requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" }));
});

/** Navigate: go("food/kitchen") or go("#/food/kitchen") or go(["food","kitchen"], {tab:"x"}) */
export function go(to, query) {
  let p = Array.isArray(to) ? to.map(encodeURIComponent).join("/") : String(to).replace(/^#?\/?/, "");
  if (query && Object.keys(query).length) p += "?" + new URLSearchParams(query).toString();
  const next = "#/" + p;
  if (location.hash === next) route.value = parse();
  else location.hash = next;
}

export function back(fallback = "home") {
  if (history.length > 1) history.back();
  else go(fallback);
}

/** href helper for <a> tags. */
export const href = (p) => "#/" + String(p).replace(/^#?\/?/, "");
