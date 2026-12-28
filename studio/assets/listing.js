import { all, one, view, home, make, icon, saved, paintSaved, notice } from "./ui.js";
import { loadSearch, match, highlight } from "./search.js";

// The same cards are rendered by Hugo on article and taxonomy pages, and
// created dynamically by search and filters. A cached 404 may predate this script.
function useFallback(image) {
  const fallback = image.dataset.fallback;
  if (!fallback) return;
  delete image.dataset.fallback;
  if (image.getAttribute("src") !== fallback) image.src = fallback;
}
document.addEventListener(
  "error",
  ({ target }) => {
    if (target instanceof HTMLImageElement) useFallback(target);
  },
  true,
);
for (const image of all("img[data-fallback]")) {
  if (image.complete && !image.naturalWidth) useFallback(image);
}

export function listing() {
  const source = one("#catalog"),
    posts = JSON.parse(source.textContent);
  const box = one("#q"),
    out = one("#results"),
    menu = one("#cats"),
    mast = one(".mast");
  const featured = posts
    .filter((p) => p.featured)
    .sort((a, b) => a.featured - b.featured);
  const size = Number(source.dataset.size);
  const mobile = matchMedia("(max-width:720px)");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const labels = new Map(posts.map((post) => [post.topic, post.label]));
  const topics = [...labels.keys()];
  const isHome = view === "home",
    isSaved = view === "marks";
  const initial = new URLSearchParams(location.search);
  let topic = labels.has(initial.get("topic")) ? initial.get("topic") : "";
  let latest = isHome && initial.get("new") === "1";
  let grid = initial.has("view") ? initial.get("view") === "grid" : isHome;
  // A real link back to a list opens a fresh document. Preserve its position
  // and expanded results just as the browser does for a history traversal.
  const returnKey = "brucey.studio.return";
  let restore = history.state;
  try {
    const prev = JSON.parse(sessionStorage.getItem(returnKey));
    if (prev && prev.from === location.href && prev.to === document.referrer)
      restore = prev;
    sessionStorage.removeItem(returnKey);
  } catch {}
  let limit = restore?.limit || size;
  let selected = -1,
    composing = false,
    index,
    pending,
    request = 0;
  const inCollection = (p) => !isSaved || saved.has(p.url);
  box.value = initial.get("q") || "";
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) one("kbd").textContent = "Ctrl K";

  function remember() {
    const params = new URLSearchParams();
    if (topic) params.set("topic", topic);
    if (box.value) params.set("q", box.value);
    if (latest) params.set("new", "1");
    if (grid !== isHome) params.set("view", grid ? "grid" : "list");
    const url = location.pathname + (params.size ? "?" + params : "");
    history.replaceState({ limit, y: scrollY }, "", url);
  }
  function leaving(href) {
    remember();
    const next = new URL(href, location.href);
    next.hash = "";
    try {
      sessionStorage.setItem(
        returnKey,
        JSON.stringify({ from: location.href, to: next.href, limit, y: scrollY }),
      );
    } catch {}
  }
  function warm() {
    if (!pending)
      pending = loadSearch(source.dataset, posts)
        .then((data) => (index = data))
        .catch((error) => {
          pending = null;
          console.warn("Search index unavailable", error);
          return null;
        });
    return pending;
  }
  function button(cls, label, action, active = false) {
    const b = make("button", cls, label);
    b.type = "button";
    b.onclick = action;
    if (active) b.classList.add("active");
    return b;
  }
  function closeMenu() {
    if (!one("#pop")) return;
    one("#pop").hidden = true;
    one("#more").setAttribute("aria-expanded", "false");
  }
  function controls() {
    const q = box.value.trim();
    const meta = one("#archiveMeta");
    if (meta) {
      const label =
        topic || (isSaved ? "本机收藏" : view === "archive" ? "文章归档" : "全文搜索");
      const n = posts.filter(
        (p) => inCollection(p) && (!topic || topic === p.topic),
      ).length;
      meta.textContent = label + "　/　" + n + " 篇";
    }
    const pick = (t) => {
      topic = topic === t ? "" : t;
      latest = false;
      refresh();
    };
    const items = document.createDocumentFragment();
    for (const [i, title] of (isHome ? ["精选", "最新"] : ["全部"]).entries()) {
      const b = button(
        "pill",
        title,
        () => {
          topic = "";
          box.value = "";
          latest = !!i;
          refresh();
        },
        !topic && latest === !!i && !q,
      );
      if (title === "精选") b.prepend(icon("star"));
      b.dataset.which = i;
      items.append(b);
    }
    const num = mobile.matches ? 0 : 4;
    for (const t of topics.slice(0, num)) {
      const b = button("pill", labels.get(t), () => pick(t), topic === t);
      b.dataset.cat = t;
      items.append(b);
    }
    const other = topics.slice(num);
    if (other.length) {
      const wrap = make("div", "morewrap"),
        pop = make("div", "pop");
      pop.id = "pop";
      pop.hidden = true;
      const active = other.includes(topic);
      const more = button(
        "topic",
        active ? labels.get(topic) : mobile.matches ? "专题" : "更多",
        () => {
          pop.hidden = !pop.hidden;
          more.setAttribute("aria-expanded", String(!pop.hidden));
        },
        active,
      );
      more.id = "more";
      more.setAttribute("aria-expanded", "false");
      more.setAttribute("aria-controls", "pop");
      more.append(icon("down"));
      for (const t of other) {
        const b = button("", t, () => pick(t), topic === t);
        b.dataset.cat = t;
        b.append(
          make(
            "small",
            "",
            posts.filter((p) => p.topic === t && inCollection(p)).length,
          ),
        );
        pop.append(b);
      }
      wrap.append(more, pop);
      items.append(wrap);
    }
    menu.replaceChildren(items);
    for (const b of all("[data-cat],[data-which]", menu))
      b.setAttribute("aria-pressed", String(b.classList.contains("active")));
    one("#scope").hidden = !topic;
    one("#scope span").textContent = labels.get(topic) || "";
    one("#key").hidden = !!box.value;
    one("#clearQ").hidden = !box.value;
    one("#modes").hidden = !!q;
    for (const b of all("#modes button")) {
      const active = (b.dataset.view === "grid") === grid;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    }
  }
  function list(rows, tiles = false) {
    const section = make("section", tiles ? "layout" : "list");
    for (const { post, anchor, snippet, words } of rows) {
      const card = one("#card").content.firstElementChild.cloneNode(true);
      card.className = tiles ? "tile" : "row";
      one("a", card).href = post.url + (anchor ? "#" + encodeURIComponent(anchor) : "");
      const image = one("img", card);
      image.dataset.fallback = post.fallback;
      image.src = post.cover;
      for (const time of all("time", card))
        time.textContent = post.date.startsWith("1970.") ? "日期待补" : post.date;
      for (const span of all(".line>span,.byline span", card))
        span.textContent = post.label;
      highlight(one("h3", card), post.title, words);
      const p = one("p", card);
      p.hidden = !post.empty && !snippet;
      highlight(p, snippet || "暂无正文", words);
      one("[data-save]", card).dataset.save = post.url;
      section.append(card);
    }
    return section;
  }
  function reset() {
    topic = "";
    latest = false;
    grid = isHome;
    box.value = "";
    refresh();
    box.focus();
  }
  function empty() {
    const noSaved = isSaved && !saved.size;
    const area = make("section", "noresults");
    const art = make("div", "fall");
    art.setAttribute("aria-hidden", "true");
    for (const char of "{·}") {
      const letter = make("i", "", char);
      if (one(".noresults", out)) letter.style.animation = "none";
      art.append(letter);
    }
    let help = "缩短关键词，或者换一个主题试试。";
    if (noSaved) help = "点一下文章旁边的书签，稍后可以在这里接着读。";
    else if (topic)
      help = box.value.trim()
        ? "试试移除当前专题，保留搜索词。"
        : "试试移除当前专题，查看其他收藏。";
    area.append(
      art,
      make("h3", "", noSaved ? "还没有收藏" : "没有匹配的文章"),
      make("p", "", help),
    );
    const choices = make("div");
    if (noSaved) {
      const link = make("a", "mini", "浏览精选");
      link.href = home;
      choices.append(link);
    } else {
      if (topic)
        choices.append(
          button("mini", box.value.trim() ? "搜索全部专题" : "移除专题", () => {
            topic = "";
            refresh();
          }),
        );
      choices.append(button("mini", "重置", reset));
    }
    area.append(choices);
    return area;
  }
  async function refresh({ more = false, initial = false } = {}) {
    const current = ++request;
    const previousY = initial ? restore?.y : 0;
    if (!initial && !more) limit = size;
    selected = -1;
    const q = box.value.trim();
    controls();
    if (!initial) remember();
    if (q && !index) {
      out.setAttribute("aria-busy", "true");
      const ready = await warm();
      if (request !== current) return;
      if (!ready) notice("全文索引加载失败，暂按标题和专题搜索");
    }
    out.removeAttribute("aria-busy");
    const scoped = (p) => inCollection(p) && (!topic || topic === p.topic);
    const rows =
      q && index
        ? match(index, q).filter((r) => scoped(r.post))
        : posts
            .filter(
              (p) =>
                scoped(p) &&
                (!q || (p.title + p.topic).toLowerCase().includes(q.toLowerCase())),
            )
            .map((post) => ({ post }));
    const fragment = document.createDocumentFragment();
    if (q) {
      const stats = make("div", "stats");
      stats.setAttribute("role", "status");
      stats.append(
        make("span", "", "找到 " + rows.length + " 篇相关文章"),
        button("", "清除筛选", reset),
      );
      fragment.append(stats);
    }
    const picks = isHome && !topic && !q && !latest;
    const monthly = view === "archive" && !q && !grid;
    // Default views already have complete server-rendered HTML.
    if (!(initial && ((picks && grid) || (monthly && !topic)))) {
      if (!rows.length) fragment.append(empty());
      else if (picks) {
        fragment.append(
          list(
            featured.map((post) => ({ post })),
            grid,
          ),
          one("#recent").content.cloneNode(true),
          list(rows.slice(0, 7)),
        );
      } else if (view === "archive" && q) {
        fragment.append(list(rows));
      } else if (monthly) {
        const groups = new Map();
        for (const r of rows) {
          const month = r.post.date.slice(0, 7);
          if (!groups.has(month)) groups.set(month, []);
          groups.get(month).push(r);
        }
        for (const [month, group] of groups) {
          const title = month.startsWith("1970")
            ? "日期待补"
            : month.slice(0, 4) + " 年 " + Number(month.slice(5)) + " 月";
          fragment.append(make("h2", "groupLabel", title), list(group));
        }
      } else {
        fragment.append(list(rows.slice(0, limit), grid && !q));
        if (limit < rows.length) {
          const next = button(
            "mini",
            "继续浏览　" + limit + " / " + rows.length,
            () => {
              limit += size;
              refresh({ more: true });
            },
          );
          next.id = "morePosts";
          next.append(icon("down"));
          fragment.append(next);
        }
      }
      out.replaceChildren(fragment);
      if (!q && !initial && !more && !reduceMotion.matches)
        out.animate?.([{ opacity: 0.75 }, { opacity: 1 }], { duration: 200 });
    }
    paintSaved(out);
    if (previousY) requestAnimationFrame(() => scrollTo(0, previousY));
  }
  if (mast) {
    const awaken = () =>
      mast.classList.toggle(
        "engaged",
        document.activeElement === box || mast.matches(":hover,:focus-within"),
      );
    for (const e of ["pointerenter", "pointerleave", "focusin", "focusout"])
      mast.addEventListener(e, awaken);
    box.addEventListener("focus", awaken);
    box.addEventListener("blur", awaken);
    one(".cat").onclick = () => {
      const candidates = posts.filter((p) => !p.empty);
      if (candidates.length) {
        const url = candidates[Math.floor(Math.random() * candidates.length)].url;
        leaving(url);
        location.assign(url);
      }
    };
  }
  box.addEventListener("focus", warm);
  box.oncompositionstart = () => (composing = true);
  box.oncompositionend = () => {
    composing = false;
    refresh();
  };
  box.oninput = (e) => {
    if (!composing && !e.isComposing) refresh();
  };
  box.onkeydown = async (e) => {
    if (e.isComposing || composing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (box.value) {
        box.value = "";
        refresh();
      } else box.blur();
    } else if (e.key === "Backspace" && !box.value && topic) {
      topic = "";
      refresh();
    } else if (["ArrowUp", "ArrowDown", "Enter"].includes(e.key) && box.value.trim()) {
      e.preventDefault();
      const current = request;
      if (pending) await pending;
      if (current !== request) return;
      const links = all(".row .line", out);
      if (!links.length) return;
      if (e.key === "Enter") {
        links[Math.max(0, selected)].click();
        return;
      }
      selected =
        e.key === "ArrowUp"
          ? selected <= 0
            ? links.length - 1
            : selected - 1
          : (selected + 1) % links.length;
      links.forEach((link, i) =>
        link.closest(".row").classList.toggle("highlight", i === selected),
      );
      links[selected].scrollIntoView({ block: "nearest" });
    }
  };
  one("#scope").onclick = () => {
    topic = "";
    refresh();
    box.focus();
  };
  one("#clearQ").onclick = () => {
    box.value = "";
    refresh();
    box.focus();
  };
  for (const b of all("#modes button"))
    b.onclick = () => {
      grid = b.dataset.view === "grid";
      refresh();
    };
  mobile.addEventListener("change", controls);
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".morewrap")) closeMenu();
    const link = e.target.closest("#results a.line");
    if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) leaving(link.href);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && one("#pop:not([hidden])")) {
      closeMenu();
      one("#more").focus();
    }
  });
  if (isSaved) document.addEventListener("savedchange", () => refresh({ more: true }));
  refresh({ initial: true });
  if (view === "search" && !box.value) box.focus();
}
