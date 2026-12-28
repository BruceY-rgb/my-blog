import { one, home, view, notice, put, get, saved, paintSaved } from "./ui.js";
import { listing } from "./listing.js";
import { reader } from "./reader.js";

function theme(dark) {
  document.documentElement.classList.toggle("night", dark);
  document.documentElement.dataset.bsTheme = dark ? "dark" : "light";
  one("#theme").setAttribute("aria-pressed", String(dark));
}
function sync() {
  theme(get("dark", false));
  saved.clear();
  for (const url of get("saved", [])) saved.add(url);
  paintSaved();
}
sync();
one("#theme").onclick = () => {
  const dark = !document.documentElement.classList.contains("night");
  theme(dark);
  put("dark", dark);
};
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-save]");
  if (!btn) return;
  const url = btn.dataset.save;
  if (saved.has(url)) saved.delete(url);
  else saved.add(url);
  const persisted = put("saved", [...saved]);
  paintSaved();
  notice(
    (saved.has(url) ? "已收藏" : "已取消收藏") + (persisted ? "" : " · 仅本页有效"),
  );
  document.dispatchEvent(new Event("savedchange"));
});
function resync() {
  sync();
  document.dispatchEvent(new Event("savedchange"));
}
window.addEventListener("storage", (event) => {
  if (event.key?.startsWith("brucey.studio.")) resync();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) resync();
});
document.addEventListener("keydown", (event) => {
  if (event.isComposing || one("#light[open]")) return;
  const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
  if (
    shortcut ||
    (event.key === "/" && !event.target.closest("input,textarea,[contenteditable]"))
  ) {
    event.preventDefault();
    const input = one("#q");
    if (input) {
      input.focus();
      input.select();
      input.scrollIntoView({ block: "nearest" });
    } else location.assign(home + "search/");
  }
});
if (one("#catalog")) listing();
if (view === "read") reader();
