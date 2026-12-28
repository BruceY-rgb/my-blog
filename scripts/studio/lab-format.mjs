import { checkProject, defaultEntry } from "./project-files.mjs";

export const languageName = /^[a-zA-Z0-9][a-zA-Z0-9_+#.-]{0,39}$/;
const labId = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

export function checkText(value, { allowShortcodes = false } = {}) {
  if (typeof value !== "string" || value.includes("\0"))
    throw new Error("代码、输入和笔记必须是无空字符的文本。");
  // Hugo processes shortcodes before Markdown, including inside fenced code.
  // Only standalone notes that will never be passed to Hugo can opt out.
  if (allowShortcodes !== true && /\{\{[<%]/.test(value))
    throw new Error("内容含 Hugo 短代码起始标记，无法安全写回。");
}

export function checkId(id) {
  if (typeof id !== "string" || !labId.test(id))
    throw new Error("lab 标识须以英文字母开头，仅限 1–64 位字母、数字、_ 或 -。");
}

export const escapes = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "[": "&#91;",
  "]": "&#93;",
};

export function fenced(info, value) {
  let size = 3;
  for (const run of value.matchAll(/`{3,}/g)) size = Math.max(size, run[0].length + 1);
  const marker = "`".repeat(size);
  return marker + info + "\n" + value + "\n" + marker;
}

/**
 * @param {import("./project-files.mjs").ProjectFiles & {
 *   language?: string, id: string, code: string, stdin?: string, notes?: string
 * }} lab
 * @param {{ allowShortcodes?: boolean }} [options]
 */
export function formatLab(
  { language = "", id, code, stdin = "", notes = "", entry, files },
  options,
) {
  checkId(id);
  if (typeof language !== "string" || (language && !languageName.test(language)))
    throw new Error("无效的代码语言，请使用 python、js 等语言名。");
  for (const text of [code, stdin, notes]) checkText(text, options);
  checkProject({ language, entry, files });
  let info = (language || "text") + " lab=" + id;
  if (files && (!files.length || entry !== defaultEntry(language)))
    info += " file=" + entry;
  const parts = [fenced(info, code)];
  for (const file of files ?? []) {
    checkText(file.code, options);
    parts.push(fenced(language + " file=" + file.path, file.code));
  }
  if (stdin) parts.push(fenced("text stdin", stdin));
  if (notes) {
    const quoted = notes
      .replace(/[&<>\[\]]/g, (char) => escapes[char])
      .replace(/\r\n?|\n/g, "\n> ");
    parts.push("> [!NOTE]\n> " + quoted);
  }
  return parts.join("\n\n");
}
