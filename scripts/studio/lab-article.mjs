import { createHash, randomUUID } from "node:crypto";
import { current, directory, fail } from "./lab-files.mjs";
import { fenced } from "./lab-format.mjs";
import path from "node:path";
import { parseLabs, formatLab } from "./lab-markdown.mjs";

function target(source, block, index, route) {
  const key = block.id ? "lab:" + block.id : "block:" + index;
  // Two articles may intentionally contain the same lab id and code.
  // A write revision must still identify just one article.
  const revision = createHash("sha256")
    .update(route + "\0" + key + "\0" + source.slice(block.start, block.end))
    .digest("hex");
  return { key, revision };
}
const lf = (s) => s.replaceAll("\r\n", "\n");

function describe(source, blocks, route) {
  const headings = new Map();
  for (const { heading } of blocks) {
    if (heading) headings.set(heading, (headings.get(heading) ?? 0) + 1);
  }
  let number = 0;
  return blocks.map((block, index) => {
    const { code, stdin, notes, language, heading, id } = block;
    const meta = {
      ...target(source, block, index, route),
      code: lf(code),
      stdin: lf(stdin),
      notes,
      language,
    };
    if (block.marked) {
      number++;
      const label = id || "实验 " + number;
      meta.title = !heading
        ? label
        : headings.get(heading) > 1
          ? heading + " · " + label
          : heading;
      // Authored ids must start with a letter. Anonymous anchors cannot clash.
      meta.anchor = "lab-" + (id || "-" + number);
    }
    return meta;
  });
}

// Leave ordinary fences byte-for-byte intact. CommonMark and Goldmark can
// disagree on nested old examples, so keep source bindings outside the prose.
export function renderLabs(source, { bodyOnly = false, route = "" } = {}) {
  const blocks = parseLabs(source, {
    allowShortcodes: true,
    bodyOnly,
    withHeading: true,
  });
  const metadata = describe(source, blocks, route);
  const snippets = [],
    experiments = [];
  let result = "",
    at = 0;
  for (const [index, block] of blocks.entries()) {
    const { language, marked, start, end } = block;
    const meta = metadata[index];
    if (!marked) {
      snippets.push(meta);
      continue;
    }
    result +=
      source.slice(at, start) +
      '\n<div class="lab-anchor" id="' +
      meta.anchor +
      '" data-studio-lab="' +
      experiments.length +
      '"></div>\n\n' +
      fenced(language, meta.code);
    experiments.push(meta);
    at = end;
  }
  return { body: result + source.slice(at), snippets, experiments };
}

// Routes are decoded and NFC-normalized for matching. Export only browser
// URLs, never the local filenames used by the article writer.
export function listArticleLabs(routes) {
  const entries = [];
  for (const [route, { article, date, experiments }] of routes) {
    const url = route.split("/").map(encodeURIComponent).join("/");
    for (const lab of experiments) entries.push({ ...lab, url, article, date });
  }
  return entries.sort(
    (a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url),
  );
}

function readSource(root, relative) {
  const posts = path.join(root, "src/content/posts");
  const file = path.resolve(posts, relative);
  if (!file.startsWith(posts + path.sep) || !file.endsWith(".md"))
    fail(403, "无效的文章路径。");
  const parent = path.relative(root, path.dirname(file));
  const source = directory(root, parent) && current(file);
  if (!source) fail(409, "文章已移动，请重新打开文章。");
  return { file, original: source.source };
}

// Only routes of published articles from this preview build are writable.
// Never accept a path, offsets or a language from the client.
export function articleWriter(routes) {
  return ({ root, url, key, revision, entry }) => {
    const route = decodeURIComponent(url).normalize();
    const article = routes.get(route);
    if (!article) fail(404, "找不到对应的文章。");
    const { file, original } = readSource(root, article.file);
    let blocks;
    try {
      blocks = parseLabs(original, { allowShortcodes: true });
    } catch {
      fail(409, "文章结构已改变，请检查原文中的代码块。");
    }
    const index = blocks.findIndex(
      (b, i) => (b.id ? "lab:" + b.id : "block:" + i) === key,
    );
    const block = blocks[index];
    if (!block || target(original, block, index, route).revision !== revision)
      fail(409, "这段代码已在别处修改。请先另存副本，再刷新文章。");

    const id = block.id || "snippet-" + randomUUID().slice(0, 8);
    const newline = original.slice(block.start, block.end).includes("\r\n")
      ? "\r\n"
      : "\n";
    let replacement;
    try {
      replacement = formatLab({ ...entry, language: block.language, id }).replaceAll(
        "\n",
        newline,
      );
    } catch (error) {
      fail(400, error.message);
    }
    const updated =
      original.slice(0, block.start) + replacement + original.slice(block.end);
    // Re-parse to ensure an ordinary fence promoted to lab cannot consume
    // an adjacent stdin example or an independent block quote.
    const next = parseLabs(updated, { allowShortcodes: true, withHeading: true });
    const saved = next[index];
    if (
      next.length !== blocks.length ||
      saved?.id !== id ||
      saved.start !== block.start ||
      saved.end !== block.start + replacement.length ||
      ["code", "stdin", "notes"].some((field) => lf(saved[field]) !== entry[field])
    )
      fail(409, "相邻内容可能被并入实验，请在 Markdown 中另加一个空行。");
    return {
      file,
      original,
      updated,
      ...target(updated, saved, index, route),
      // Refresh the in-memory listing only after the atomic write succeeds.
      // The normal watcher regenerates the static catalog on disk.
      onSaved() {
        article.experiments = describe(updated, next, route).filter(
          (item) => item.anchor,
        );
      },
    };
  };
}
