import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { Editor, languages, normalize } from "./editor";
import { examples, demos } from "./examples";
import {
  discard,
  markdown,
  records,
  restore,
  save,
  type Entry,
  type Output,
} from "./records";
import { runCode } from "./runner";
import "./lab.css";

const keys = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
const params = new URLSearchParams(location.search);
const docs = records();
const goto = (query: string) => location.assign("?" + query);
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
const initial = () => {
  const id = params.get("note");
  if (id) {
    const saved = docs.find((e) => e.id === id);
    if (saved) return saved;
    return null;
  }
  if (params.has("new")) return newEntry();
  if (params.get("from") === "article") {
    try {
      const data = JSON.parse(sessionStorage.getItem("brucey.lab.import")!);
      if (!data) return null;
      const prev = docs.find((e) => e.source === data.source && e.code === data.code);
      if (prev) return prev;
      return { ...newEntry(), ...data, language: normalize(data.language) } as Entry;
    } catch {
      return null;
    }
  }
  const sample = params.get("example") || "";
  if (Object.hasOwn(examples, sample)) return examples[sample];
  return !demo && docs.length ? docs[0] : examples.prefix;
};
const start = initial();
const paths = {
  plus: "M5 12h14M12 5v14",
  copy: "M9 8h11v13H9zM15 5V3H4v13h2",
  play: "M6 4l13 8-13 8z",
  stop: "M5 5h14v14H5z",
  book: "M4 4a1 1 0 0 1 1-1h14v18H5a1 1 0 0 1-1-1zM8 3v18m4-13h4",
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
function Library({ active }: { active: string }) {
  const [q, filter] = useState("");
  const [all, refresh] = useState(records);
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
    [r.title, r.code, r.language, r.notes]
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
              JSON.stringify({ format: "brucey-lab-v1", entries: all }, null, 2),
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
          <a href={"?note=" + encodeURIComponent(r.id)}>
            <strong>{r.title || "未命名片段"}</strong>
            <small>
              {languages[r.language]?.[0] || r.language}　·　
              {new Date(r.updated).toLocaleDateString("zh-CN")}
            </small>
          </a>
          <button
            aria-label={"删除 " + (r.title || "未命名片段")}
            onClick={() => {
              if (!confirm("删除本机记录「" + (r.title || "未命名片段") + "」？"))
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
        <p>
          {all.length
            ? "没有匹配的记录"
            : "编辑示例或新建片段后，代码和笔记会保存在当前浏览器。"}
        </p>
      )}
    </div>
  );
}
function Lab() {
  const [entry, render] = useState(start || examples.prefix);
  const current = useRef(entry);
  const [menu, setMenu] = useState("");
  const [reading, setReading] = useState(false);
  const [pane, setPane] = useState("output");
  const [failed, setFailed] = useState(false);
  const [result, display] = useState<Output | undefined>(entry.result);
  const [fresh, setFresh] = useState(params.has("new"));
  const [running, setRunning] = useState(false);
  const stop = useRef<null | (() => void)>(null);
  const title = useRef<HTMLInputElement>(null);
  const isSample = Object.hasOwn(examples, entry.id);
  const status = failed
    ? "本机保存失败，请导出文件"
    : isSample
      ? "示例 · 编辑后自动保存为本机副本"
      : fresh
        ? "编辑后自动保存到本机"
        : "已保存到本机";
  const language = entry.language;
  const runnable = ["javascript", "python"].includes(language);
  const filename = entry.title.trim() || "untitled";
  const md = () => markdown(entry, result?.text);
  const persist = (next: Entry) => {
    const saved = save(next);
    setFailed(!saved);
    if (!saved) return false;
    setFresh(false);
    if (new URLSearchParams(location.search).get("note") !== next.id)
      history.replaceState(null, "", "?note=" + next.id);
    if (params.get("from") === "article")
      sessionStorage.removeItem("brucey.lab.import");
    return true;
  };
  function change(values: Partial<Entry>) {
    const prev = current.current;
    const next = { ...prev, ...values, updated: Date.now() };
    if (Object.hasOwn(examples, prev.id)) next.id = crypto.randomUUID();
    if ("language" in values || "code" in values || "stdin" in values) {
      stop.current?.();
      display(undefined);
      delete next.result;
    }
    current.current = next;
    render(next);
    return persist(next);
  }
  function execute() {
    if (stop.current) {
      stop.current();
      return;
    }
    const { language, code, stdin } = current.current;
    if (!code.trim() || (language !== "python" && language !== "javascript")) return;
    setRunning(true);
    display(undefined);
    setPane("output");
    const before = performance.now();
    stop.current = runCode(language, code, stdin, (text, error) => {
      stop.current = null;
      setRunning(false);
      const result = { text, error, elapsed: performance.now() - before };
      display(result);
      const next = { ...current.current, result };
      current.current = next;
      render(next);
      if (!Object.hasOwn(examples, next.id)) persist(next);
      if (matchMedia("(max-width:720px)").matches)
        requestAnimationFrame(() =>
          document.querySelector(".lab-console")?.scrollIntoView({ block: "nearest" }),
        );
    });
  }
  useEffect(() => {
    if (!demo && start && !isSample && !params.has("note")) {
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
          if (change({})) tell("已保存到本机");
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
    if (failed) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [failed]);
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
            {menu === "files" && <Library active={demo ? "" : entry.id} />}
          </div>
          <a className="lab-action primary" href="?new=1">
            <Icon name="plus" />
            新建片段
          </a>
        </div>
      </div>
      <div className="lab-tabs" aria-label="代码示例">
        {Object.entries(examples).map(([id, example]) => (
          <a
            key={id}
            aria-current={!demo && entry.id === id ? "page" : undefined}
            href={"?example=" + id}
          >
            <span>{example.title}</span>
            <span>{languages[example.language][0]}</span>
          </a>
        ))}
        {[...demos].map(([id, name]) => (
          <a
            key={id}
            aria-current={demo === id ? "page" : undefined}
            href={"?demo=" + id}
          >
            <span>{name}</span>
            <span>{shortNames[id]}</span>
          </a>
        ))}
      </div>
      <div id="lab-status" role="status" />
      {!start ? (
        <p className="lab-missing">
          当前浏览器中没有这条记录。<a href="?new=1">新建片段 →</a>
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
              {reading ? (
                <h2>{entry.title || "未命名片段"}</h2>
              ) : (
                <label className="lab-title">
                  <input
                    ref={title}
                    value={entry.title}
                    maxLength={160}
                    aria-label="片段标题"
                    placeholder="未命名片段"
                    onChange={(e) => change({ title: e.target.value })}
                  />
                </label>
              )}
              <div className="lab-tools">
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
                      <button onClick={() => copy(md())}>复制为 Markdown</button>
                      <button onClick={() => download(filename + ".md", md())}>
                        导出 Markdown
                      </button>
                      <button
                        onClick={() =>
                          download(
                            filename + "." + (languages[language]?.[1] || "txt"),
                            entry.code,
                          )
                        }
                      >
                        下载源文件
                      </button>
                      <button
                        onClick={() => {
                          const clone = {
                            ...entry,
                            id: crypto.randomUUID(),
                            title: filename + " · 副本",
                            updated: Date.now(),
                          };
                          if (save(clone)) goto("note=" + clone.id);
                          else tell("本机存储空间不足，请导出文件");
                        }}
                      >
                        另存副本
                      </button>
                    </div>
                  )}
                </div>
                {runnable && (
                  <button
                    className="lab-run"
                    disabled={!entry.code.trim()}
                    onClick={execute}
                    title={keys + " + Enter"}
                  >
                    <Icon name={running ? "stop" : "play"} />
                    {running ? "停止" : "运行"}
                  </button>
                )}
              </div>
            </div>
            <div className="lab-grid">
              <section className="lab-code">
                <div className="lab-bar">
                  {reading ? (
                    <span>{languages[language]?.[0] || language}</span>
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
                  <button title="复制代码" onClick={() => copy(entry.code)}>
                    <Icon name="copy" />
                    复制
                  </button>
                </div>
                <Editor
                  initial={entry.code}
                  language={language}
                  reading={reading}
                  onEdit={(code) => change({ code })}
                />
              </section>
              <div className="lab-side">
                {runnable && (!reading || running || result) && (
                  <section className="lab-console">
                    <div className="lab-bar">
                      <div className="lab-tools">
                        <button
                          aria-pressed={pane === "output" || reading}
                          onClick={() => setPane("output")}
                        >
                          输出
                        </button>
                        {!reading && (
                          <button
                            aria-pressed={pane === "input"}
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
                    {pane === "input" && !reading ? (
                      <textarea
                        spellCheck={false}
                        placeholder={
                          language === "python"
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
            {!runnable && <span>当前语言仅支持编辑和展示</span>}
            {entry.source && (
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

createRoot(document.getElementById("lab")!).render(<Lab />);
