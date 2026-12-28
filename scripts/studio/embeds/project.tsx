import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { checkProject } from "../project-files.mjs";
import { Editor } from "./editor";
import type { Snippet } from "./repository";

const icons = {
  tree: "M3 4h18v16H3zM9 4v16",
  file: "M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5",
  folder: "M3 5h7l2 2h9v12H3zM3 10h18",
  entry: "M6 4l13 8-13 8z",
  add: "M5 12h14M12 5v14",
  rename: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4",
  remove: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export function selectedFile(value: Snippet, path: string) {
  return (
    value.files?.find((f) => f.path === path) ?? {
      path: value.entry ?? "",
      code: value.code,
    }
  );
}

type Props = {
  value: Snippet;
  language: string;
  reading: boolean;
  inline?: boolean;
  selected: string;
  select: (path: string) => void;
  change: (delta: Partial<Snippet>) => void;
};
const actions = { add: "新建文件", rename: "重命名", remove: "删除文件" };
type Action = keyof typeof actions;

export function ProjectEditor({
  value,
  language,
  reading,
  inline,
  selected,
  select,
  change,
}: Props) {
  const { entry, files = [] } = value;
  const folded = inline && reading;
  const { path, code } = selectedFile(value, folded ? "" : selected);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [tree, setTree] = useState(true);
  const [action, setAction] = useState<Action>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    if (!entry || folded) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const narrow = contentRect.width < 550;
      if (contentRect.width && compact !== narrow) {
        setCompact(narrow);
        setTree(!narrow);
      }
    });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, [entry, folded, compact]);
  useLayoutEffect(() => {
    if (reading) setAction(undefined);
  }, [reading]);
  useLayoutEffect(() => {
    const bar = tabs.current;
    const active = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (bar && active) {
      const left = active.offsetLeft;
      if (left < bar.scrollLeft) bar.scrollLeft = left;
      else if (left + active.offsetWidth > bar.scrollLeft + bar.clientWidth)
        bar.scrollLeft = left + active.offsetWidth - bar.clientWidth;
    }
  }, [path, tree, folded]);

  const editor = (
    <Editor
      initial={code}
      language={language}
      reading={reading}
      wrap={inline}
      file={path}
      entry={entry}
      files={value.files}
      onEdit={(text) =>
        change(
          path === (entry ?? "")
            ? { code: text }
            : {
                files: files.map((f) => (f.path === path ? { path, code: text } : f)),
              },
        )
      }
    />
  );
  if (!entry) return editor;
  const paths = [entry, ...files.map((f) => f.path)];
  const isEntry = path === entry;
  function choose(next: string) {
    setAction(undefined);
    select(next);
    if (compact) setTree(false);
  }
  function apply() {
    if (!action) return;
    const next = name.trim();
    const delta =
      action === "add"
        ? { files: [...files, { path: next, code: "" }] }
        : action === "remove"
          ? { files: files.filter((f) => f.path !== path) }
          : isEntry
            ? { entry: next }
            : { files: files.map((f) => (f.path === path ? { ...f, path: next } : f)) };
    try {
      checkProject({ language, entry, files, ...delta });
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    change(delta);
    choose(action === "remove" ? "" : next);
  }
  function fileButton(file: string, tab = false) {
    const main = entry === file;
    const label = file + (main ? " · 运行入口" : "");
    const duplicate =
      tab && paths.some((p) => p !== file && basename(p) === basename(file));
    return (
      <button
        type="button"
        key={file}
        title={label}
        aria-label={label}
        aria-pressed={file === path}
        onClick={() => choose(file)}
      >
        {main ? <Icon name="entry" /> : !tab && <Icon name="file" />}
        <span>{duplicate ? file : basename(file)}</span>
      </button>
    );
  }
  function branch(prefix = ""): ReactNode {
    const seen = new Set<string>();
    return paths
      .filter((p) => p.startsWith(prefix))
      .map((file) => {
        const part = file.slice(prefix.length).split("/")[0];
        if (file === prefix + part) return fileButton(file);
        if (seen.has(part)) return null;
        seen.add(part);
        const dir = prefix + part + "/";
        return (
          <details open key={dir}>
            <summary title={dir}>
              <Icon name="folder" />
              <span>{part}</span>
            </summary>
            <div>{branch(dir)}</div>
          </details>
        );
      });
  }
  return (
    <div className="project" ref={root} data-compact={compact}>
      {!folded && (
        <>
          <div className="project-bar">
            <button
              type="button"
              title="文件树"
              aria-label="文件树"
              aria-expanded={tree}
              onClick={() => setTree(!tree)}
            >
              <Icon name="tree" />
            </button>
            <div className="project-tabs" ref={tabs} role="group" aria-label="文件标签">
              {paths.map((p) => fileButton(p, true))}
            </div>
            {!reading && (
              <div className="project-tools">
                {(Object.keys(actions) as Action[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    title={actions[key]}
                    aria-label={actions[key]}
                    disabled={isEntry && key === "remove"}
                    aria-pressed={action === key}
                    onClick={() => {
                      setName(key === "add" ? "" : path);
                      setError("");
                      setAction(action === key ? undefined : key);
                    }}
                  >
                    <Icon name={key} />
                  </button>
                ))}
              </div>
            )}
          </div>
          {!reading && action && (
            <form
              className="project-form"
              key={action}
              onSubmit={(e) => {
                e.preventDefault();
                apply();
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setAction(undefined);
              }}
            >
              {action === "remove" ? (
                <span>删除 {path}？</span>
              ) : (
                <input
                  autoFocus
                  value={name}
                  aria-label="文件路径"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  placeholder={
                    language === "python" ? "如 tools/calc.py" : "如 tools/calc.js"
                  }
                  onChange={(e) => {
                    setName(e.target.value);
                    setError("");
                  }}
                />
              )}
              <button
                type="button"
                autoFocus={action === "remove"}
                onClick={() => setAction(undefined)}
              >
                取消
              </button>
              <button type="submit">{actions[action]}</button>
              {error ? (
                <span role="alert">{error}</span>
              ) : (
                action === "rename" && <small>改名后请同步修改引用路径。</small>
              )}
            </form>
          )}
        </>
      )}
      <div className="project-body">
        {!folded && tree && (
          <div className="project-tree" role="group" aria-label="项目文件">
            {branch()}
          </div>
        )}
        {editor}
      </div>
    </div>
  );
}
