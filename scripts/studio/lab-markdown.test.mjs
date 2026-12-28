import test from "node:test";
import assert from "node:assert/strict";
import { parseLabs, formatLab } from "./lab-markdown.mjs";

const block = (info, code, marker = "```") => [marker + info, code, marker].join("\n");
const input = block("text stdin", "2\n3\n");
const annotation = "> [!NOTE]\n> 第一行\n>\n> 第二行";
const example = { language: "python", id: "clock", code: "print(input())" };

test("正文中的顶格围栏保留原文偏移，包括 BOM、中文、emoji 与 CRLF", () => {
  const prefix = "\uFEFF---\r\ntitle: 例子 🌕\r\n---\r\n\r\n# 说明\r\n";
  const raw = [block("python lab=clock", "print(1)\n\n", "~~~"), input, annotation]
    .join("\n\n")
    .replaceAll("\n", "\r\n");
  const suffix = "\r\n\r\n继续学习";
  const source = prefix + raw + suffix;
  const [lab] = parseLabs(source);
  assert.deepEqual(lab, {
    start: prefix.length,
    end: prefix.length + raw.length,
    language: "python",
    id: "clock",
    marked: true,
    code: "print(1)\r\n\r\n",
    stdin: "2\r\n3\r\n",
    notes: "第一行\n\n第二行",
  });
  assert.equal(source.slice(lab.start, lab.end), raw);
  assert.equal(source.slice(0, lab.start) + source.slice(lab.end), prefix + suffix);
});

test("跳过头部、列表、引用、HTML、缩进和特殊属性，不匹配围栏内的示例", () => {
  const inner = block("python lab=clock", "0");
  const outer = block("markdown", inner, "````");
  for (const delimiter of ["---", "+++"]) {
    const source = [
      [delimiter, inner, delimiter].join("\n"),
      inner.replace(/^/gm, "> "),
      "- 嵌套代码\n\n" + inner.replace(/^/gm, "  "),
      "<pre>\n" + inner + "\n</pre>",
      inner.replace(/^/gm, " "),
      block("js {hl_lines=[1]}", "log()"),
      block("java title=Test.java", "class Test {}"),
      outer,
      "```unknown\n未闭合",
    ].join("\n\n");
    const records = parseLabs(source);
    assert.equal(records.length, 1);
    assert.equal(records[0].code, inner);
    assert.equal(source.slice(records[0].start, records[0].end), outer);
  }
});

test("普通围栏不认领相邻输入、笔记或正文，升级时只替换选中的片段", () => {
  const plain = block(" c++", "return 1;");
  const tail = "\n\n" + [input, annotation, "正文", block("", "示例")].join("\n\n");
  const markdown = plain + tail;
  const [first, second] = parseLabs(markdown);
  assert.deepEqual(first, {
    start: 0,
    end: plain.length,
    language: "c++",
    id: "",
    marked: false,
    code: "return 1;",
    stdin: "",
    notes: "",
  });
  assert.equal(second.language, "");
  assert.equal(second.code, "示例");
  assert.equal(markdown.slice(first.end), tail);
  const result = formatLab({ ...first, id: "demo-1" });
  assert.equal(result, block("c++ lab=demo-1", "return 1;"));
});

test("无 id 的 lab 允许多次出现，输入和笔记分别可选", () => {
  const lab = block("js lab", "a()");
  const source = [lab, input, lab, annotation, lab].join("\n\n");
  const records = parseLabs(source);
  assert.deepEqual(
    records.map(({ id, marked, stdin, notes }) => ({ id, marked, stdin, notes })),
    [
      { id: "", marked: true, stdin: "2\n3\n", notes: "" },
      { id: "", marked: true, stdin: "", notes: "第一行\n\n第二行" },
      { id: "", marked: true, stdin: "", notes: "" },
    ],
  );
});

test("不把其他引用、分隔段落或同一引用里未加 > 的正文写入笔记", () => {
  const lab = formatLab(example);
  for (const unrelated of [
    "\n" + annotation,
    "\n\n\n" + input,
    "\n\n> 普通提示",
    "\n\n> [!TIP]\n> 提示",
    "\n\n普通段落\n\n" + annotation,
    "\n\n" + block("text", "不是输入"),
  ]) {
    const [parsed] = parseLabs(lab + unrelated);
    assert.equal(parsed.end, lab.length);
  }
  const body = [lab, annotation].join("\n\n");
  const [parsed] = parseLabs(body + "\n相邻正文\n\n> 引用");
  assert.equal(parsed.end, body.length);
  assert.equal(parsed.notes, "第一行\n\n第二行");
});

test("嵌套反引号、多行输入和带 HTML 的笔记可以无损往返", () => {
  const entry = {
    ...example,
    code: "```js\n\n```\n````\n",
    stdin: "第一行\n```\n第二行\n\n",
    notes: "A < B & C\n\n<script>bad</script>\n[链接](url) &lt;\n ",
  };
  const text = formatLab(entry);
  assert.match(text, /^`````python lab=clock\n/);
  assert.ok(!text.endsWith("\n"));
  assert.ok(!text.includes("<script>") && !text.includes("[链接]"));
  assert.deepEqual(parseLabs(text), [
    { ...entry, start: 0, end: text.length, marked: true },
  ]);
});

test("拒绝重复 id、不安全的语言或标识、缺失的结束围栏", () => {
  const lab = formatLab(example);
  assert.throws(() => parseLabs(lab + "\n\n" + lab), /重复/);
  assert.throws(() => parseLabs("```python lab=bad\nno end"), /闭合/);
  assert.throws(() => parseLabs(lab + "\n\n```text stdin\n1"), /闭合/);
  assert.throws(() => parseLabs("---\ntitle: 示例\n" + lab), /头部/);
  for (const id of ["", "实验", "*", "a/b", "a".repeat(65)]) {
    assert.throws(() => formatLab({ ...example, id }), /标识/);
    assert.throws(() => parseLabs(block("py lab=" + id, "pass")), /标识/);
  }
  assert.throws(() => formatLab({ ...example, language: "js\n```" }), /语言/);
  assert.throws(() => formatLab({ ...example, code: "\0" }), /空字符/);
});

test("原文及每个编辑字段均拒绝 Hugo 短代码", () => {
  for (const shortcode of ["{{< example >}}", "{{% test %}}"]) {
    assert.throws(() => parseLabs(block("html", shortcode)), /短代码/);
    for (const key of ["stdin", "code", "notes"])
      assert.throws(() => formatLab({ ...example, [key]: shortcode }), /短代码/);
  }
});

test("仅显式禁用 Hugo 渲染的独立实验记录可包含短代码", () => {
  const options = { allowShortcodes: true };
  const entry = { ...example, code: "{{< sample >}}", notes: "{{% example %}}" };
  const text = formatLab(entry, options);
  assert.throws(() => parseLabs(text), /短代码/);
  assert.throws(() => formatLab(entry, { allowShortcodes: "true" }), /短代码/);
  assert.deepEqual(parseLabs(text, options), [
    { ...entry, stdin: "", start: 0, end: text.length, marked: true },
  ]);
});

test("连续的 file 围栏、输入和笔记归为一个实验，短语言名与反引号无损往返", () => {
  const start = formatLab(example);
  const helper = block("py file=src/统计.py", "msg = '```'\n\n", "~~~");
  const empty = block("python file=src/__init__.py", "");
  const body = [start, helper, empty, input, annotation].join("\n\n");
  const first = parseLabs(body);
  assert.deepEqual(first, [
    {
      ...example,
      start: 0,
      end: body.length,
      marked: true,
      entry: "main.py",
      files: [
        { path: "src/统计.py", code: "msg = '```'\n\n" },
        { path: "src/__init__.py", code: "" },
      ],
      stdin: "2\n3\n",
      notes: "第一行\n\n第二行",
    },
  ]);
  const markdown = formatLab(first[0]);
  assert.ok(markdown.startsWith(start + "\n\n````python file=src/统计.py"));
  assert.deepEqual(parseLabs(markdown), [{ ...first[0], end: markdown.length }]);
});

test("有名入口独立保留，只有带辅助文件的默认入口可省略 file 属性", () => {
  const base = {
    language: "js",
    id: "demo",
    code: "console.log(1)",
    stdin: "",
    notes: "",
  };
  for (const entry of ["src/index.js", "main.js"]) {
    for (const files of [[], [{ path: "src/utils.js", code: "export const x = 3" }]]) {
      const data = { ...base, entry, files };
      const markdown = formatLab(data);
      const info = markdown.split("\n")[0];
      assert.equal(
        info.includes(" file=" + entry),
        entry !== "main.js" || files.length === 0,
      );
      assert.deepEqual(parseLabs(markdown), [
        { ...data, start: 0, end: markdown.length, marked: true },
      ]);
    }
  }
  const source = block("javascript lab", "go()") + "\n\n" + block("js file=a.js", "");
  assert.equal(parseLabs(source)[0].entry, "main.js");
});

test("普通代码和另一个实验不能并入项目，辅助文件须紧邻入口", () => {
  const main = formatLab(example);
  const file = block("python file=more.py", "pass");
  const other = block("python lab=other file=other.py", "pass");
  for (const suffix of [
    "\n" + file,
    "\n\n\n" + file,
    "\n\n正文\n\n" + file,
    "\n\n" + block("python", "pass") + "\n\n" + file,
    "\n\n" + file.replace(/^/gm, "> "),
    "\n\n" + other,
  ]) {
    const [lab] = parseLabs(main + suffix);
    assert.equal(lab.end, main.length);
    assert.ok(!("entry" in lab) && !("files" in lab));
  }
  const ordinary = block("python", "x = 1");
  const [plain, lab, next] = parseLabs(
    [ordinary, file, main, file, other].join("\n\n"),
  );
  assert.equal(plain.end, ordinary.length);
  assert.equal(lab.files.length, 1);
  assert.equal(next.entry, "other.py");
});

test("文件语言、路径、数量、内容与冲突一并校验", () => {
  const start = formatLab(example) + "\n\n";
  const project = { ...example, entry: "main.py", files: [] };
  const helper = (path, code = "pass") => ({ path, code });
  for (const path of [
    "",
    "/tmp/a.py",
    "../a.py",
    "a/../b.py",
    "a/./b.py",
    ".hidden/a.py",
    "d//a.py",
    "a\\b.py",
    "C:/a.py",
    "a b.py",
    "a%2fb.py",
    "a#b.py",
    "a.js",
    "main.py",
    "main.py/a.py",
    "x".repeat(158) + ".py",
  ]) {
    assert.throws(() => parseLabs(start + block("py file=" + path, "pass")), path);
    assert.throws(() => formatLab({ ...project, files: [helper(path)] }), path);
  }
  for (const files of [
    [helper("a.py"), helper("a.py")],
    [helper("a.py/b.py"), helper("a.py")],
    [helper("a.py", null)],
    [helper("a.py", "{{< note >}}")],
    Array.from({ length: 32 }, (_, i) => helper(i + ".py")),
    null,
    undefined,
  ])
    assert.throws(() => formatLab({ ...project, files }));
  assert.throws(() => formatLab({ ...example, files: [] }));
  assert.throws(() => parseLabs(start + block("js file=mod.js", "")), /语言/);
  assert.throws(() => parseLabs(block("rust lab=foo file=demo.rs", "")), /支持/);
  assert.throws(() => parseLabs(start + "```py file=mod.py\npass"), /闭合/);
});
