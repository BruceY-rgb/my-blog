import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import matter from "gray-matter";
import { parse } from "parse5";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { createIndex, match } from "../../studio/assets/search.js";
import { routeFor } from "./content.mjs";
import { parseLabs, labContents } from "./lab-markdown.mjs";

const root = resolve(import.meta.dirname, "../..");
const source = resolve(root, "src/content/posts");
const output = resolve(root, ".hugo-studio/public");
const read = (file) => readFileSync(file, "utf8");
const errors = new Set();
const warnings = new Set();

if (!existsSync(resolve(output, "rss.xml"))) {
  throw new Error("缺少 .hugo-studio/public/rss.xml，请先构建 Hugo 站点。");
}

// Compare directory entries instead of existsSync: a Mac may accept URLs with
// the wrong capitalization, while a static Linux server will return a 404.
const files = new Set(
  readdirSync(output, { recursive: true }).map((f) => f.normalize()),
);
for (const file of files) {
  if (!file.endsWith(".html")) continue;
  const html = read(resolve(output, file));
  if (
    html.includes('name="studio-lab-endpoint"') ||
    html.includes('id="article-sources"')
  )
    errors.add(file + " 静态构建不应包含本地保存接口或预览标记");
}
const rss = read(resolve(output, "rss.xml"));
const valid = XMLValidator.validate(rss);
if (valid !== true) throw new Error(`RSS 格式错误：${valid.err.msg}`);
const { channel } = new XMLParser({ parseTagValue: false }).parse(rss).rss;
const home = new URL(channel.link);
if (home.href !== "https://brucey-rgb.github.io/my-blog/")
  errors.add(`RSS 站点地址异常：${home.href}`);

const posts = new Map();
for (const file of readdirSync(source, { recursive: true })) {
  if (!file.endsWith(".md")) continue;
  const { data, content } = matter(read(resolve(source, file)));
  if (!data.title || !data.date) throw new Error(`${file} 缺少 date 或 title`);
  // Use the original permalink as the oracle even if the adapter changes later.
  const path = (
    data.legacyPath
      ? data.legacyPath.replace(/^\/+|\/+$/g, "") + "/"
      : routeFor(file, data)
  ).normalize();
  if (posts.has(path)) errors.add(`文章地址重复：${file} 和 ${posts.get(path).file}`);
  posts.set(path, {
    file,
    cover: data.cover,
    content,
    title: data.title,
    draft:
      data.draft === true ||
      data.published === false ||
      Date.parse(data.publishDate ?? data.publishdate ?? data.date) > Date.now() ||
      Date.parse(data.expiryDate ?? data.expirydate) <= Date.now(),
  });
}
const published = [...posts.keys()].filter((path) => !posts.get(path).draft);
if (!published.length) throw new Error("没有找到公开文章。");

// Match the public experiment catalog against the source and the per-page
// rendering. Reject extra fields such as notebook ids and filesystem paths.
const catalogFile = "embed/labs.json";
const catalogLabs = files.has(catalogFile)
  ? JSON.parse(read(resolve(output, catalogFile)))
  : [];
const labsByAnchor = new Map();
const labFields = [
  "url",
  "key",
  "revision",
  "language",
  "code",
  "stdin",
  "notes",
  "title",
  "article",
  "date",
  "anchor",
];
for (const entry of catalogLabs) {
  const project = typeof entry.entry === "string" && Array.isArray(entry.files);
  if (
    Object.keys(entry).length !== labFields.length + (project ? 2 : 0) ||
    labFields.some((k) => typeof entry[k] !== "string") ||
    !entry.url?.startsWith(home.pathname) ||
    !entry.title ||
    !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)
  ) {
    errors.add("实验索引包含无效字段或非站内地址");
    continue;
  }
  const path = internalPath(entry.url);
  const id = path + "#" + entry.anchor;
  if (labsByAnchor.has(id) || !posts.has(path) || posts.get(path).draft)
    errors.add("实验索引中存在重复或未发布的实验 " + id);
  labsByAnchor.set(id, entry);
}

function internalPath(target, from = "") {
  const url = new URL(target, new URL(from, home));
  if (url.origin !== home.origin) return null;
  if (!url.pathname.startsWith(home.pathname)) {
    errors.add(`${from} → 不在 ${home.pathname} 内：${url.pathname}`);
    return null;
  }
  return decodeURIComponent(url.pathname.slice(home.pathname.length)).normalize();
}

function checkCollection(name, rows) {
  const found = new Set();
  for (const row of rows) {
    const url = row.ref || row.link || row.url;
    const path = internalPath(url);
    const post = posts.get(path);
    if (!post || post.draft) errors.add(`${name} 含非公开文章：${url}`);
    else if (row.title !== post.title) errors.add(`${name} 标题不符：${post.file}`);
    if (found.has(path)) errors.add(`${name} 链接重复：${url}`);
    found.add(path);
  }
  for (const path of published) {
    if (!found.has(path)) errors.add(`${name} 缺少 ${path}`);
  }
  return found.size;
}

const items = [channel.item ?? []].flat();
for (const item of items) {
  if (!URL.canParse(item.link) || Number.isNaN(Date.parse(item.pubDate))) {
    errors.add(`RSS 条目缺少有效的完整链接或日期：${item.title}`);
  }
}
const feedCount = checkCollection("RSS", items);
const redirects = JSON.parse(read(resolve(root, "src/data/legacy-redirects.json"))).map(
  ({ from }) => from.replace(/\/+$/, "") + "/",
);

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}
const attr = (node, name) => node.attrs.find((a) => a.name === name)?.value;
const text = (node) => node.value ?? (node.childNodes ?? []).map(text).join("");
const pageFile = (path) => (!path || path.endsWith("/") ? path + "index.html" : path);
const anchors = new Map();
const fragments = [];
let images = 0;
let frames = 0;
let searchCount = 0;

// Follow the URLs emitted by Hugo instead of picking up stale fingerprints
// from older builds. OINK splits large indexes into metadata and body files.
function checkCatalog(nodes) {
  const script = nodes.find((n) => attr(n, "id") === "catalog");
  if (!script) {
    errors.add("首页缺少文章目录");
    return;
  }
  const catalog = JSON.parse(text(script));
  checkCollection("首页目录", catalog);
  const commands = nodes.find((n) => attr(n, "id") === "commands");
  const source = commands && internalPath(attr(commands, "data-posts"));
  if (
    !source ||
    !files.has(source) ||
    JSON.stringify(JSON.parse(read(resolve(output, source)))) !==
      JSON.stringify(catalog)
  )
    errors.add("命令面板的文章目录与首页不一致");
  for (const row of catalog) {
    const cover = posts.get(internalPath(row.url))?.cover;
    if (
      typeof cover === "string" &&
      /^https:\/\//i.test(cover.trim()) &&
      URL.canParse(cover) &&
      !new URL(cover).username &&
      !new URL(cover).password &&
      row.cover !== new URL(cover).href
    )
      errors.add(`${row.title} 封面未读取原始 cover`);
    for (const src of [row.cover, row.fallback]) {
      if (!src || (!src.startsWith("https://") && !files.has(internalPath(src))))
        errors.add(`${row.title} 缺少封面：${src}`);
    }
  }
  const index = internalPath(attr(script, "data-index"));
  if (!files.has(index)) {
    errors.add(`找不到 OINK 搜索索引：${index}`);
    return;
  }
  const rows = JSON.parse(read(resolve(output, index)));
  searchCount = checkCollection("搜索索引", rows);
  for (const row of rows) {
    for (const section of row.sections ?? []) {
      fragments.push([index, pageFile(internalPath(row.ref)), section.id]);
    }
  }
  const body = attr(script, "data-body");
  if (body && !files.has(internalPath(body))) {
    errors.add(`缺少搜索正文：${body}`);
    return;
  }
  const extra = body ? JSON.parse(read(resolve(output, internalPath(body)))) : [];
  const indexData = createIndex(rows, extra, catalog);
  for (const entry of indexData) {
    if (
      entry.chunks.some((chunk) => chunk.raw.startsWith("�") || chunk.raw.endsWith("�"))
    ) {
      errors.add("搜索索引小节截断了 UTF-8 字符：" + entry.post.title);
    }
  }
  // Smoke-test a CJK heading without constraining future article edits.
  const route = indexData.find((d) =>
    d.post.url.endsWith("/full-stack/frontendRoute/"),
  );
  const heading = route?.chunks.find((chunk) => chunk.heading.includes("地址栏"));
  if (heading) {
    const [hit] = match([route], "地址栏");
    if (hit?.anchor !== heading.id || !hit.snippet?.includes("地址栏"))
      errors.add("搜索未定位到含有“地址栏”的小节");
  }
}

function checkPage(path, post) {
  const file = pageFile(path);
  if (post?.draft) {
    if (files.has(file)) errors.add(`草稿已生成公开页面：${post.file}`);
    return;
  }
  if (!files.has(file)) {
    errors.add(`缺少页面：${file}`);
    return;
  }
  const nodes = [...elements(parse(read(resolve(output, file))))];
  if (!path) checkCatalog(nodes);
  if ((post && !post.draft) || ["", "about/", "playground/"].includes(path)) {
    const canonical = nodes.find(
      (node) => node.tagName === "link" && attr(node, "rel") === "canonical",
    );
    const url = canonical && new URL(attr(canonical, "href"), home);
    if (!url || url.origin !== home.origin || internalPath(url.href) !== path)
      errors.add(file + " 规范链接与发布地址不符");
  }
  if (redirects.includes(path)) {
    const refresh = nodes.find(
      (n) => attr(n, "http-equiv")?.toLowerCase() === "refresh",
    );
    const target = refresh && attr(refresh, "content")?.match(/url\s*=\s*(.+)$/i)?.[1];
    if (!target || internalPath(target, path) !== "archives/") {
      errors.add(`${path} 没有跳转至归档页`);
    }
  }
  anchors.set(file, new Set(nodes.map((n) => attr(n, "id")).filter(Boolean)));
  for (const n of nodes) {
    const link = ["a", "link"].includes(n.tagName);
    const target = link ? attr(n, "href") : attr(n, "src") || attr(n, "data-src");
    if (!target || target === "#") continue;
    const dest = internalPath(target, path);
    if (dest === null) continue;
    const destFile = pageFile(dest);
    if (!files.has(destFile)) {
      errors.add(`${file} → ${n.tagName} 目标缺失：${target}`);
    }
    if (n.tagName === "a" && target.includes("#")) {
      fragments.push([
        file,
        destFile,
        decodeURIComponent(target.slice(target.indexOf("#") + 1)),
      ]);
    }
  }
  if (!post) return;
  if (
    nodes.some(
      (n) =>
        ["script", "link"].includes(n.tagName) &&
        /\/embed\/(?:assets|python)\//.test(attr(n, "src") || attr(n, "href") || ""),
    )
  )
    errors.add(post.file + " 正文首屏不应预加载实验室资源");
  const title = nodes.find(
    (n) => n.tagName === "h1" && attr(n, "class")?.split(/\s+/).includes("posttitle"),
  );
  if (!title || text(title).trim() !== post.title)
    errors.add(`文章标题不符：${post.file}`);
  const article = nodes.find((n) => attr(n, "id") === "bodycopy");
  if (!article) {
    errors.add(`文章缺少正文容器：${post.file}`);
    return;
  }
  if (
    post.content.trim() &&
    !text(article).trim() &&
    ![...elements(article)].some((n) => ["img", "iframe"].includes(n.tagName))
  ) {
    errors.add(`非空文章没有渲染内容：${post.file}`);
  }

  // Verify the actual static HTML, not just the adapter. A malformed legacy
  // fence can otherwise swallow a lab anchor without raising a Hugo error.
  const metadata = nodes.find((n) => attr(n, "id") === "article-labs");
  if (metadata || /(?:`{3,}|~{3,}).*\slab(?:=|\s|$)/m.test(post.content)) {
    const labs = parseLabs(post.content, {
      bodyOnly: true,
      allowShortcodes: true,
    }).filter((b) => b.marked);
    const entries = metadata ? JSON.parse(text(metadata)) : [];
    const markers = [...elements(article)].filter(
      (n) => attr(n, "data-studio-lab") !== undefined,
    );
    if (entries.length !== labs.length || markers.length !== labs.length)
      errors.add(post.file + " 实验数量和 Markdown 不符");
    for (const [i, lab] of labs.entries()) {
      const marker = markers[i];
      const siblings = marker?.parentNode.childNodes.filter((n) => n.tagName) ?? [];
      const next = siblings[siblings.indexOf(marker) + 1];
      const pre = next && [...elements(next)].find((n) => n.tagName === "pre");
      const id = path + "#" + (marker && attr(marker, "id"));
      const row = labsByAnchor.get(id);
      const contents = labContents(lab);
      if (
        !row ||
        row.article !== post.title ||
        row.language !== lab.language ||
        (lab.id && row.key !== "lab:" + lab.id) ||
        !entries[i] ||
        row.entry !== lab.entry ||
        !isDeepStrictEqual(row.files, contents.files) ||
        Object.keys(entries[i]).some((k) => !isDeepStrictEqual(row[k], entries[i][k]))
      )
        errors.add("实验索引与文章不符 " + id);
      labsByAnchor.delete(id);
      if (
        !pre ||
        text(pre).trim() !== contents.code.trim() ||
        !entries[i] ||
        Object.keys(contents).some(
          (k) => !isDeepStrictEqual(entries[i][k], contents[k]),
        )
      )
        errors.add(post.file + " 实验内容不符 " + (lab.id || i));
    }
  }
  const localImages = new Set();
  const embeds = new Set();
  for (const node of elements(article)) {
    if (!["img", "iframe"].includes(node.tagName)) continue;
    const src = attr(node, "data-src") || attr(node, "src");
    if (!src) {
      errors.add(`${post.file} 缺少 ${node.tagName} 的资源地址`);
      continue;
    }
    const dest = internalPath(src, path);
    if (dest === null) continue;
    if (node.tagName === "img") {
      localImages.add(dest);
      images++;
    } else {
      if (node.attrs.some(({ name }) => name.includes("<")) || !attr(node, "title")) {
        errors.add(post.file + " 的互动示例标签不完整：" + src);
      }
      embeds.add(dest);
      frames++;
    }
  }

  // A missing render hook can leave raw Markdown and zero broken <img> tags.
  // Check authored image destinations and interactive examples independently.
  const body = post.content.replace(
    /^[ \t]*(`{3,}|~{3,}).*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm,
    "",
  );
  for (const [, src] of body.matchAll(
    /!\[[^\]\n]*\]\(([^)\s]+)(?:\s+["'][^\n]*?["'])?\)/g,
  )) {
    const dest = internalPath(src, path);
    if (dest !== null && !localImages.has(dest))
      errors.add(`${post.file} 图片未渲染：${src}`);
  }
  for (const [, src] of body.matchAll(/<iframe\b[^>]*?\bsrc=["']([^"']+)["']/gi)) {
    const dest = internalPath(src, path);
    if (dest !== null && !embeds.has(dest))
      errors.add(`${post.file} 缺少互动示例：${src}`);
  }
}

for (const file of [
  "labs.json",
  "assets/commands.js",
  "assets/lab.js",
  "assets/inline.js",
  "assets/lab.css",
  "python/pyodide.js",
  "python/pyodide.asm.js",
  "python/pyodide.asm.wasm",
  "python/python_stdlib.zip",
  "python/pyodide-lock.json",
]) {
  if (!files.has("embed/" + file)) errors.add("缺少实验室或命令面板资源：" + file);
}

// Include missing expected routes and all generated pages (terms, demos, aliases).
const pages = new Set([
  "",
  "archives/",
  "about/",
  "saved/",
  "search/",
  "playground/",
  "tags/",
  "categories/",
  ...redirects,
  ...posts.keys(),
]);
for (const file of files) {
  if (file.endsWith("/index.html")) pages.add(file.slice(0, -"index.html".length));
}
for (const path of pages) checkPage(path, posts.get(path));
for (const id of labsByAnchor.keys()) errors.add("实验索引多出条目 " + id);
for (const [file, dest, id] of fragments) {
  if (id && anchors.has(dest) && !anchors.get(dest).has(id)) {
    warnings.add(`${file} → ${dest === file ? "" : dest}#${id}`);
  }
}

console.log(
  `公开文章 ${published.length}，草稿 ${posts.size - published.length}，RSS ${feedCount}，` +
    `搜索索引 ${searchCount}，文章实验 ${catalogLabs.length}，本地图片引用 ${images}，互动示例 ${frames}，旧文跳转 ${redirects.length}。`,
);
if (warnings.size)
  console.warn(`待核对的锚点（${warnings.size}）\n` + [...warnings].join("\n"));
if (errors.size) {
  console.error(`检查失败（${errors.size}）\n` + [...errors].join("\n"));
  process.exitCode = 1;
}
