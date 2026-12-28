import { one, all, home, make, icon, notice } from "./ui.js";

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = make("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;left:-200vw;top:20px";
    document.body.append(area);
    area.select();
    try {
      return document.execCommand("copy");
    } finally {
      area.remove();
    }
  }
}
function backLink() {
  if (!document.referrer) return;
  const previous = new URL(document.referrer);
  if (previous.origin !== location.origin || !previous.pathname.startsWith(home))
    return;
  const part = previous.pathname.slice(home.length);
  const label = {
    "": "列表",
    "search/": "搜索结果",
    "archives/": "归档",
    "saved/": "收藏夹",
    "about/": "关于",
    "playground/": "实验室",
  }[part];
  if (!label && !/^(tags|categories)\//.test(part)) return;
  const link = one("[data-back]");
  link.href = previous.href;
  one("span", link).textContent =
    "返回" + (previous.searchParams.has("q") ? "搜索结果" : label || "列表");
}
function tableOfContents() {
  const menu = one("#aside .toc");
  if (!menu) return;
  const items = all("a", menu)
    .map((link) => ({
      link,
      heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
    }))
    .filter((i) => i.heading);
  if (!items.length) return;
  const mobile = one(".mobiletoc details");
  mobile.addEventListener("click", (e) => {
    if (e.target.closest("a")) mobile.open = false;
  });
  let current,
    queued = false;
  function follow() {
    queued = false;
    if (!menu.clientHeight) return;
    let active = items[0].link;
    for (const { heading, link } of items) {
      if (heading.getBoundingClientRect().top > 146) break;
      active = link;
    }
    if (active === current) return;
    current?.classList.remove("here");
    current = active;
    active.classList.add("here");
    if (
      active.offsetTop < menu.scrollTop ||
      active.offsetTop > menu.scrollTop + menu.clientHeight - 32
    )
      menu.scrollTop = active.offsetTop - 18;
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(follow);
    }
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  follow();
}
let styles;
function editorStyles() {
  return (styles ??= new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = home + "embed/assets/lab.css";
    link.onload = resolve;
    link.onerror = () => {
      link.remove();
      styles = undefined;
      reject(new Error("加载编辑器样式失败"));
    };
    document.head.append(link);
  }));
}

function codeBlocks(article) {
  const examples = JSON.parse(one("#article-labs")?.textContent || "[]");
  for (const [i, pre] of all("pre", article).entries()) {
    let block = pre.closest("[data-td-code]");
    if (!block) {
      block = make("div");
      pre.before(block);
      block.append(pre);
    }
    if (block.classList.contains("codebox")) continue;
    block.classList.add("codebox");
    block.id ||= "snippet-" + (i + 1);
    const marker = block.previousElementSibling;
    const code = pre.textContent.replace(/\n$/, "");
    // Only the Markdown lab marker opts in. A language tag is for highlighting.
    const meta = examples[marker?.dataset.studioLab];
    const data =
      meta && marker.id === meta.anchor && meta.code.trim() === code.trim()
        ? meta
        : null;
    const lang =
      data?.language ||
      block.dataset.tdLanguage ||
      one("code", pre)?.dataset.lang ||
      "plaintext";
    const bar = make("div", "chapterbar");
    const label = make("span", "", lang.toUpperCase());
    const clipboard = make("button", "navbtn");
    const actions = make("div", "actions");
    actions.append(clipboard);
    bar.append(label, actions);
    block.prepend(bar);

    let current = code;
    const copyLabel = (done = false) =>
      clipboard.replaceChildren(
        icon(done ? "check" : "copy"),
        done ? "已复制" : "复制",
      );
    copyLabel();
    clipboard.dataset.copy = "";
    clipboard.onclick = async () => {
      if (await copy(current)) {
        copyLabel(true);
        setTimeout(copyLabel, 1600);
      } else notice("请手动选择代码复制");
    };
    if (!data) continue;

    const edit = make("button", "navbtn");
    const run = make("button", "navbtn run-snippet");
    run.title = "运行或停止 · ⌘Enter / Ctrl+Enter";
    actions.prepend(edit);
    if (/^(python|py|js|javascript)$/i.test(lang)) clipboard.before(run);
    const caption = make("div", "snippet-info");
    block.append(caption);
    const host = make("div", "inline-host");
    host.id = "edit-snippet-" + i;
    edit.setAttribute("aria-controls", host.id);
    bar.after(host);
    let lastBar;
    function paint({
      value,
      open,
      running = false,
      dirty = false,
      active = value.code,
    }) {
      current = active;
      // Typing updates the captured code without rebuilding the toolbar.
      const state = [
        open,
        running,
        dirty && !open,
        value.code !== data.code,
        value.entry,
        value.files?.length,
      ].join("/");
      if (open && lastBar === state) return;
      lastBar = state;
      block.classList.toggle("editing", open);
      block.classList.toggle("revised", value.code !== data.code);
      edit.setAttribute("aria-expanded", String(open));
      label.textContent =
        lang.toUpperCase() +
        (value.entry ? " · " + (value.files.length + 1) + " 个文件" : "") +
        (dirty && !open ? " · 草稿" : "");
      if (value.entry) {
        run.title = "运行 " + value.entry + " · ⌘Enter / Ctrl+Enter";
        clipboard.title = "复制当前文件";
      }
      edit.replaceChildren(icon(open ? "down" : "edit"), open ? "收起" : "编辑");
      run.replaceChildren(icon(running ? "close" : "play"), running ? "停止" : "运行");
      caption.replaceChildren();
      if (open) return;
      for (const [title, text] of [
        ["输入", value.stdin],
        ["笔记", value.notes],
      ]) {
        if (!text) continue;
        const item = make("div");
        item.append(make("span", "", title), make("div", "", text));
        caption.append(item);
      }
    }
    paint({ value: data, open: false });
    async function load(start) {
      edit.disabled = run.disabled = true;
      block.setAttribute("aria-busy", "true");
      try {
        const [{ mount }] = await Promise.all([
          import(home + "embed/assets/inline.js"),
          editorStyles(),
        ]);
        const heading = all("h1,h2,h3,h4,h5,h6", article)
          .filter(
            (h) => h.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING,
          )
          .at(-1);
        const title =
          heading?.textContent.trim().replace(/^\d+(?:\.\d+)*[.、]?\s+/, "") ||
          one(".posttitle").textContent.trim() + " · " + (i + 1);
        mount(host, { data, lang, title, paint, edit, run, start });
      } catch {
        notice("代码编辑器加载失败，请刷新重试");
      } finally {
        edit.disabled = run.disabled = false;
        block.removeAttribute("aria-busy");
      }
    }
    edit.onclick = () => load(false);
    run.onclick = () => load(true);
  }
}
function demos(article) {
  for (const [i, frame] of all("iframe[data-src]", article).entries()) {
    const box = make("div", "embed");
    const title = make("div", "wide");
    const button = make("button", "navbtn", "运行示例");
    const hint = make("div", "minor", "代码将发送给 Sandpack 运行，请勿填写密钥。");
    const chevron = icon("down");
    frame.id ||= "studio-demo-" + (i + 1);
    hint.id = frame.id + "-hint";
    button.dataset.demo = "";
    button.setAttribute("aria-controls", frame.id);
    button.setAttribute("aria-describedby", hint.id);
    button.setAttribute("aria-expanded", "false");
    button.append(chevron);
    title.append(make("strong", "", frame.title), button);
    frame.hidden = true;
    frame.before(box);
    box.append(title, hint, frame);
    button.onclick = () => {
      // Keep the same browsing context and CodeMirror document across toggles.
      frame.hidden = !frame.hidden;
      if (!frame.hasAttribute("src")) frame.src = frame.dataset.src;
      button.setAttribute("aria-expanded", String(!frame.hidden));
      chevron.style.transform = frame.hidden ? "" : "rotate(180deg)";
      button.replaceChildren(frame.hidden ? "继续编辑" : "收起示例", chevron);
    };
  }
}
function pictures(article) {
  const dialog = one("#light"),
    full = one("#full");
  dialog.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => full.removeAttribute("src"));
  for (const image of all("img", article)) {
    function fallback() {
      const a = make("a", "fallback", (image.alt || "文章配图") + " · 查看原图 ↗");
      a.href = image.src;
      a.rel = "noopener";
      a.target = "_blank";
      if (image.parentElement?.matches("a")) image.parentElement.replaceWith(a);
      else image.replaceWith(a);
    }
    if (image.complete && !image.naturalWidth) {
      fallback();
      continue;
    }
    image.addEventListener("error", fallback, { once: true });
    if (image.closest("a")) continue;
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-label", "放大图片 " + image.alt);
    image.onclick = () => {
      full.src = image.currentSrc || image.src;
      full.alt = image.alt;
      dialog.showModal();
    };
    image.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        image.click();
      }
    };
  }
}
export function reader() {
  const article = one("#bodycopy");
  backLink();
  for (const table of all("table", article)) {
    if (table.closest(".td-table-scroll")) continue;
    const wrap = make("div", "tablewrap");
    wrap.tabIndex = 0;
    table.before(wrap);
    wrap.append(table);
  }
  codeBlocks(article);
  demos(article);
  pictures(article);
  tableOfContents();
  one("#copyURL").onclick = async () =>
    notice((await copy(location.href)) ? "文章链接已复制" : "请从地址栏复制链接");
  one("[data-top]").onclick = () => scrollTo(0, 0);
}
