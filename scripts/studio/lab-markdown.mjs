import { fromMarkdown } from "mdast-util-from-markdown";
import { checkId, checkText, languageName, escapes } from "./lab-format.mjs";
import { checkProject, defaultEntry } from "./project-files.mjs";
export { formatLab } from "./lab-format.mjs";

const gap = /^\r?\n[ \t]*\r?\n$/;

// Do not serialize the Markdown tree. Offsets must refer to the exact original
// string, including a potential BOM, front matter, CRLF and non-BMP characters.
function bodyOffset(markdown) {
  const start = markdown.startsWith("\uFEFF") ? 1 : 0;
  const body = markdown.slice(start);
  const marker = /^(---|\+{3})[ \t]*\r?\n/.exec(body);
  if (!marker) return start;
  const close = marker[1] === "---" ? /^---[ \t]*\r?$/m : /^\+{3}[ \t]*\r?$/m;
  const end = close.exec(body.slice(marker[0].length));
  if (!end) throw new Error("文章头部未闭合，无法定位代码块。");
  return start + marker[0].length + end.index + end[0].length;
}

// Raw info strings are intentionally stricter than Markdown's decoded lang/meta.
// A block with attributes, highlighting options, etc. cannot be rewritten safely.
function fence(node, body, extension = false) {
  if (node?.type !== "code" || node.position.start.column !== 1) return;
  const { start, end } = node.position;
  const raw = body.slice(start.offset, end.offset);
  const open = /^(`{3,}|~{3,})([^\r\n]*)/.exec(raw);
  if (!open) return;
  const [language, meta, ...rest] = open[2].trim().split(/[ \t]+/);
  const marked = meta === "lab" || meta?.startsWith("lab=") === true;
  const stdin = extension && language === "text" && meta === "stdin";
  const file = marked ? rest[0] : extension ? meta : undefined;
  const path = file?.startsWith("file=") ? file.slice(5) : undefined;
  if (
    rest.length !== (marked && path !== undefined ? 1 : 0) ||
    (meta && !marked && !stdin && path === undefined) ||
    (language && !languageName.test(language))
  ) {
    if (marked || path !== undefined)
      throw new Error("lab 围栏只接受语言、lab=标识和可选的 file=文件名。");
    return;
  }
  // CommonMark accepts an implicit closing fence at EOF. Never rewrite it.
  const close = /(?:\r?\n)(`{3,}|~{3,})[ \t]*$/.exec(raw);
  if (!close || !close[1].startsWith(open[1])) {
    if (marked || stdin || path !== undefined)
      throw new Error("lab、file 或 stdin 代码围栏未正确闭合。");
    return;
  }
  const id = meta?.startsWith("lab=") ? meta.slice(4) : "";
  if (meta?.startsWith("lab=")) checkId(id);
  return { language, id, marked, stdin, path, code: node.value };
}

// Notes are text. Encode HTML and Markdown link delimiters on output, and
// decode only those exact entities once on the way back to the editor.
const unescape = Object.fromEntries(
  Object.entries(escapes).map(([c, entity]) => [entity, c]),
);
function note(node, body) {
  if (node?.type !== "blockquote" || node.position.start.column !== 1) return;
  const start = node.position.start.offset;
  const raw = body.slice(start, node.position.end.offset);
  // A lazy continuation of a Markdown quote may actually be adjacent prose.
  // Only explicitly quoted lines belong to the record.
  const match =
    /^> \[!NOTE\][ \t]*\r?\n>(?: |(?=\r?\n|$))([^\r\n]*(?:\r?\n>(?: [^\r\n]*|(?=\r?\n|$)))*)/.exec(
      raw,
    );
  if (!match) return;
  const notes = match[1]
    .replace(/\r?\n> ?/g, "\n")
    .replace(/&(?:amp|lt|gt|#91|#93);/g, (entity) => unescape[entity]);
  return { notes, end: start + match[0].length };
}

function headingText(node) {
  if (node.type === "html") return "";
  return node.children?.map(headingText).join("") ?? node.value ?? node.alt ?? "";
}

// Source offsets and fenced values preserve CRLF. Editors and the catalog use
// LF consistently, including in the auxiliary project files.
export function labContents({ code, stdin, notes, entry, files }) {
  const lf = (s) => s.replaceAll("\r\n", "\n");
  const data = { code: lf(code), stdin: lf(stdin), notes: lf(notes) };
  if (files) {
    data.entry = entry;
    data.files = files.map((file) => ({ path: file.path, code: lf(file.code) }));
  }
  return data;
}

export function parseLabs(markdown, options) {
  checkText(markdown, options);
  const offset = options?.bodyOnly ? 0 : bodyOffset(markdown);
  const body = markdown.slice(offset);
  const nodes = fromMarkdown(body).children;
  const ids = new Set();
  const records = [];
  let heading = "";
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (options?.withHeading && node.type === "heading") {
      heading = headingText(node)
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^\d+(?:\.\d+)*[.、]?\s+/, "");
    }
    const block = fence(node, body);
    if (!block) continue;
    const { language, id, marked, code } = block;
    if (id && ids.has(id)) throw new Error("文章内 lab 标识重复：" + id);
    if (id) ids.add(id);
    const start = node.position.start.offset;
    let end = node.position.end.offset;
    let stdin = "",
      notes = "";
    let project;
    // Do not claim adjacent content on ordinary unmarked fences. Only the
    // reserved extension syntax after exactly one blank line is part of a lab.
    const next = () => {
      const candidate = nodes[i + 1];
      if (candidate && gap.test(body.slice(end, candidate.position.start.offset)))
        return candidate;
    };
    if (marked) {
      const files = [];
      let part = fence(next(), body, true);
      while (part && !part.marked && part.path !== undefined) {
        if (defaultEntry(part.language) !== defaultEntry(language))
          throw new Error("同一个实验内的文件应使用相同语言。");
        files.push({ path: part.path, code: part.code });
        end = nodes[++i].position.end.offset;
        part = fence(next(), body, true);
      }
      if (block.path !== undefined || files.length) {
        project = { entry: block.path ?? defaultEntry(language), files };
        checkProject({ language, ...project });
      }
      if (part?.stdin) {
        stdin = part.code;
        end = nodes[++i].position.end.offset;
      }
      const annotation = note(next(), body);
      if (annotation) {
        ({ notes, end } = annotation);
        i++;
      }
    }
    records.push({
      start: start + offset,
      end: end + offset,
      id,
      marked,
      language,
      code,
      ...project,
      stdin,
      notes,
      ...(options?.withHeading && marked ? { heading } : {}),
    });
  }
  return records;
}
