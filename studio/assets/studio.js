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
// Load React and kbar only after a reader invokes the palette.
async function commands() {
  try {
    const bar = await import(home + "embed/assets/commands.js");
    bar.toggle();
  } catch (error) {
    console.error(error);
    notice("命令面板未加载，请刷新后重试");
  }
}
for (const trigger of document.querySelectorAll("[data-commands]"))
  trigger.onclick = commands;
document.addEventListener("studio:commands", commands);
document.addEventListener(
  "keydown",
  (event) => {
    if (event.isComposing || one("#light[open]")) return;
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      (event.key.toLowerCase() === "k" || event.code === "KeyK")
    ) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) commands();
      return;
    }
    if (
      event.key === "/" &&
      !event.target.closest("input,textarea,select,[contenteditable]") &&
      !one("#kbar-search")
    ) {
      event.preventDefault();
      const input = one("#q");
      if (input) {
        input.focus();
        input.select();
        input.scrollIntoView({ block: "nearest" });
      } else location.assign(home + "search/");
    }
  },
  true,
);
if (one("#catalog")) listing();
if (view === "read") reader();
