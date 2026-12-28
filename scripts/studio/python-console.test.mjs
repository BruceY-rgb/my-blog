import assert from "node:assert/strict";
import test from "node:test";
import { loadPyodide } from "pyodide";
import { pythonConsole } from "./embeds/python-console.mjs";

// Only fixed fixtures run in Node. Article code runs inside the browser sandbox.
const py = await loadPyodide({ jsglobals: Object.create(null) });

async function execute(source, stdin = "", project) {
  const bytes = [];
  py.setStdout({
    write(chunk) {
      bytes.push(Buffer.from(chunk));
      return chunk.length;
    },
  });
  const globals = py.toPy({ source, stdin, project });
  let error;
  try {
    const result = await py.runPythonAsync(pythonConsole, { globals });
    assert.equal(result, undefined);
  } catch (e) {
    error = String(e);
  } finally {
    globals.destroy();
  }
  return { text: Buffer.concat(bytes).toString(), error };
}

test("Python displays each expression with its native representation", async () => {
  const result = await execute(`"你好"
False; True
2.0
-0.0
2 + 3j
{"entry": [True, None, "a\\nb"]}
10**24
`);
  assert.deepEqual(result, {
    text: "'你好'\nFalse\nTrue\n2.0\n-0.0\n(2+3j)\n{'entry': [True, None, 'a\\nb']}\n1000000000000000000000000\n",
    error: undefined,
  });
});

test("prints and input prompts stay literal, assignments and None stay silent", async () => {
  const result = await execute(
    `name = input("姓名：")
print(name)
name
None
print("完成", end="!")`,
    "小明\n",
  );
  assert.deepEqual(result, { text: "姓名：小明\n'小明'\n完成!", error: undefined });
});

test("interactive expressions honor scope, custom repr and the last result", async () => {
  const result = await execute(`class Value:
    def __repr__(self):
        "not printed"
        return "自定义"
Value()
for i in range(2):
    i + 1
_ * 3
def f():
    99
f()
"source" in globals()`);
  assert.deepEqual(result, { text: "自定义\n1\n2\n6\nFalse\n", error: undefined });
});

test("top-level await still displays the awaited value", async () => {
  const result = await execute(
    'import asyncio\nawait asyncio.sleep(0, result="ready")',
  );
  assert.deepEqual(result, { text: "'ready'\n", error: undefined });
});

test("tracebacks keep the original filename, line numbers and earlier output", async () => {
  const failure = await execute("2.0\n1 / 0\n99");
  assert.equal(failure.text, "2.0\n");
  assert.match(failure.error, /File "main\.py", line 2[^\n]*\n\s+1 \/ 0/);
  assert.match(failure.error, /ZeroDivisionError/);
  const syntax = await execute('print("never")\nx =');
  assert.equal(syntax.text, "");
  assert.match(syntax.error, /File "main\.py", line 2/);
  assert.match(syntax.error, /SyntaxError/);
});

test("nested Python entries can import siblings and project packages", async () => {
  const result = await execute(
    `import asyncio
from .labels import label
from scores import average
if __name__ == "__main__":
    print(__file__, label)
    await asyncio.sleep(0, result=average(input()))`,
    "3 4 5\n",
    {
      entry: "app/run.py",
      files: [
        { path: "app/labels.py", code: 'label = "平均分"' },
        { path: "scores/__init__.py", code: "from .maths import average" },
        {
          path: "scores/maths.py",
          code: "def average(line):\n    nums = list(map(int, line.split()))\n    return sum(nums) / len(nums)",
        },
      ],
    },
  );
  assert.deepEqual(result, { text: "app/run.py 平均分\n4.0\n", error: undefined });
});

test("Python project tracebacks retain both the entry and imported source", async () => {
  const result = await execute("from lib.calc import divide\ndivide(0)", "", {
    entry: "demo.py",
    files: [{ path: "lib/calc.py", code: "def divide(x):\n    return 1 / x" }],
  });
  assert.match(result.error, /File "demo\.py", line 2/);
  assert.match(
    result.error,
    /File "\/project\/lib\/calc\.py", line 2[^\n]*\n\s+return 1 \/ x/,
  );
  assert.match(result.error, /ZeroDivisionError/);
});
