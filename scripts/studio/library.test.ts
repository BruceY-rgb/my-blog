import { test, expect } from "bun:test";
import {
  articleQuery,
  buildLibrary,
  openArticle,
  searchLibrary,
} from "./embeds/library-data";
import { detached } from "./embeds/records";
import type { ArticleLab, RepoEntry } from "./embeds/repository";

const home = "/my-blog/";
const lab: ArticleLab = {
  title: "时长转换",
  article: "第二章 数据类型",
  date: "2026-03-13",
  url: home + encodeURIComponent("笔记") + "/",
  anchor: "lab-clock",
  key: "lab:clock",
  revision: "abc",
  language: "py",
  code: "print(total_seconds)",
  stdin: "3850",
  notes: "先求整小时",
};
const file: RepoEntry = {
  title: "练习",
  id: crypto.randomUUID(),
  revision: "xyz",
  code: "console.log(1)",
  language: "js",
  notes: "调试",
  stdin: "",
  updated: 0,
};

test("相同实验名在两篇文章中分别定位，保留中文路径和锚点", () => {
  const other = { ...lab, url: home + "other/" };
  const [a, b] = buildLibrary([lab, other], [], [], home);
  expect(a.id).not.toEqual(b.id);
  expect(a.href).toBe(home + "playground/?" + articleQuery(lab.url, lab.key));
  expect(new URLSearchParams(a.href.split("?")[1]).get("article")).toBe(lab.url);
  expect(a.source).toBe(lab.url + "#lab-clock");
});

test("语言别名、文章标题、局部代码、标准输入、笔记、标识可跨字段组合查找", () => {
  const rows = buildLibrary([lab], [file], [], home);
  for (const query of ["Python 第二章", "LAB=clock", "TOTAL_sec 3850", "时长 整小时"]) {
    expect(searchLibrary(rows, query)).toEqual([rows[0]]);
  }
  expect(rows.map((i) => i.language)).toEqual(["python", "javascript"]);
  expect(searchLibrary(rows, "JavaScript 调试")).toEqual([rows[1]]);
  expect(searchLibrary(rows, "Python 调试")).toEqual([]);
});

test("汇总只隐藏已同步的本机副本，保留未写回内容及其独立入口", () => {
  const clean = openArticle(lab, []);
  const draft = {
    ...clean,
    id: crypto.randomUUID(),
    code: "print(123)",
    origin: { ...clean.origin!, dirty: true },
  };
  const repo = {
    ...file,
    repo: { id: file.id, revision: file.revision, dirty: false },
  };
  const rows = buildLibrary([lab], [file], [clean, repo, draft], home);
  expect(rows.map((i) => i.kind)).toEqual(["article", "repo", "local"]);
  expect(rows[2].href).toBe(home + "playground/?note=" + draft.id);
  expect(rows[2].dirty).toBe(true);
  expect(buildLibrary([], [], [clean, repo, draft], home)).toHaveLength(3);
});

test("打开原文不覆盖旧草稿，备份和复制剥离绑定", () => {
  const clean = openArticle(lab, []);
  expect(openArticle(lab, [clean]).id).toBe(clean.id);
  expect(openArticle({ ...lab, revision: "new" }, [clean]).id).not.toBe(clean.id);
  const dirty = { ...clean, origin: { ...clean.origin!, dirty: true } };
  expect(openArticle(lab, [dirty]).id).not.toBe(clean.id);
  expect(detached(dirty)).not.toHaveProperty("origin");
});
