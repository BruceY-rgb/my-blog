import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { languageInfo as languages, normalize } from "./language-info";
import { ProjectEditor, selectedFile } from "./project";
import { defaultEntry } from "../project-files.mjs";
import { examples, demos } from "./examples";
import {
  discard,
  detached,
  type Draft,
  markdown,
  records,
  restore,
  sameProject,
  snippetText,
  save,
  type Entry,
  type Output,
} from "./records";
import { runCode } from "./runner";
import {
  canWrite,
  listLabs,
  listNotes,
  saveNote,
  saveArticle,
  type RepoEntry,
} from "./repository";
import { articleQuery, openArticle, sameContent } from "./library-data";
import { Shelf, fromShelf } from "./shelf";
import "./lab.css";

const keys = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
const params = new URLSearchParams(location.search);
const docs: Draft[] = records();
const goto = (query: string) => location.assign(fromShelf("?" + query));
const newEntry = (): Entry => ({
  id: crypto.randomUUID(),
  title: "",
  language: "python",
  code: "",
  notes: "",
  stdin: "",
  updated: Date.now(),
});
const demo = demos.has(params.get("demo")!) ? params.get("demo") : null;
const inLibrary =
  !demo &&
  !["note", "repo", "example", "new", "article", "lab", "from"].some((key) =>
    params.has(key),
  );
const initial = (): Draft | null => {
  if (inLibrary) return null;
  const id = params.get("note");
  if (id) {
    const saved = docs.find((e) => e.id === id);
    if (saved) return saved;
    return null;
  }
  if (params.get("new") === "project") {
    const js = params.get("template") === "js";
    const language = js ? "javascript" : "python";
    return {
      ...newEntry(),
      language,
      entry: defaultEntry(language),
      code: js
        ? 'import { square } from "./math.js"\n\nconsole.log(square(6))'
        : "from tools import square\n\nprint(square(6))",
      files: [
        js
          ? { path: "math.js", code: "export function square(n) {\n  return n * n\n}" }
          : { path: "tools.py", code: "def square(n):\n    return n * n" },
      ],
    };
  }
  if (params.has("new")) return newEntry();
  if (params.get("from") === "article") {
    try {
      const data = JSON.parse(sessionStorage.getItem("brucey.lab.import")!);
      if (!data) return null;
      const prev = docs.find(
        (e) => e.source === data.source && e.code === data.code && sameProject(e, data),
      );
      if (prev) return prev;
      return { ...newEntry(), ...data, language: normalize(data.language) } as Entry;
    } catch {
      return null;
    }
  }
  const sample = params.get("example") || "";
  if (Object.hasOwn(examples, sample)) return examples[sample];
  return examples.prefix;
};
function openFile({ revision, ...file }: RepoEntry): Draft {
  const local: Draft[] = records();
  const clean = local.find(
    (draft) =>
      draft.repo?.id === file.id &&
      draft.repo.revision === revision &&
      !draft.repo.dirty &&
      sameContent(file, draft),
  );
  if (clean) return clean;
  // Preserve any divergent draft, including an older file opened in another tab.
  const id = local.some((r) => r.id === file.id) ? crypto.randomUUID() : file.id;
  return { ...file, id, repo: { id: file.id, revision, dirty: false } };
}

const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  plus: "M5 12h14M12 5v14",
  copy: "M9 8h11v13H9zM15 5V3H4v13h2",
  play: "M6 4l13 8-13 8z",
  stop: "M5 5h14v14H5z",
  book: "M4 4a1 1 0 0 1 1-1h14v18H5a1 1 0 0 1-1-1zM8 3v18m4-13h4",
  folder: "M3 5h7l2 2h9v12H3zM3 10h18",
  save: "M4 3h12l4 4v14H4zM8 3v6h7V3M8 21v-8h8v8",
  trash: "M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7",
  down: "m6 9 6 6 6-6",
  eye: "M2 12q10-16 20 0-10 16-20 0z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  edit: "m5 14 11-11 5 5-11 11-7 2zM14 5l5 5",
  arrow: "M5 19 19 5M7 5h12v12",
  console: "m4 6 6 6-6 6m8 0h8",
  more: "M4 12h.1M12 12h.1M20 12h.1",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3.5 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={["play", "stop"].includes(name) ? "currentColor" : "none"}
    >
      <path d={paths[name]} />
    </svg>
  );
}

function download(filename: string, content: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  link.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function tell(message: string) {
  const notice = document.getElementById("lab-status")!;
  notice.textContent = message;
  notice.getAnimations().forEach((a) => a.cancel());
  notice.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], {
    duration: 1900,
  });
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    tell("已复制");
  } catch {
    tell("无法访问剪贴板，请手动复制");
  }
}
function LocalRecords({ active }: { active: string }) {
  const [q, filter] = useState("");
  const [all, setAll] = useState(records);
  function refresh(rows: Draft[]) {
    setAll(rows);
    window.dispatchEvent(new Event("lab-records"));
  }
  const file = useRef<HTMLInputElement>(null);
  async function importFile(src: File) {
    try {
      const { added, full } = restore(await src.text());
      refresh(records());
      tell("已恢复 " + added + " 条记录" + (full ? "，本机存储已满" : ""));
    } catch {
      tell("请选择实验室导出的 JSON 备份");
    } finally {
      if (file.current) file.current.value = "";
    }
  }
  const list = all.filter((r) =>
    [r.title, r.language, snippetText(r)]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="lab-popup library">
      <input
        autoFocus
        type="search"
        aria-label="搜索本机记录"
        placeholder="搜索标题、代码或笔记"
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="lab-backup">
        <button
          disabled={!all.length}
          onClick={() =>
            download(
              "BruceY-Lab-" + new Date().toISOString().slice(0, 10) + ".json",
              JSON.stringify(
                { format: "brucey-lab-v1", entries: all.map(detached) },
                null,
                2,
              ),
            )
          }
        >
          备份全部 ({all.length})
        </button>
        <button onClick={() => file.current?.click()}>从备份恢复</button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          aria-label="选择实验室备份"
          hidden
          onChange={(e) => {
            const src = e.target.files?.[0];
            if (src) importFile(src);
          }}
        />
      </div>
      {list.map((r) => (
        <div key={r.id} className={"lab-file" + (active === r.id ? " chosen" : "")}>
          <a href={fromShelf("?note=" + encodeURIComponent(r.id))}>
            <strong>{r.title || (r.entry ? "未命名项目" : "未命名片段")}</strong>
            <small>
              {languages[r.language]?.[0] || r.language}
              {!!r.updated && "　·　" + new Date(r.updated).toLocaleDateString("zh-CN")}
              {canWrite && (r.repo?.dirty || r.origin?.dirty) && "　·　未同步"}
            </small>
          </a>
          <button
            aria-label={"删除 " + (r.title || (r.entry ? "未命名项目" : "未命名片段"))}
            onClick={() => {
              if (
                !confirm(
                  "删除本机记录「" +
                    (r.title || (r.entry ? "未命名项目" : "未命名片段")) +
                    "」？",
                )
              )
                return;
              discard(r.id);
              if (r.id === active) location.replace(location.pathname);
              else refresh(records());
            }}
          >
            <Icon name="trash" />
          </button>
        </div>
      ))}
      {!list.length && (
        <p role="status">
          {all.length ? "没有匹配的记录" : "编辑片段后会自动保存在当前浏览器。"}
        </p>
      )}
    </div>
  );
}
function Lab({ start, missing }: { start: Draft | null; missing?: string }) {
  const [entry, render] = useState<Draft>(start || examples.prefix);
  const current = useRef(entry);
  const [selected, select] = useState("");
  const active = selectedFile(entry, selected);
  const [menu, setMenu] = useState("");
  const [reading, setReading] = useState(false);
  const [pane, setPane] = useState("output");
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const inFlight = useRef(false);
  const [result, display] = useState<Output | undefined>(entry.result);
  const [fresh, setFresh] = useState(params.has("new"));
  const [running, setRunning] = useState(false);
  const stop = useRef<null | (() => void)>(null);
  const title = useRef<HTMLInputElement>(null);
  const isSample = Object.hasOwn(examples, entry.id);
  const status = failed
    ? "本机保存失败，请导出文件"
    : entry.origin
      ? !canWrite
        ? "静态预览 · 修改仅保留在本机"
        : entry.origin.dirty
          ? "已保存到本机 · 修改尚未写回文章"
          : "文章实验 · 已与原文同步"
      : canWrite && entry.repo
        ? entry.repo.dirty
          ? "已保存到本机 · 修改尚未写入仓库"
          : "仓库记录 · studio/notebooks/" + entry.repo.id + ".md"
        : isSample
          ? "示例 · 编辑后自动保存为本机副本"
          : fresh
            ? "编辑后自动保存到本机"
            : "已保存到本机";
  const language = normalize(entry.language);
  const saveLabel = entry.origin ? "写回文章" : "保存到仓库";
  const runnable = ["javascript", "python"].includes(language);
  const filename = entry.title.trim() || "untitled";
  const md = () => markdown(entry, result?.text);
  const persist = (next: Draft) => {
    const saved = save(next);
    setFailed(!saved);
    if (!saved) return false;
    setFresh(false);
    const query =
      next.origin && !next.origin.dirty
        ? articleQuery(next.origin.url, next.origin.key)
        : next.repo && !next.repo.dirty
          ? "repo=" + next.repo.id
          : "note=" + next.id;
    const address = fromShelf("?" + query);
    if (location.pathname + location.search !== address)
      history.replaceState(null, "", address);
    if (params.get("from") === "article")
      sessionStorage.removeItem("brucey.lab.import");
    return true;
  };
  function update(next: Draft, edited = true) {
    if (edited && next.origin) next.origin = { ...next.origin, dirty: true };
    if (edited && next.repo) next.repo = { ...next.repo, dirty: true };
    current.current = next;
    render(next);
    return persist(next);
  }
  function change(values: Partial<Entry>) {
    const prev = current.current;
    const next = { ...prev, ...values, updated: Date.now() };
    if (Object.hasOwn(examples, prev.id)) next.id = crypto.randomUUID();
    if (
      "language" in values ||
      "code" in values ||
      "stdin" in values ||
      "files" in values ||
      "entry" in values
    ) {
      stop.current?.();
      display(undefined);
      delete next.result;
    }
    return update(next);
  }
  function duplicate() {
    const clone = {
      ...detached(current.current),
      id: crypto.randomUUID(),
      title: filename + " · 副本",
      updated: Date.now(),
    };
    if (save(clone)) goto("note=" + clone.id);
    else tell("本机存储空间不足，请导出文件");
  }
  async function writeFile() {
    if (!canWrite || inFlight.current) return;
    const name =
      current.current.title.trim() ||
      (current.current.entry ? "未命名项目" : "未命名片段");
    if (current.current.origin && !current.current.origin.dirty) return;
    if (
      !current.current.origin &&
      (Object.hasOwn(examples, current.current.id) || current.current.title !== name)
    )
      change({ title: name });
    const snapshot = current.current;
    const { repo, origin } = snapshot;
    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const id = repo?.id ?? (uuid.test(snapshot.id) ? snapshot.id : crypto.randomUUID());
    inFlight.current = true;
    setSaving(true);
    setSaveError("");
    setMenu("");
    try {
      if (origin) {
        const saved = await saveArticle(origin, snapshot, origin.url);
        const dirty = !sameContent(current.current, snapshot);
        update(
          {
            ...current.current,
            source: origin.url + "#lab-" + saved.key.slice(4),
            origin: { url: origin.url, ...saved, dirty },
            updated: Date.now(),
          },
          false,
        );
        tell(dirty ? "已写回上一版，仍有新修改" : "已写回文章");
        return;
      }
      const file = await saveNote({ ...detached(snapshot), id }, repo?.revision);
      // The user may have continued typing while the write was in progress.
      const dirty = !sameContent(current.current, snapshot);
      const next = {
        ...current.current,
        updated: Date.now(),
        repo: { id: file.id, revision: file.revision, dirty },
      };
      current.current = next;
      render(next);
      persist(next);
      tell(dirty ? "已保存上一版，仍有新修改" : "已保存到仓库");
    } catch (error) {
      const message = error instanceof Error ? error.message : "写入仓库失败，请重试";
      setSaveError(message);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }
  function execute() {
    if (stop.current) {
      stop.current();
      return;
    }
    const { code, stdin } = current.current;
    const language = normalize(current.current.language);
    if (!code.trim() || (language !== "python" && language !== "javascript")) return;
    setRunning(true);
    display(undefined);
    setPane("output");
    const before = performance.now();
    stop.current = runCode(
      language,
      code,
      stdin,
      (text, error) => {
        stop.current = null;
        setRunning(false);
        const result = { text, error, elapsed: performance.now() - before };
        display(result);
        const next = { ...current.current, result };
        if (Object.hasOwn(examples, next.id)) {
          current.current = next;
          render(next);
        } else update({ ...next, updated: Date.now() }, false);
        if (matchMedia("(max-width:720px)").matches)
          requestAnimationFrame(() =>
            document
              .querySelector(".lab-console")
              ?.scrollIntoView({ block: "nearest" }),
          );
      },
      current.current,
    );
  }
  useEffect(() => {
    if (!demo && start && !isSample && !params.has("note") && !params.has("repo")) {
      if (params.get("from") === "article") persist(start);
      if (params.has("new")) title.current?.focus();
    }
    function keys(e: KeyboardEvent) {
      if (e.isComposing || document.querySelector("#kbar-search")) return;
      if (e.key === "Escape") {
        setMenu("");
        setReading(false);
      }
      if ((e.metaKey || e.ctrlKey) && !demo && start) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (!e.repeat) execute();
        }
        if (e.key.toLowerCase() === "s") {
          e.preventDefault();
          if (e.repeat) return;
          if (canWrite) void writeFile();
          else if (change({})) tell("已保存到本机");
        }
      }
    }
    function close(e: PointerEvent) {
      if (!(e.target as Element).closest(".lab-menu")) setMenu("");
    }
    document.addEventListener("keydown", keys, true);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", keys, true);
      document.removeEventListener("pointerdown", close);
      stop.current?.();
    };
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    if (failed || saving) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [failed, saving]);
  const toggle = (name: string) => setMenu(menu === name ? "" : name);
  const labName = demo ? demos.get(demo) : entry.title;
  const shortNames: Record<string, string> = {
    "use-state": "useState",
    "mini-route": "迷你路由",
    csr: "CSR",
  };

  return (
    <div className={reading ? "lab reading" : "lab"}>
      <div className="lab-mast">
        <h1 aria-label="代码实验室">
          Lab<span>.</span>
        </h1>
        <div className="lab-commands">
          {!inLibrary && (
            <a className="lab-action" href={fromShelf()}>
              <Icon name="back" />
              实验库
            </a>
          )}
          <div className="lab-menu">
            <button
              className="lab-action"
              aria-expanded={menu === "files"}
              onClick={() => toggle("files")}
            >
              <Icon name="book" />
              本机记录
              <Icon name="down" />
            </button>
            {menu === "files" && (
              <LocalRecords active={!start || demo ? "" : entry.id} />
            )}
          </div>
          <div className="lab-menu">
            <button
              className="lab-action"
              aria-expanded={menu === "project"}
              onClick={() => toggle("project")}
            >
              <Icon name="folder" />
              新建项目
              <Icon name="down" />
            </button>
            {menu === "project" && (
              <div className="lab-popup project-templates">
                <a href={fromShelf("?new=project")}>Python</a>
                <a href={fromShelf("?new=project&template=js")}>JavaScript</a>
              </div>
            )}
          </div>
          <a className="lab-action primary" href={fromShelf("?new=1")}>
            <Icon name="plus" />
            新建片段
          </a>
        </div>
      </div>
      {inLibrary && <Shelf />}
      {entry.origin && !inLibrary && (
        <div className="lab-origin">
          <a href={entry.source}>
            {entry.article}
            <Icon name="arrow" />
          </a>
          {entry.origin.key.startsWith("lab:") && (
            <code>{entry.origin.key.slice(4)}</code>
          )}
        </div>
      )}
      {(inLibrary || isSample || demo) && (
        <div className={inLibrary ? "shelf-examples" : ""}>
          {inLibrary && <h2>代码示例</h2>}
          <div className="lab-tabs" aria-label="代码示例">
            {Object.entries(examples).map(([id, example]) => (
              <a
                key={id}
                aria-current={
                  !inLibrary && !demo && entry.id === id ? "page" : undefined
                }
                href={fromShelf("?example=" + id)}
              >
                <span>{example.title}</span>
                <span>{languages[example.language][0]}</span>
              </a>
            ))}
            {[...demos].map(([id, name]) => (
              <a
                key={id}
                aria-current={demo === id ? "page" : undefined}
                href={fromShelf("?demo=" + id)}
              >
                <span>{name}</span>
                <span>{shortNames[id]}</span>
              </a>
            ))}
          </div>
        </div>
      )}
      <div id="lab-status" role="status" />
      {inLibrary ? null : !start ? (
        <p className="lab-missing">
          {missing || "当前浏览器中没有这条记录。"} <a href="?new=1">新建片段 →</a>
        </p>
      ) : demo ? (
        <section className="lab-demo">
          <iframe
            title={labName}
            key={demo}
            allow="fullscreen"
            src={"../embed/" + demo + "/"}
          />
          <p>示例通过 Sandpack 联网预览。选择「存为片段」可将当前文件保留在本机。</p>
        </section>
      ) : (
        <>
          <section className="lab-work">
            <div className="lab-top">
              {reading || entry.origin ? (
                <h2>{entry.title || (entry.entry ? "未命名项目" : "未命名片段")}</h2>
              ) : (
                <label className="lab-title">
                  <input
                    ref={title}
                    value={entry.title}
                    maxLength={160}
                    aria-label={entry.entry ? "项目标题" : "片段标题"}
                    placeholder={entry.entry ? "未命名项目" : "未命名片段"}
                    onChange={(e) => change({ title: e.target.value })}
                  />
                </label>
              )}
              <div className="lab-tools">
                {canWrite && !reading && (
                  <button
                    className="lab-save"
                    aria-busy={saving}
                    onClick={writeFile}
                    disabled={saving || (!!entry.origin && !entry.origin.dirty)}
                    title={saveLabel + " · " + keys + " S"}
                  >
                    <Icon name="save" />
                    {saving ? "保存中…" : saveLabel}
                  </button>
                )}
                <button
                  onClick={() => {
                    setReading(!reading);
                    setMenu("");
                  }}
                >
                  <Icon name={reading ? "edit" : "eye"} />
                  {reading ? "编辑" : "展示"}
                </button>
                <div className="lab-menu">
                  <button
                    aria-label="导出与另存"
                    title="导出与另存"
                    aria-expanded={menu === "more"}
                    onClick={() => toggle("more")}
                  >
                    <Icon name="more" />
                  </button>
                  {menu === "more" && (
                    <div className="lab-popup downloads" onClick={() => setMenu("")}>
                      {!reading && runnable && !entry.entry && (
                        <button
                          onClick={() =>
                            change({ entry: defaultEntry(language), files: [] })
                          }
                        >
                          转为多文件项目
                        </button>
                      )}
                      <button onClick={() => copy(md())}>复制为 Markdown</button>
                      <button onClick={() => download(filename + ".md", md())}>
                        导出 Markdown
                      </button>
                      <button
                        onClick={() =>
                          download(
                            active.path.split("/").pop() ||
                              filename + "." + (languages[language]?.[1] || "txt"),
                            active.code,
                          )
                        }
                      >
                        {entry.entry ? "下载当前文件" : "下载源文件"}
                      </button>
                      <button onClick={duplicate}>另存副本</button>
                    </div>
                  )}
                </div>
                {runnable && (
                  <button
                    className="lab-run"
                    disabled={!entry.code.trim()}
                    onClick={execute}
                    title={
                      (entry.entry ? "运行 " + entry.entry + " · " : "") +
                      keys +
                      " + Enter"
                    }
                  >
                    <Icon name={running ? "stop" : "play"} />
                    {running ? "停止" : "运行"}
                  </button>
                )}
              </div>
            </div>
            {saveError && (
              <div className="lab-save-error" role="alert">
                <span>{saveError}</span>
                <button onClick={duplicate}>另存本机副本</button>
                <button onClick={() => setSaveError("")}>关闭</button>
              </div>
            )}
            <div className="lab-grid">
              <section className="lab-code">
                <div className="lab-bar">
                  {reading || entry.origin || entry.entry ? (
                    <span>
                      {languages[language]?.[0] || language}
                      {entry.files && " · " + (entry.files.length + 1) + " 个文件"}
                    </span>
                  ) : (
                    <label className="lab-lang">
                      <select
                        aria-label="代码语言"
                        value={language}
                        onChange={(e) => change({ language: e.target.value })}
                      >
                        {!Object.hasOwn(languages, language) && (
                          <option value={language}>{language}</option>
                        )}
                        {Object.entries(languages).map(([id, [label]]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <Icon name="down" />
                    </label>
                  )}
                  <button
                    title={entry.entry ? "复制当前文件" : "复制代码"}
                    onClick={() => copy(active.code)}
                  >
                    <Icon name="copy" />
                    复制
                  </button>
                </div>
                <ProjectEditor
                  value={entry}
                  language={language}
                  reading={reading}
                  selected={selected}
                  select={select}
                  change={change}
                />
              </section>
              <div className="lab-side">
                {(runnable
                  ? !reading || running || result
                  : !reading && !!entry.origin) && (
                  <section className="lab-console">
                    <div className="lab-bar">
                      <div className="lab-tools">
                        {runnable && (
                          <button
                            aria-pressed={pane === "output" || reading}
                            onClick={() => setPane("output")}
                          >
                            输出
                          </button>
                        )}
                        {!reading && (
                          <button
                            aria-pressed={!runnable || pane === "input"}
                            onClick={() => setPane("input")}
                          >
                            输入{entry.stdin && <i />}
                          </button>
                        )}
                      </div>
                      {result && pane === "output" && (
                        <small>{result.elapsed.toFixed(0)} ms</small>
                      )}
                    </div>
                    {(!runnable || pane === "input") && !reading ? (
                      <textarea
                        spellCheck={false}
                        placeholder={
                          !runnable
                            ? "标准输入，每行一项"
                            : language === "python"
                              ? "每行对应一次 input()"
                              : "每行对应一次 readline()"
                        }
                        value={entry.stdin}
                        aria-label="标准输入"
                        onChange={(e) => change({ stdin: e.target.value })}
                      />
                    ) : (
                      <div className="lab-output" role="status">
                        {running ? (
                          <p>正在运行…</p>
                        ) : result ? (
                          <pre className={result.error ? "err" : ""}>
                            {result.text || "运行结束，没有输出"}
                          </pre>
                        ) : (
                          <div className="lab-idle">
                            <Icon name="console" />
                            <span>运行后在这里查看结果</span>
                            <kbd>{keys} ↵</kbd>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}
                {(!reading || entry.notes) && (
                  <section className="lab-notes">
                    {!reading && (
                      <div className="lab-bar">
                        <span>笔记</span>
                        <Icon name="edit" />
                      </div>
                    )}
                    {reading ? (
                      <p>{entry.notes}</p>
                    ) : (
                      <textarea
                        aria-label="学习笔记"
                        placeholder="记录思路、边界条件或下一次尝试…"
                        value={entry.notes}
                        onChange={(e) => change({ notes: e.target.value })}
                      />
                    )}
                  </section>
                )}
              </div>
            </div>
          </section>
          <div className="lab-statusline">
            <span className={failed ? "err" : ""}>{status}</span>
            {canWrite && entry.repo && (entry.source || result) && (
              <span>运行结果和来源链接仅存本机</span>
            )}
            {!runnable && <span>当前语言仅支持编辑和展示</span>}
            {entry.source && (!entry.origin || reading) && (
              <a href={entry.source}>
                {entry.article}
                <Icon name="arrow" />
              </a>
            )}
          </div>
        </>
      )}
    </div>
  );
}

async function mount() {
  const root = createRoot(document.getElementById("lab")!);
  const url = params.get("article");
  const key = params.get("lab");
  if (url !== null || key !== null) {
    root.render(
      <p className="lab-missing" role="status">
        正在读取文章实验…
      </p>,
    );
    try {
      const lab = (await listLabs()).find(
        (item) => item.url === url && item.key === key,
      );
      if (!lab) throw new Error("没有找到这段实验，原文可能已经调整。");
      root.render(<Lab start={openArticle(lab, records())} />);
    } catch (error) {
      root.render(
        <Lab
          start={null}
          missing={error instanceof Error ? error.message : "文章实验暂时无法读取"}
        />,
      );
    }
    return;
  }
  const id = params.get("repo");
  if (!id) return root.render(<Lab start={initial()} />);
  if (!canWrite)
    return root.render(<Lab start={null} missing="仓库记录仅在本地编辑服务中可用。" />);
  root.render(
    <p className="lab-missing" role="status">
      正在读取仓库记录…
    </p>,
  );
  try {
    const file = (await listNotes()).find((file) => file.id === id);
    if (!file) throw new Error("仓库中没有这条记录。");
    root.render(<Lab start={openFile(file)} />);
  } catch (error) {
    root.render(
      <Lab
        start={null}
        missing={error instanceof Error ? error.message : "读取仓库失败，请重试。"}
      />,
    );
  }
}
void mount();
