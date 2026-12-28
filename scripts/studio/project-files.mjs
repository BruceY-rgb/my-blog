// Shared by the editor, Markdown adapter and runner. These are virtual paths,
// relative to the same project root, never paths in the blog repository.
function projectExtension(language) {
  switch (typeof language === "string" && language.toLowerCase()) {
    case "py":
    case "python":
      return ".py";
    case "js":
    case "javascript":
      return ".js";
    default:
      throw new Error("多文件实验仅支持 Python 和 JavaScript。");
  }
}

/** @param {string} language */
export function defaultEntry(language) {
  return "main" + projectExtension(language);
}

const segment = /^[\p{L}\p{N}_-][\p{L}\p{N}_.-]*$/u;

/** @typedef {{ entry?: string, files?: { path: string, code: string }[] }} ProjectFiles */

/** @param {ProjectFiles & { language: string }} project */
export function checkProject({ language, entry, files }) {
  if (entry === undefined && files === undefined) return;
  if (typeof entry !== "string" || !Array.isArray(files))
    throw new Error("请同时提供入口文件名和项目文件列表。");
  if (files.length >= 32) throw new Error("每个实验最多包含 32 个文件（含入口）。");
  const extension = projectExtension(language);
  const paths = new Set();
  function add(path) {
    if (
      typeof path !== "string" ||
      path.length > 160 ||
      !path.endsWith(extension) ||
      path.split("/").some((part) => !segment.test(part) || part.endsWith("."))
    )
      throw new Error(
        "请使用 160 字符以内、以 " +
          extension +
          " 结尾的相对路径，目录用 / 分隔，仅限字母、数字、_、- 和点号。",
      );
    if (paths.has(path)) throw new Error("实验文件名重复：" + path);
    paths.add(path);
  }
  add(entry);
  for (const file of files) {
    if (typeof file?.code !== "string" || file.code.includes("\0"))
      throw new Error("实验文件内容必须是无空字符的文本。");
    add(file.path);
  }
  for (const path of paths) {
    for (let at = path.indexOf("/"); at !== -1; at = path.indexOf("/", at + 1)) {
      if (paths.has(path.slice(0, at)))
        throw new Error("实验文件与目录同名：" + path.slice(0, at));
    }
  }
}
