import { EditorView } from "@codemirror/view";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import SandpackPlayground from "../../../src/components/react/SandpackPlayground";
import { csrRenderPlayground } from "../../../src/data/sandpack/csrRender";
import { miniRoutePlayground } from "../../../src/data/sandpack/miniRoute";
import { useStateRoutePlayground } from "../../../src/data/sandpack/useStateRoute";
import { save } from "./records";
import "./workbench.css";

const demos = {
  "use-state": useStateRoutePlayground,
  "mini-route": miniRoutePlayground,
  csr: csrRenderPlayground,
};

// frameElement is null for top-level documents and cross-origin parents.
const host = window.frameElement ? window.parent.document : null;
function syncTheme() {
  const theme = host?.documentElement.dataset.bsTheme;
  if (theme) {
    document.documentElement.dataset.theme = theme;
    return;
  }
  try {
    document.documentElement.dataset.theme =
      localStorage.getItem("brucey.studio.dark") === "true" ? "dark" : "light";
  } catch {
    // Storage may be unavailable when the demo is embedded elsewhere.
  }
}
syncTheme();
if (host) {
  const observer = new MutationObserver(syncTheme);
  observer.observe(host.documentElement, {
    attributes: true,
    attributeFilter: ["data-bs-theme"],
  });
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) observer.disconnect();
  });
  document.addEventListener(
    "keydown",
    async (event) => {
      if (
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        (event.key.toLowerCase() !== "k" && event.code !== "KeyK") ||
        !host.getElementById("commands")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (document.fullscreenElement) {
        // A fullscreen workbench would cover the parent command palette.
        await document.exitFullscreen().catch(() => {});
      }
      host.dispatchEvent(new Event("studio:commands"));
    },
    true,
  );
} else {
  window.addEventListener("storage", syncTheme);
}

const root = document.getElementById("workbench")!;
const requested = root.dataset.demo;
const active =
  requested === "mini-route" || requested === "csr" ? requested : "use-state";

// Keep the action in the existing toolbar, including in fullscreen. CodeMirror
// only renders a viewport, so use its document for the complete edited file.
function FileActions() {
  const [toolbar, setToolbar] = useState<Element | null>(null);
  const [label, setLabel] = useState("复制");
  const [saved, setSaved] = useState("存为片段");
  useLayoutEffect(() => {
    setToolbar(root.querySelector(".sandpack-workbench__commands"));
  }, []);
  useLayoutEffect(() => {
    if (label === "复制") return;
    const timer = setTimeout(() => setLabel("复制"), 1800);
    return () => clearTimeout(timer);
  }, [label]);
  useLayoutEffect(() => {
    if (saved === "存为片段") return;
    const timer = setTimeout(() => setSaved("存为片段"), 1800);
    return () => clearTimeout(timer);
  }, [saved]);
  function currentView() {
    const editor = root.querySelector<HTMLElement>(".cm-editor");
    return editor && EditorView.findFromDOM(editor);
  }
  function capture() {
    const view = currentView();
    const file = root.querySelector<HTMLButtonElement>(
      "[role=tab][aria-selected=true] button",
    )?.title;
    if (!file || !view) return setSaved("保存失败");
    const ext = file.split(".").pop()!;
    const ok = save({
      id: crypto.randomUUID(),
      title: demos[active].label + " · " + file.replace(/^\//, ""),
      updated: Date.now(),
      code: view.state.doc.toString(),
      stdin: "",
      notes: "",
      language: ext === "js" ? "javascript" : ext,
      source:
        new URL("../../playground/?demo=" + active, location.href).pathname +
        "?demo=" +
        active,
      article: demos[active].label,
    });
    setSaved(ok ? "已存本机" : "保存失败");
  }
  async function copy() {
    const view = currentView();
    try {
      if (!view) throw new Error("Editor unavailable");
      await navigator.clipboard.writeText(view.state.doc.toString());
      setLabel("已复制");
    } catch {
      setLabel("复制失败");
    }
  }
  return (
    toolbar &&
    createPortal(
      <>
        <button
          type="button"
          className="sandpack-workbench__command copy-file"
          onClick={capture}
          title="将当前文件存为本机代码片段"
          aria-label="将当前文件存为本机代码片段"
        >
          <span role="status">{saved}</span>
        </button>
        <button
          type="button"
          className="sandpack-workbench__command copy-file"
          onClick={copy}
          title="复制当前文件"
          aria-label="复制当前文件"
        >
          <span role="status">{label}</span>
        </button>
      </>,
      toolbar,
    )
  );
}

createRoot(root).render(
  <>
    <SandpackPlayground {...demos[active]} />
    <FileActions />
  </>,
);
