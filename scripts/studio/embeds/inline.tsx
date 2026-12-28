import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { normalize } from "./language-info";
import { ProjectEditor, selectedFile } from "./project";
import { sameProject } from "./records";
import { runCode } from "./runner";
import {
  canWrite,
  saveArticle,
  saveNote,
  type Target,
  type Snippet,
} from "./repository";
import { formatLab } from "../lab-format.mjs";

type Props = {
  host: HTMLElement;
  data: Snippet & Partial<Target>;
  title: string;
  lang: string;
  edit: HTMLButtonElement;
  run: HTMLButtonElement;
  start: boolean;
  paint: (state: {
    value: Snippet;
    active: string;
    open: boolean;
    running: boolean;
    dirty: boolean;
  }) => void;
};
type Panel = "输出" | "输入" | "笔记";
const equal = (a: Snippet, b: Snippet) =>
  sameProject(a, b) && a.code === b.code && a.notes === b.notes && a.stdin === b.stdin;

function Inline({ host, data, title, lang, edit, run, start, paint }: Props) {
  const language = normalize(lang);
  const runnable = language === "python" || language === "javascript";
  const [target, setTarget] = useState<Target | null>(
    canWrite && data.key && data.revision
      ? { key: data.key, revision: data.revision }
      : null,
  );
  const [value, setValue] = useState<Snippet>({
    code: data.code,
    entry: data.entry,
    files: data.files,
    stdin: data.stdin,
    notes: data.notes,
  });
  const [selected, select] = useState("");
  const [saved, setSaved] = useState<Snippet>(value);
  const [open, setOpen] = useState(true);
  const [panel, setPanel] = useState<Panel>(
    start ? "输出" : value.notes || !runnable ? "笔记" : "输入",
  );
  const [result, setResult] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const notebook = useRef<{ id: string; revision: string; value: Snippet } | null>(
    null,
  );
  const [status, setStatus] = useState("");
  const latest = useRef(value);
  latest.current = value;
  const changed = !equal(value, saved);
  const dirty = changed && !(notebook.current && equal(value, notebook.current.value));

  function execute() {
    if (stop.current) return stop.current();
    if (!runnable) return;
    setOpen(true);
    setPanel("输出");
    setRunning(true);
    setResult(null);
    stop.current = runCode(
      language,
      value.code,
      value.stdin,
      (text, error) => {
        stop.current = null;
        setRunning(false);
        setResult({ text: text || "运行完成，没有输出。", error });
      },
      value,
    );
  }
  function change(delta: Partial<Snippet>) {
    if (delta.notes === undefined) {
      stop.current?.();
      setResult(null);
    }
    setValue({ ...value, ...delta });
    setStatus("");
  }

  async function persist(article: boolean) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      if (!canWrite) {
        const id = "snippet-" + crypto.randomUUID().slice(0, 8);
        await navigator.clipboard.writeText(formatLab({ ...value, language, id }));
        setStatus("已复制 Markdown");
      } else if (article && target) {
        const updated = await saveArticle(target, value);
        setSaved(value);
        setTarget(updated);
        setStatus(
          equal(latest.current, value) ? "已写回文章" : "已写回上一版，仍有新修改",
        );
      } else {
        const file = await saveNote(
          {
            ...value,
            id: notebook.current?.id ?? crypto.randomUUID(),
            title,
            language,
            updated: Date.now(),
          },
          notebook.current?.revision,
        );
        notebook.current = { id: file.id, revision: file.revision, value };
        setStatus(
          equal(latest.current, value) ? "已保存到仓库笔记" : "笔记已保存，仍有新修改",
        );
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "保存失败");
      if ((!article || !target) && (error as { status?: number })?.status === 409)
        notebook.current = null;
    } finally {
      setBusy(false);
    }
  }

  // Keep the article toolbar in place so focus and scroll position survive
  // the first dynamic import, subsequent runs, and collapse/expand cycles.
  useLayoutEffect(() => {
    paint({
      value,
      open,
      running,
      dirty,
      active: selectedFile(value, open ? selected : "").code,
    });
    edit.onclick = () => {
      if (open) stop.current?.();
      setOpen(!open);
      if (!open)
        requestAnimationFrame(() =>
          host
            .querySelector<HTMLElement>(".cm-content")
            ?.focus({ preventScroll: true }),
        );
    };
    run.onclick = execute;
    function shortcut(e: KeyboardEvent) {
      if (!open || e.isComposing || e.altKey || e.shiftKey || !(e.metaKey || e.ctrlKey))
        return;
      if (e.key === "Enter" && runnable) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) execute();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat && (!target || changed)) void persist(!!target);
      }
    }
    const box = host.parentElement!;
    box.addEventListener("keydown", shortcut, true);
    return () => box.removeEventListener("keydown", shortcut, true);
  });
  useEffect(() => {
    if (start) execute();
    else host.querySelector<HTMLElement>(".cm-content")?.focus({ preventScroll: true });
    return () => stop.current?.();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!open || !running || panel !== "输出") return;
    host.querySelector(".inline-output")?.scrollIntoView({ block: "nearest" });
  }, [running, open, panel]);

  const panels: Panel[] = runnable ? ["输出", "输入", "笔记"] : ["笔记", "输入"];
  return (
    <>
      <ProjectEditor
        value={value}
        language={language}
        reading={!open}
        inline
        selected={selected}
        select={select}
        change={change}
      />
      {open && (
        <div className="snippet-bottom">
          <div className="inline-tabs">
            {panels.map((name) => (
              <button
                key={name}
                aria-pressed={panel === name}
                onClick={() => setPanel(name)}
              >
                {name}
                {((name === "笔记" && value.notes) ||
                  (name === "输入" && value.stdin)) && <i />}
              </button>
            ))}
          </div>
          {panel === "输出" ? (
            <div role="status" className="inline-output" data-error={result?.error}>
              {running ? "运行中…" : result ? <pre>{result.text}</pre> : "尚未运行"}
            </div>
          ) : (
            <textarea
              key={panel}
              rows={3}
              spellCheck={false}
              aria-label={panel === "输入" ? "标准输入" : "实验笔记"}
              placeholder={
                panel === "输入"
                  ? "每行一项，按读取顺序输入"
                  : "记录思路、边界条件或调试过程"
              }
              value={panel === "输入" ? value.stdin : value.notes}
              onChange={(e) =>
                change(
                  panel === "输入"
                    ? { stdin: e.target.value }
                    : { notes: e.target.value },
                )
              }
            />
          )}
          <div className="inline-save">
            <span role="status">
              {busy ? "正在保存…" : status || (dirty ? "有未保存的修改" : "")}
            </span>
            <button disabled={busy} onClick={() => persist(false)}>
              {!canWrite
                ? "复制 Markdown"
                : notebook.current
                  ? "更新笔记"
                  : target
                    ? "另存笔记"
                    : "保存到仓库"}
            </button>
            {target && (
              <button
                className="write-article"
                title="将代码、输入和笔记写回本地文章 · ⌘S / Ctrl+S"
                disabled={!changed || busy}
                onClick={() => persist(true)}
              >
                写回文章
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
export function mount(host: HTMLElement, props: Omit<Props, "host">) {
  createRoot(host).render(<Inline host={host} {...props} />);
}
