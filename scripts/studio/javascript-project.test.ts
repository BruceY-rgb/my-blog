import { expect, test } from "bun:test";
import { moduleGraph } from "./embeds/javascript-project";

test("ES modules keep shared state across re-exports and dynamic imports", async () => {
  const modules = moduleGraph(
    "src/main.js",
    `// import "missing"
import { next } from "../lib";
const note = 'import "not a module"';
const { next: again } = await import("../lib/counter.js");
export const values = [next(), again(), note];`,
    [
      { path: "lib/index.js", code: 'export { next } from "./counter";' },
      {
        path: "lib/counter.js",
        code: 'let n = 0; export const next = () => ++n; export default "literal";',
      },
      { path: "unused.js", code: "throw new Error()" },
    ],
  );
  expect(modules.map((item) => item.path)).toEqual([
    "lib/counter.js",
    "lib/index.js",
    "src/main.js",
  ]);
  // Stand in for browser-only Blob module URLs using fixed test fixtures.
  const urls: string[] = [];
  for (const { parts } of modules) {
    const source = parts
      .map((part) => (typeof part === "number" ? JSON.stringify(urls[part]) : part))
      .join("");
    urls.push("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
  }
  const { values } = await import(urls.at(-1)!);
  expect(values).toEqual([1, 2, 'import "not a module"']);
});

test("invalid project imports fail with the offending module name", () => {
  const graph = (code: string) =>
    moduleGraph("main.js", code, [
      { path: "cycle.js", code: 'export * from "./main.js"' },
    ]);
  expect(() => graph('import "https://example.invalid/mod.js"')).toThrow("相对路径");
  expect(() => graph('import("pkg")')).toThrow("相对路径");
  expect(() => graph("import(path)")).toThrow("引号");
  expect(() => graph('import "../outside.js"')).toThrow("超出了项目目录");
  expect(() => graph('import "./missing.js"')).toThrow("missing.js");
  expect(() => graph('import "./cycle.js"')).toThrow("循环导入");
});

test("directory imports retain a syntax location for browser errors", () => {
  const [mod] = moduleGraph("app.js", 'import "./lib/";', [
    { path: "lib/index.js", code: "export function calc() {\n  return 1 + }" },
  ]);
  expect(mod.syntaxAt).toBe("lib/index.js:2");
});
