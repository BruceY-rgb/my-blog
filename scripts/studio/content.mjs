import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import matter from "gray-matter";
import { renderLabs } from "./lab-article.mjs";

const posts = "src/content/posts";
const legacy = "source/_posts";
const output = ".hugo-studio/content/blog";
const manifest = ".hugo-studio/blog-files.json";
// Keep each article's fallback illustration stable if directory order changes.
const covers = JSON.parse(
  fs.readFileSync(new URL("covers.json", import.meta.url), "utf8"),
);
const picks = [
  "AI/AgenticAI.md",
  "full-stack/frontendRoute.md",
  "leetcode/prefixSumArray.md",
];
const topics = {
  AI: "人工智能",
  claudecode: "人工智能",
  nlp: "人工智能",
  "scientific-research": "科研笔记",
  "full-stack": "前端开发",
  javascriptnote: "前端开发",
  Python: "编程语言",
  leetcode: "算法与数据结构",
  compile: "编译原理",
  multimedium: "多媒体技术",
  interview: "求职与面试",
  bytedanceprepare: "求职与面试",
  "software-engineer": "软件工程",
  "github-note": "软件工程",
};

// A few hand-written tables of contents still link to earlier headings.
// Scope repairs by file: other chapters still have a plain “总结” heading.
const changedHeadings = {
  "compile/Chapter2.md": { "5-lex工具": "5-lex-工具" },
  "compile/Chapter3.md": {
    "3-设计编程语言的文法": "6-设计编程语言的文法",
    "6-lr1-分析": "54-lr1-分析",
    "7-lalr1-分析": "55-lalr1-parsing",
    "8-parser-generator": "61-语法分析器的生成器yacc",
    "9-语法分析小结": "语法分析小结",
    "10-错误恢复补充": "44-错误恢复",
  },
  "multimedium/Chapter3.md": {
    "14-lab颜色模型": "14-labcielab颜色模型",
    "21-rgb模型": "21-rgb模型用于crt显示器",
    "22-cmy模型": "22-减法颜色cmy模型",
    "23-cmyk模型": "23-cmyk模型去色处理",
    "31-yuv模型": "31-yuv颜色模型",
    "32-yiq模型": "32-yiq颜色模型",
    "33-ycbcr模型": "33-ycbcr颜色模型",
  },
  "multimedium/Chapter4.md": {
    "11-分量视频-component-video": "11-分量视频component-video",
    "12-复合视频-composite-video": "12-复合视频composite-video",
    "13-s-video": "13-s-video分离视频",
    "32-色度子采样": "32-色度子采样chroma-subsampling",
    "35-高清电视": "35-高清电视hdtv",
  },
  "multimedium/Chapter5.md": { "36-dm": "36-dm增量调制", 总结: "4-总结" },
  "toffel/toffel-talking.md": {
    "22-口语加分副词": "22-口语加分副词-语气缓冲更自然",
    "34-超市/购物场景": "34-超市购物场景",
    "35-实验室/通用安全场景": "35-实验室通用安全场景",
    "411-阅读的好处": "411-阅读的好处-benefits-of-reading",
    "42-赛事/活动类真题": "42-赛事活动类真题",
  },
};

// Goldmark needs a blank line at each HTML boundary to resume parsing Markdown.
// Some very early imports turned the closing !!! followed by --- into a new aside.
const types = {
  attention: "warning",
  tips: "tip",
  exapmple: "example",
  exmample: "example",
};
const titles = {
  example: "示例",
  info: "说明",
  note: "提示",
  question: "思考",
  tip: "提示",
  warning: "注意",
};
function transformBody(content, rewriteLine) {
  const lines = content.replaceAll("\r\n", "\n").split("\n");
  const open = [];
  const boundaries = new Set();
  const end = "\n</aside>\n";
  let fence = "";
  for (const [i, line] of lines.entries()) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (/^(!!!’?|<\/aside>|<aside class="admonition ---">)\s*$/.test(line)) {
      if (open.length) {
        open.pop();
        lines[i] = line.includes("admonition ---") ? end + "\n---\n" : end;
      }
      continue;
    }
    const start =
      line.match(/^!!![ \t]*([\w-]+)(.*)$/) ??
      line.match(/^<aside class="admonition ([\w-]+)">\s*$/);
    if (!start) {
      if (/^(?:#{1,6} |---$)/.test(line)) boundaries.add(i);
      lines[i] = rewriteLine(line);
      continue;
    }
    const type = types[start[1]] ?? start[1];
    const title = (
      start[2]?.trim().replace(/^["'“‘](.*?)["'”’]：?$/, "$1") ||
      titles[type] ||
      type
    )
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    lines[i] =
      '\n<aside class="admonition admonition--' +
      type +
      '" role="note">\n<p class="admonition__title">' +
      title +
      "</p>\n";
    boundaries.add(i);
    open.push(i);
  }
  // Recover unmatched blocks without wrapping the rest of the article in a note.
  for (const i of open) {
    let j = i + 1;
    while (j < lines.length && !boundaries.has(j)) j++;
    lines[j] = end + "\n" + (lines[j] ?? "");
  }
  return lines.join("\n");
}

function dateValue(date) {
  if (date instanceof Date) return date.toISOString();
  // Several old posts used an unpadded month, day or hour.
  const pad = (part) => part.padStart(2, "0");
  return String(date).replace(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?: (\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
    (_, year, m, d, hour = "00", mins = "00", secs = "00") =>
      `${year}-${pad(m)}-${pad(d)}T${pad(hour)}:${mins}:${secs}+08:00`,
  );
}

export function routeFor(file, data) {
  const stem = file.slice(0, -3);
  const route =
    data.legacyPath ||
    dateValue(data.date).slice(0, 10).replaceAll("-", "/") + "/" + stem;
  return route.replace(/^\/+|\/+$/g, "") + "/";
}

function metadata(file, data, content) {
  const featured = picks.indexOf(file) + 1;
  // Hugo treats published as a timestamp, Astro used it as a boolean.
  const { published, ...params } = data;
  if (!data.title || !data.date) throw new Error(file + " 需要 title、date");
  return {
    ...params,
    type: "blog",
    date: dateValue(data.date),
    url: routeFor(file, data),
    draft: data.draft === true || published === false,
    topic: data.topic || topics[file.split("/")[0]] || "其他笔记",
    studioCover: /^[0-7]$/.test(data.studioCover)
      ? Number(data.studioCover)
      : (covers[file] ?? createHash("sha256").update(file).digest()[0] % 8),
    ...(featured ? { featured } : {}),
    emptyBody: !content.trim() || content.trim() === "# " + data.title,
  };
}

// CommonMark punctuation rules otherwise leave literal ** marks around phrases
// such as “**路由(Router)**起作用”. Leave code spans and expressions alone.
function strongText(match, phrase, position, line) {
  const outside = (s) => (s.match(/`/g)?.length ?? 0) % 2 === 0;
  if (!outside(line.slice(0, position)) || !outside(phrase)) return match;
  const before = line[position - 1] ?? "";
  const after = line[position + match.length] ?? "";
  const start = /\p{Script=Han}/u.test(before) && /^[\p{P}\p{S}]/u.test(phrase);
  const end = /\p{Script=Han}/u.test(after) && /[\p{P}\p{S}]$/u.test(phrase);
  return start || end ? `<strong>${phrase}</strong>` : match;
}

const imageName = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

function bundleImage({ file, bundle }, assets, name) {
  if (path.isAbsolute(name) || name.split(/[\\/]/).includes("..")) return false;
  const asset = path.join(path.dirname(file), name);
  const source = [posts, legacy]
    .map((root) => path.join(root, asset))
    .find((f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
  if (!source) return false;
  assets.set(path.join(bundle, name), source);
  return true;
}

// OINK reads "images" for both the page metadata and the Studio catalog.
// Keep remote images as links, so offline builds never depend on image hosts.
function coverImage(post, assets) {
  const { cover, url } = post.data;
  if (typeof cover !== "string" || !cover.trim()) return;
  const ref = cover.trim();
  if (/^https:\/\//i.test(ref) && URL.canParse(ref)) {
    const remote = new URL(ref);
    if (!remote.username && !remote.password) return remote.href;
    return;
  }
  let name;
  try {
    name = decodeURIComponent(ref.split(/[?#]/)[0]);
  } catch {
    return;
  }
  if (
    !imageName.test(name) ||
    /[:\\\x00-\x1f]/.test(name) ||
    name.split("/").includes("..")
  )
    return;
  const prefix = "/my-blog/" + url;
  if (name.startsWith(prefix)) name = name.slice(prefix.length);
  if (name.startsWith("/")) {
    name = name.replace(/^\/(?:my-blog\/)?/, "");
    if (
      !name.startsWith("img/") ||
      !fs.statSync(path.join("source", name), { throwIfNoEntry: false })?.isFile()
    )
      return;
  } else if (!bundleImage(post, assets, name)) return;
  return path.normalize(name).split(path.sep).map(encodeURIComponent).join("/");
}

// During preview, only reparse changed articles on save.
const labs = new Map();
function renderedExamples(file, content, route) {
  const cached = labs.get(file);
  if (cached?.content !== content || cached.route !== route) {
    try {
      labs.set(file, {
        content,
        route,
        rendered: renderLabs(content, { bodyOnly: true, route }),
      });
    } catch (error) {
      throw new Error(file + " · " + error.message, { cause: error });
    }
  }
  return labs.get(file).rendered;
}

function article(post, routes, assets) {
  const { file, data, content } = post;
  const prefix = "/my-blog/" + data.url;
  const cover = coverImage(post, assets);
  if (cover) data.images = [cover];
  else data.images ??= [`art/${data.studioCover}.svg`];
  // Bring each post's original files into its Hugo leaf bundle. OINK then resolves
  // the image dimensions and site-relative URLs at render time.
  const examples = renderedExamples(
    file,
    content,
    decodeURIComponent(prefix).normalize(),
  );
  data.studiosnippets = examples.snippets;
  data.studiolabs = examples.experiments;
  const fenced = examples.body.replace(
    /^<pre class="legacy-pyrun"><code>\r?\n([\s\S]*?)^<\/code><\/pre>/gm,
    "```python\n$1```",
  );
  const body = transformBody(fenced, (line) =>
    line
      .replace('**"**损失"的主要来源****', '**"损失"的主要来源**')
      .replace(/(?<!\*)\*\*([^*]+?)\*\*(?!\*)/g, strongText)
      .replace(/^(#{1,6} .*?)\{\.\.\.\}$/, "$1`{...}`")
      .replace(
        /!\[([^\]]*)\]\((https:\/\/baike\.sogou\.com\/pic\/v8261213\.htm)\)/g,
        "[$1]($2)",
      )
      .replace(/(\s)src="(\/my-blog\/embed\/[^"]+)"/g, '$1data-src="$2"')
      .replace("](#10-错误恢复补充）", "](#10-错误恢复补充)")
      .replace(/\]\(([^\s)]+)/g, (match, value) => {
        if (value.startsWith("#")) {
          const id = changedHeadings[file]?.[value.slice(1)];
          return typeof id === "string" ? "](#" + id : match;
        }
        if (value.startsWith("source/_posts/") && value.endsWith(".md"))
          return "](/blog/" + value.slice("source/_posts/".length, -3);
        if (routes.has(value)) return "](/blog/" + routes.get(value);
        const ref = value.startsWith(prefix) ? value.slice(prefix.length) : value;
        if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(ref)) return match;
        const name = decodeURI(ref.split(/[?#]/)[0]);
        if (!imageName.test(name)) return match;
        if (!bundleImage(post, assets, name))
          throw new Error(file + " 未找到图片 " + name);
        return "](" + ref;
      }),
  );
  // The allow policy already grants fullscreen in the embedded examples.
  return matter.stringify(
    body.replace(/(<iframe\b[^>]*?allow="fullscreen")\s+allowfullscreen\b/g, "$1"),
    data,
  );
}

export function publishedRoutes(articles) {
  const routes = new Map();
  const now = Date.now();
  for (const { file, data } of articles) {
    if (
      data.draft ||
      Date.parse(data.publishDate ?? data.publishdate ?? data.date) > now ||
      Date.parse(data.expiryDate ?? data.expirydate) <= now
    )
      continue;
    const route = decodeURIComponent("/my-blog/" + data.url).normalize();
    if (routes.has(route)) throw new Error("多篇文章使用同一规范化路径：" + route);
    routes.set(route, {
      file,
      article: String(data.title),
      date: data.date.slice(0, 10),
      experiments: data.studiolabs,
    });
  }
  return routes;
}

export async function prepareContent() {
  const files = fs
    .readdirSync(posts, { recursive: true })
    .filter((f) => f.endsWith(".md"));
  const articles = files.map((file) => {
    const { data, content } = matter(fs.readFileSync(path.join(posts, file), "utf8"));
    file = file.split(path.sep).join("/");
    return {
      file,
      data: metadata(file, data, content),
      content,
      bundle: file.slice(0, -3),
    };
  });
  const routes = new Map(articles.map((p) => ["/my-blog/" + p.data.url, p.bundle]));
  if (routes.size !== articles.length) throw new Error("有多篇文章使用同一路径");
  const assets = new Map();
  const written = new Set();
  for (const post of articles) {
    const text = article(post, routes, assets);
    const key = path.join(post.bundle, "index.md");
    const dst = path.join(output, key);
    written.add(key);
    if (fs.existsSync(dst) && fs.readFileSync(dst, "utf8") === text) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, text);
  }
  for (const [key, src] of assets) {
    written.add(key);
    const dst = path.join(output, key);
    const prev = fs.statSync(dst, { throwIfNoEntry: false });
    const next = fs.statSync(src);
    if (prev && prev.size === next.size && prev.mtimeMs >= next.mtimeMs) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }

  // Only prune files this adapter generated, never the section _index or source data.
  const previous = fs.existsSync(manifest)
    ? JSON.parse(fs.readFileSync(manifest, "utf8"))
    : [];
  for (const key of previous) {
    if (
      written.has(key) ||
      key === "_index.md" ||
      !path.resolve(output, key).startsWith(path.resolve(output) + path.sep)
    )
      continue;
    fs.rmSync(path.join(output, key), { force: true });
  }
  fs.writeFileSync(manifest, JSON.stringify([...written]) + "\n");
  const published = publishedRoutes(articles);
  return {
    published: published.size,
    images: assets.size,
    articles: published,
  };
}
