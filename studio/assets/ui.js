export const one = (selector, root = document) => root.querySelector(selector);
export const all = (selector, root = document) => [...root.querySelectorAll(selector)];
export const { home, view } = document.body.dataset;
export function make(tag, cls = "", text = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"),
    use = document.createElementNS(ns, "use");
  for (const [key, value] of Object.entries({
    class: "glyph glyph-" + name,
    width: 19,
    height: 19,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.8,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(key, value);
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}
let timer;
export function notice(message) {
  const box = one("#notice");
  clearTimeout(timer);
  box.textContent = message;
  box.classList.add("visible");
  timer = setTimeout(() => box.classList.remove("visible"), 1800);
}
const prefix = "brucey.studio.";
export function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function put(key, value) {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const saved = new Set(get("saved", []));
export function paintSaved(root = document) {
  for (const btn of all("[data-save]", root)) {
    const active = saved.has(btn.dataset.save);
    btn.setAttribute("aria-pressed", String(active));
    btn.title = active ? "取消收藏" : "收藏文章";
    btn.setAttribute("aria-label", btn.title);
  }
}
