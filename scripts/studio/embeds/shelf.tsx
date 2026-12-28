import { useEffect, useState } from "react";
import { loadLibrary, searchLibrary, type LibraryItem } from "./library";
import { SnippetPreview } from "./preview";
import { snippetText } from "./records";
import { canWrite } from "./repository";
import "./shelf.css";

const categories = {
  all: "全部",
  article: "文章实验",
  repo: "独立笔记",
  local: "本机草稿",
};
type Category = keyof typeof categories;
const params = new URLSearchParams(location.search);
const keys = ["q", "lang", "source", "kind"] as const;
type Filters = Record<(typeof keys)[number], string>;
const initial: Filters = {
  q: params.get("q") ?? "",
  lang: params.get("lang") ?? "",
  source: params.get("source") ?? "",
  kind: params.get("kind") ?? "",
};
const empty = { q: "", lang: "", source: "", kind: "" };
function withFilters(href: string, values: Filters) {
  const url = new URL(href, location.href);
  for (const key of keys) {
    if (values[key]) url.searchParams.set(key, values[key]);
    else url.searchParams.delete(key);
  }
  return url.pathname + url.search;
}
export function fromShelf(query = "") {
  return withFilters(location.pathname + query, initial);
}

function Glyph({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <use href={"#i-" + name} />
    </svg>
  );
}

function Row({ item, filters }: { item: LibraryItem; filters: Filters }) {
  const id = item.key?.startsWith("lab:") ? item.key.slice(4) : "";
  const words = filters.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = words.length ? snippetText(item) : "";
  const lower = text.toLowerCase();
  const hit = words.find((word) => lower.includes(word));
  const offset = hit ? lower.indexOf(hit) : -1;
  const start = Math.max(0, offset - 18, text.lastIndexOf("\n", offset) + 1);
  const excerpt = hit ? (
    <>
      {text.slice(start, offset)}
      <mark>{text.slice(offset, offset + hit.length)}</mark>
      {text.slice(offset + hit.length, offset + 120)}
    </>
  ) : (
    item.notes.trim() ||
    item.entry ||
    (item.code && item.code.split("\n").length + " 行代码")
  );
  return (
    <li className="shelf-row">
      <SnippetPreview code={item.code} language={item.language} />
      <div className="shelf-description">
        <div className="shelf-meta">
          <span>{item.label}</span>
          {item.files && <small>{item.files.length + 1} 个文件</small>}
          {id && <code>{id}</code>}
          {item.dirty && <span className="pending">未同步</span>}
        </div>
        <a href={withFilters(item.href, filters)} className="shelf-open">
          {item.title || (item.entry ? "未命名项目" : "未命名片段")}
        </a>
        {excerpt && <p>{excerpt}</p>}
      </div>
      <div className="shelf-source">
        <small>{categories[item.kind]}</small>
        {item.source && item.article ? (
          <a href={item.source} title={item.article}>
            <span>{item.article}</span>
            <Glyph name="link" />
          </a>
        ) : (
          <span>{item.kind === "repo" ? "studio/notebooks" : "此浏览器"}</span>
        )}
      </div>
      <Glyph name="right" />
    </li>
  );
}

function Select({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: Map<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="shelf-select" data-filled={!!value}>
      <span>{options.get(value) || (value ? "已移除" : name)}</span>
      <Glyph name="down" />
      <select
        value={value}
        aria-label={name}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{name}</option>
        {value && !options.has(value) && <option value={value}>已移除</option>}
        {[...options].map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Shelf() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLibrary>>>();
  const [filters, setFilters] = useState(initial);
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    let ticket = 0;
    const refresh = async () => {
      const request = ++ticket;
      const next = await loadLibrary().catch(() => ({
        items: [],
        warning: "暂时无法读取实验库",
      }));
      if (request === ticket) setData(next);
    };
    let timer: number;
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(refresh, 160);
    };
    const events = ["focus", "pageshow", "storage", "lab-records"];
    events.forEach((name) => window.addEventListener(name, schedule));
    void refresh();
    return () => {
      ticket++;
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, schedule));
    };
  }, []);

  function filter(next: Partial<Filters>) {
    const values = { ...filters, ...next };
    setFilters(values);
    setLimit(30);
    history.replaceState(null, "", withFilters(location.pathname, values));
  }
  const { q, lang, kind, source } = filters;
  const items = data?.items ?? [];
  const languages = new Map(items.map((item) => [item.language, item.label]));
  const articles = new Map<string, string>();
  for (const item of items) {
    if (item.kind === "article" && item.url && item.article)
      articles.set(item.url, item.article);
  }
  const titles = new Set<string>();
  const repeated = new Set<string>();
  for (const name of articles.values()) {
    if (titles.has(name)) repeated.add(name);
    titles.add(name);
  }
  for (const [url, name] of articles) {
    if (repeated.has(name))
      articles.set(
        url,
        name +
          " · " +
          decodeURIComponent(url.slice(document.body.dataset.home!.length)),
      );
  }
  const matching = searchLibrary(items, q).filter(
    (item) => (!lang || item.language === lang) && (!source || item.url === source),
  );
  const found = matching.filter((item) => !kind || item.kind === kind);
  const active = !!(q || lang || kind || source);
  return (
    <section className="shelf" aria-label="实验库">
      <div className="shelf-toolbar">
        <div className="shelf-tabs" role="group" aria-label="记录类型">
          {(Object.keys(categories) as Category[]).map((k) => {
            if (!canWrite && k === "repo") return null;
            const category = k === "all" ? "" : k;
            return (
              <button
                key={k}
                aria-pressed={category === kind}
                onClick={() =>
                  filter({ kind: category, source: k === "repo" ? "" : source })
                }
              >
                {categories[k]}
                {data && (
                  <small>
                    {k === "all"
                      ? matching.length
                      : matching.filter((i) => i.kind === k).length}
                  </small>
                )}
              </button>
            );
          })}
        </div>
        <div className="shelf-filters">
          <div className="shelf-search">
            <Glyph name="search" />
            <input
              type="search"
              autoComplete="off"
              value={q}
              placeholder="搜索代码、文件或笔记"
              aria-label="搜索代码、文件、笔记或文章"
              onChange={(e) => filter({ q: e.target.value })}
            />
            {q && (
              <button aria-label="清除搜索" onClick={() => filter({ q: "" })}>
                <Glyph name="close" />
              </button>
            )}
          </div>
          <Select
            name="所有语言"
            options={languages}
            value={lang}
            onChange={(lang) => filter({ lang })}
          />
          <Select
            name="来源文章"
            options={articles}
            value={source}
            onChange={(source) =>
              filter({ source, kind: source && kind !== "article" ? "" : kind })
            }
          />
        </div>
      </div>
      {!data ? (
        <p className="shelf-message" role="status">
          正在读取实验库…
        </p>
      ) : (
        <>
          {data.warning && (
            <p className="shelf-warning" role="alert">
              {data.warning}
            </p>
          )}
          <span className="shelf-count" role="status">
            {found.length} 条记录
          </span>
          {found.length ? (
            <>
              <ul className="shelf-list">
                {found.slice(0, limit).map((item) => (
                  <Row key={item.id} item={item} filters={filters} />
                ))}
              </ul>
              {found.length > limit && (
                <button className="shelf-more" onClick={() => setLimit(limit + 30)}>
                  显示更多 ↓
                </button>
              )}
            </>
          ) : (
            <div className="shelf-message">
              <p>
                {!q && !source && !lang && kind === "repo"
                  ? "还没有独立笔记"
                  : !q && !source && !lang && kind === "local"
                    ? "还没有本机草稿"
                    : active
                      ? "没有匹配的代码或笔记"
                      : "实验库还是空的"}
              </p>
              {active && <button onClick={() => filter(empty)}>清除筛选</button>}
              <a href={withFilters("?new=1", filters)}>新建片段 →</a>
              <a href={withFilters("?new=project", filters)}>新建项目 →</a>
            </div>
          )}
        </>
      )}
    </section>
  );
}
