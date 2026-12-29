import { createRoot } from "react-dom/client";
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useState,
} from "react";
import {
  ActionImpl,
  KBarProvider,
  KBarContext,
  getListboxItemId,
  KBarPortal,
  KBarSearch,
  KBarPositioner,
  KBarResults,
  useKBar,
  VisualState,
  type Action,
} from "kbar";
import { createIndex, loadSearch, match } from "../../../studio/assets/search.js";
import { loadLibrary, searchLibrary } from "./library";

const mount = document.getElementById("commands")!;
const home = document.body.dataset.home!;
const go = (path: string) => () => location.assign(path);
function Icon({ name }: { name: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <use href={"#i-" + name} />
    </svg>
  );
}

const actions: Action[] = [
  {
    id: "lab",
    name: "代码实验室",
    keywords: "lab playground 运行 编辑",
    icon: <Icon name="code" />,
    perform: go(home + "playground/"),
  },
  {
    id: "new-project",
    name: "新建项目",
    keywords: "project 多文件",
    icon: <Icon name="code" />,
    perform: go(home + "playground/?new=project"),
  },
  {
    id: "archive",
    name: "文章归档",
    keywords: "archive",
    icon: <Icon name="list" />,
    perform: go(home + "archives/"),
  },
  {
    id: "saved",
    name: "收藏夹",
    keywords: "saved 书签",
    icon: <Icon name="mark" />,
    perform: go(home + "saved/"),
  },
  {
    id: "theme",
    name: "切换深浅模式",
    keywords: "theme dark light 夜间 主题",
    icon: <Icon name="moon" />,
    perform: () => document.getElementById("theme")?.click(),
  },
  {
    id: "home",
    name: "首页",
    keywords: "home",
    icon: <Icon name="grid" />,
    perform: go(home),
  },
  {
    id: "about",
    name: "关于 BruceY",
    keywords: "about",
    icon: <Icon name="link" />,
    perform: go(home + "about/"),
  },
];
const action = (item: Action) => ActionImpl.create(item, { store: {} });
const sources = { article: "文章实验", repo: "独立笔记", local: "本机记录" };
let index: ReturnType<typeof createIndex> | undefined;
async function getIndex() {
  if (!index) {
    const catalog = document.getElementById("catalog");
    const posts = catalog
      ? JSON.parse(catalog.textContent!)
      : await fetch(mount.dataset.posts!).then((r) => r.json());
    try {
      index = await loadSearch(
        { index: mount.dataset.index, body: mount.dataset.body },
        posts,
      );
    } catch {
      return {
        data: createIndex([], [], posts),
        warning: "全文索引暂不可用，仅搜索标题和专题",
      };
    }
  }
  return { data: index, warning: "" };
}

function Results() {
  const { text, commands } = useKBar((state) => ({
    text: state.searchQuery.trim(),
    commands: state.actions,
  }));
  const [search, setSearch] = useState<Awaited<ReturnType<typeof getIndex>>>();
  const [library, setLibrary] = useState<Awaited<ReturnType<typeof loadLibrary>>>();
  useEffect(() => {
    // KBarPortal mounts these results on each open. Do not cache editable
    // records alongside the static full-text article index.
    loadLibrary()
      .then(setLibrary)
      .catch(() => setLibrary({ items: [], warning: "代码和笔记暂时无法加载" }));
    getIndex()
      .then(setSearch)
      .catch(() => setSearch({ data: [], warning: "文章暂时无法加载" }));
  }, []);
  const items = useMemo(() => {
    const q = text.toLowerCase();
    const contains = (s: string) => s.toLowerCase().includes(q);
    const found = Object.values(commands).filter((item) =>
      contains(item.name + " " + item.keywords),
    );
    const items: (ActionImpl | string)[] = [];
    if (found.length) items.push("快捷操作", ...found);
    const notes = library ? searchLibrary(library.items, text) : [];
    const limit = q ? 12 : 3;
    if (notes.length) {
      items.push(
        "代码与笔记",
        ...notes.slice(0, limit).map((n) =>
          action({
            id: "library:" + n.id,
            name: n.title || (n.entry ? "未命名项目" : "未命名片段"),
            subtitle: [
              n.label,
              n.files && n.files.length + 1 + " 个文件",
              sources[n.kind],
              n.article,
            ]
              .filter(Boolean)
              .join(" · "),
            icon: <Icon name="code" />,
            perform: go(n.href),
          }),
        ),
      );
      if (q && notes.length > limit)
        items.push(
          action({
            id: "library-all",
            name: "查看全部 " + notes.length + " 条代码与笔记",
            icon: <Icon name="search" />,
            perform: go(home + "playground/?q=" + encodeURIComponent(text)),
          }),
        );
    }
    if (search && q) {
      const hits = match(search.data, text);
      if (hits.length)
        items.push(
          "文章",
          ...hits.slice(0, 15).map(({ post, anchor, snippet }) =>
            action({
              id: post.url,
              name: post.title,
              subtitle: snippet || post.label + " · " + post.date,
              icon: (
                <img
                  src={post.cover}
                  data-fallback={post.fallback}
                  referrerPolicy="no-referrer"
                  alt=""
                />
              ),
              perform: go(post.url + (anchor ? "#" + encodeURIComponent(anchor) : "")),
            }),
          ),
        );
      if (hits.length > 15)
        items.push(
          action({
            id: "all",
            name: "查看全部 " + hits.length + " 篇结果",
            icon: <Icon name="search" />,
            perform: go(home + "search/?q=" + encodeURIComponent(text)),
          }),
        );
    }
    return items;
  }, [text, commands, library, search]);

  // An immediate Enter after an arrow key can precede the virtual list's
  // repaint. Use kbar's current action instead of the previous DOM selection.
  const { getState, query } = useContext(KBarContext);
  const latest = useRef({ items, text });
  latest.current = { items, text };
  useLayoutEffect(() => {
    const enter = (e: KeyboardEvent) => {
      if (
        e.key !== "Enter" ||
        e.isComposing ||
        !(e.target instanceof HTMLInputElement) ||
        e.target.id !== "kbar-search"
      )
        return;
      const { items, text } = latest.current;
      const { activeIndex } = getState();
      const item = items[activeIndex];
      const rendered = document.getElementById(getListboxItemId(activeIndex));
      if (
        e.target.value.trim() === text &&
        rendered?.getAttribute("aria-selected") === "true"
      )
        return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.target.value.trim() === text && typeof item !== "string" && item?.command) {
        item.command.perform(item);
        query.toggle();
      }
    };
    window.addEventListener("keydown", enter, true);
    return () => window.removeEventListener("keydown", enter, true);
  }, [getState, query]);
  return (
    <>
      {items.length ? (
        <KBarResults
          items={items}
          onRender={({ item, active }) =>
            typeof item === "string" ? (
              <div className="bar-label">{item}</div>
            ) : (
              <div className={"bar-item" + (active ? " current" : "")}>
                {item.icon}
                <span>
                  {item.id === "about" ? (
                    <>
                      关于{" "}
                      <svg
                        className="signature"
                        viewBox="0 0 565 246"
                        role="img"
                        aria-label="BruceY"
                      >
                        <use href="#brucey" />
                      </svg>
                    </>
                  ) : (
                    item.name
                  )}
                  {item.subtitle && <small>{item.subtitle}</small>}
                </span>
                {active && <b aria-hidden="true">↵</b>}
              </div>
            )
          }
        />
      ) : (
        <p className="bar-empty" role="status">
          {search && library ? "没有找到相关内容" : "正在搜索…"}
        </p>
      )}
      {library?.warning && (
        <p className="bar-label" role="status">
          {library.warning}
        </p>
      )}
      {search?.warning && (
        <p className="bar-label" role="status">
          {search.warning}
        </p>
      )}
    </>
  );
}

let open: (() => void) | undefined;
function Palette() {
  const { query, visible } = useKBar((state) => ({
    visible: state.visualState !== VisualState.hidden,
  }));
  useEffect(() => {
    open = () => {
      // All groups begin with a non-selectable heading.
      if (!document.getElementById("kbar-search")) query.setActiveIndex(1);
      query.toggle();
    };
    open();
  }, [query]);
  useEffect(() => {
    if (!visible) return;
    const main = document.querySelectorAll<HTMLElement>(
      "body > :is(main,header,footer,.skip)",
    );
    main.forEach((node) => (node.inert = true));
    return () => {
      main.forEach((node) => (node.inert = false));
      trigger?.focus({ preventScroll: true });
    };
  }, [visible]);
  return (
    <KBarPortal>
      <KBarPositioner className="bar-backdrop">
        <div
          className="bar-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="搜索与命令"
        >
          <div className="bar-input">
            <Icon name="search" />
            <KBarSearch
              id="kbar-search"
              aria-label="搜索文章、代码、笔记或命令"
              defaultPlaceholder="搜索文章、代码、笔记或命令"
              onKeyDown={(e) => {
                if (e.key === "Tab") e.preventDefault();
                if (e.nativeEvent.isComposing) e.stopPropagation();
              }}
            />
            <button onClick={query.toggle} aria-label="关闭命令面板">
              Esc
            </button>
          </div>
          <Results />
          <div className="bar-hint">↑ ↓　选择　　 ↵　打开</div>
        </div>
      </KBarPositioner>
    </KBarPortal>
  );
}

let trigger: HTMLElement | null;
let started = false;
export function toggle() {
  if (!document.getElementById("kbar-search"))
    trigger = document.activeElement as HTMLElement;
  if (open) return open();
  if (started) return;
  started = true;
  document.addEventListener("pointerdown", (e) => {
    if ((e.target as Element).classList.contains("bar-backdrop")) open?.();
  });
  createRoot(mount).render(
    <KBarProvider actions={actions} options={{ animations: { enterMs: 0, exitMs: 0 } }}>
      <Palette />
    </KBarProvider>,
  );
}
