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
function codeBlocks(article) {
  for (const [i, pre] of all("pre", article).entries()) {
    let block = pre.closest("[data-td-code]");
    if (!block) {
      block = make("div");
      pre.before(block);
      block.append(pre);
    }
    block.classList.add("codebox");
    const bar = make("div", "chapterbar");
    const lang =
      block.dataset.tdLanguage || one("code", pre)?.dataset.lang || "plaintext";
    const button = make("button", "navbtn");
    function label(done = false) {
      button.replaceChildren(icon(done ? "check" : "copy"), done ? "已复制" : "复制");
    }
    label();
    button.dataset.copy = "";
    button.onclick = async () => {
      if (await copy(pre.textContent)) {
        label(true);
        setTimeout(() => label(), 1600);
      } else notice("请手动选择代码复制");
    };
    block.id ||= "snippet-" + (i + 1);
    const lab = make("button", "navbtn");
    lab.append(icon("code"), "实验室");
    lab.title = "在代码实验室编辑副本";
    lab.onclick = () => {
      const title = one(".posttitle").textContent.trim();
      const heading = all("h1,h2,h3,h4,h5,h6", article)
        .filter(
          (h) => h.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING,
        )
        .at(-1);
      const label = heading?.textContent.trim().replace(/^\d+(?:\.\d+)*[.、]?\s+/, "");
      const entry = {
        title: label && label !== title ? label : title + " · " + (i + 1),
        code: pre.textContent,
        language: lang,
        source: location.pathname + "#" + encodeURIComponent(block.id),
        article: title,
      };
      try {
        sessionStorage.setItem("brucey.lab.import", JSON.stringify(entry));
        location.assign(home + "playground/?from=article");
      } catch {
        notice("浏览器存储不可用，请先复制代码");
      }
    };
    const actions = make("div", "actions");
    actions.append(lab, button);
    bar.append(make("span", "", lang.toUpperCase()), actions);
    block.prepend(bar);
  }
}
function demos(article) {
  for (const frame of all("iframe[data-src]", article)) {
    const box = make("div", "embed");
    const title = make("div", "wide");
    const link = make("a", "", "单独打开 ↗");
    const demo = frame.dataset.src.match(/\/embed\/(use-state|mini-route|csr)\//);
    link.href = demo ? home + "playground/?demo=" + demo[1] : frame.dataset.src;
    link.target = "_blank";
    link.rel = "noopener";
    title.append(make("strong", "", frame.title), link);
    const button = make("button", "mini", "加载互动示例");
    button.dataset.demo = "";
    button.append(icon("right"));
    frame.hidden = true;
    frame.before(box);
    box.append(title, button, frame);
    button.onclick = () => {
      frame.hidden = false;
      frame.src = frame.dataset.src;
      button.remove();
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
