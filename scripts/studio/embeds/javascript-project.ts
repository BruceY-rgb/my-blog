import { javascriptLanguage } from "@codemirror/lang-javascript";

// A number points to an earlier module. The worker fills in its own Blob URL
// once, so native ESM keeps live bindings and shared dependencies run once.
type Module = { path: string; parts: (string | number)[]; syntaxAt?: string };

function resolve(from: string, specifier: string) {
  if (!specifier.startsWith("./") && !specifier.startsWith("../"))
    throw new Error(`${from} 只能导入项目内的相对路径，无法加载 ${specifier}。`);
  const parts = from.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (!part || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (!parts.pop())
      throw new Error(`${from} 的导入路径超出了项目目录：${specifier}`);
  }
  return parts.join("/");
}

export function moduleGraph(
  entry: string,
  code: string,
  files: { path: string; code: string }[],
) {
  const sources = new Map(files.map((file) => [file.path, file.code]));
  sources.set(entry, code);
  const modules: Module[] = [];
  const indices = new Map<string, number>();

  function visit(path: string): number {
    const existing = indices.get(path);
    if (existing === -1) throw new Error(`暂不支持循环导入：${path}`);
    if (existing !== undefined) return existing;
    indices.set(path, -1);
    const source = sources.get(path)!;
    const parts: Module["parts"] = [];
    let start = 0;
    let syntaxAt: string | undefined;
    // Reuse the editor's parser. Only replace actual module specifiers, never
    // look-alike text in comments, regexes, strings or default exports.
    javascriptLanguage.parser.parse(source).iterate({
      enter({ name, node }) {
        // Native import() sometimes rejects with only "Unexpected token".
        // Keep a hint without rejecting syntax that the browser understands.
        if (node.type.isError && !syntaxAt)
          syntaxAt = path + ":" + source.slice(0, node.from).split("\n").length;
        if (
          name !== "ImportDeclaration" &&
          name !== "DynamicImport" &&
          !(name === "ExportDeclaration" && node.getChild("from"))
        )
          return;
        const literal = node.getChild("String");
        if (!literal) throw new Error(`${path} 请用引号写出要导入的文件路径。`);
        const { from, to } = literal;
        const specifier = source.slice(from + 1, to - 1);
        const target = resolve(path, specifier);
        const indexPath = target ? target + "/index.js" : "index.js";
        const matched = [target, target + ".js", indexPath].find((candidate) =>
          sources.has(candidate),
        );
        if (!matched) throw new Error(`${path} 找不到文件：${specifier}`);
        parts.push(source.slice(start, from), visit(matched));
        start = to;
      },
    });
    parts.push(source.slice(start));
    const index = modules.push({ path, parts, syntaxAt }) - 1;
    indices.set(path, index);
    return index;
  }

  visit(entry);
  return modules;
}
