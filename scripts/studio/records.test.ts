import { beforeEach, expect, test } from "bun:test";
import { parseLabs } from "./lab-markdown.mjs";
import {
  discard,
  markdown,
  records,
  restore,
  save,
  type Entry,
} from "./embeds/records";

const sample: Entry = {
  id: crypto.randomUUID(),
  title: "求和",
  code: "print(sum([1,2]))",
  notes: "测试",
  stdin: "",
  language: "python",
  updated: 10,
  source: "/my-blog/2026/03/13/Python/Chapter2/#td-code-7",
  result: { text: "3", elapsed: 500, error: false },
};
const backup = (...entries: Entry[]) =>
  JSON.stringify({ format: "brucey-lab-v1", entries });
beforeEach(() => {
  const values: Record<string, string> = {};
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values[key],
      setItem(key: string, value: string) {
        values[key] = value;
        Object.defineProperty(this, key, {
          enumerable: true,
          configurable: true,
          value,
        });
      },
      removeItem(key: string) {
        delete values[key];
        delete (this as Record<string, unknown>)[key];
      },
    },
  });
});

test("本机记录按编辑时间排序，删除不影响其他记录", () => {
  const newer = { ...sample, id: crypto.randomUUID(), updated: 11 };
  save(newer);
  save(sample);
  expect(records()).toEqual([newer, sample]);
  discard(newer.id);
  expect(records()).toEqual([sample]);
});
test("恢复跳过重复内容，保留本地修改和原始运行结果", () => {
  save({ ...sample, title: "另一个版本" });
  expect(restore(backup(sample))).toEqual({ added: 1, full: false });
  expect(restore(backup(sample)).added).toBe(0);
  expect(records()).toHaveLength(2);
  expect(records().find((x) => x.id === sample.id)?.title).toBe("另一个版本");
  expect(records().find((x) => x.id !== sample.id)?.result).toEqual(sample.result);
});
test("导入副本不能携带旧文件的写入目标", () => {
  const row = {
    ...sample,
    repo: { id: crypto.randomUUID(), revision: "external" },
    origin: { url: "/my-blog/", key: "lab:other", dirty: true, revision: "test" },
  };
  expect(restore(backup(row)).added).toBe(1);
  expect(records()[0]).not.toHaveProperty("repo");
  expect(records()[0]).not.toHaveProperty("origin");
});

test("拒绝无效来源和格式，存储失败有明确返回值", () => {
  expect(() =>
    restore(backup(sample, { ...sample, source: "https://example.invalid" })),
  ).toThrow();
  expect(() => restore("{}")).toThrow();
  expect(records()).toHaveLength(0);
  localStorage.setItem = () => {
    throw new Error("quota");
  };
  expect(save(sample)).toBe(false);
  expect(restore(backup(sample))).toEqual({ added: 0, full: true });
});
test("Markdown 能保留嵌套围栏、输入、输出和来源", () => {
  const md = markdown(
    { ...sample, code: "```python\nprint(1)\n```", language: "markdown", stdin: "2" },
    "3",
  );
  expect(md).toContain("````markdown lab=snippet-");
  expect(md).toContain("```text stdin");
  expect(md).toContain("> [!NOTE]\n> 测试");
  expect(md).toContain("\n2\n");
  expect(md).toContain("\n3\n");
  expect(md).toContain(sample.source!);
});

const project = {
  ...sample,
  entry: "run.py",
  code: "from tools.calc import total\nprint(total(input()))",
  files: [
    { path: "tools/__init__.py", code: "" },
    {
      path: "tools/calc.py",
      code: "def total(s):\n    return sum(map(int, s.split()))",
    },
  ],
  stdin: "1 2",
};

test("项目的备份和 Markdown 均保留自定义入口、子目录、空文件和运行输入", () => {
  expect(restore(backup(project, project)).added).toBe(1);
  const [draft] = records();
  expect(draft.files).toEqual(project.files);
  const [lab] = parseLabs(markdown(draft, draft.result?.text));
  const { entry, code, files, stdin, notes } = project;
  expect(lab).toMatchObject({ entry, code, files, stdin, notes });
  expect(
    restore(
      backup(
        { ...project, entry: "main.py" },
        { ...project, files: [] },
        { ...project, files: [{ path: "tools/calc.py", code: "pass" }] },
        { ...project, files: [{ path: "tools/calc.py", code: "pass # new" }] },
      ),
    ).added,
  ).toBe(4);
});

test("无效文件路径不能覆盖草稿，也不会导致备份仅部分导入", () => {
  const invalid = { ...project, files: [{ path: "../outside.py", code: "pass" }] };
  expect(() => restore(backup(sample, invalid))).toThrow();
  expect(records()).toHaveLength(0);
  expect(save(project)).toBe(true);
  expect(save(invalid)).toBe(false);
  expect(records()).toEqual([project]);
});
