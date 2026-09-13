import type { SandpackFiles } from "@codesandbox/sandpack-react";
import type { SandpackPlaygroundProps } from "../../components/react/SandpackPlayground";

const files: SandpackFiles = {
  "/App.jsx": {
    active: true,
    code: `import { useEffect, useState } from "react";
import ProblemDetail from "./ProblemDetail";
import ProblemList from "./ProblemList";

function getPathname() {
  return window.location.pathname;
}

export default function App() {
  const [path, setPath] = useState(getPathname);

  useEffect(() => {
    const syncPath = () => setPath(getPathname());
    window.addEventListener("popstate", syncPath);
    return () => window.removeEventListener("popstate", syncPath);
  }, []);

  const match = path.match(/^\\/problem\\/(\\d+)$/);
  const content = match ? <ProblemDetail id={Number(match[1])} /> : <ProblemList />;

  return (
    <main>
      <p className="browser-path" aria-label="当前浏览器路径">
        <span aria-hidden="true">⌁</span>
        {path}
      </p>
      {content}
    </main>
  );
}`,
  },
  "/ProblemDetail.jsx": {
    code: `import { PROBLEMS } from "./problems";
import { Link } from "./router";

export default function ProblemDetail({ id }) {
  const problem = PROBLEMS.find((item) => item.id === id);

  if (!problem) {
    return (
      <section className="empty-state">
        <p>没有找到这道题。</p>
        <Link to="/">返回题目列表</Link>
      </section>
    );
  }

  return (
    <section className="problem-detail">
      <Link className="back-link" to="/">← 返回题目列表</Link>
      <p className="eyebrow">PROBLEM {problem.id}</p>
      <h1>{problem.title}</h1>
      <p className="difficulty">{problem.difficulty}</p>
      <p>{problem.description}</p>
      <pre><code>{problem.code}</code></pre>
    </section>
  );
}`,
  },
  "/ProblemList.jsx": {
    code: `import { PROBLEMS } from "./problems";
import { Link } from "./router";

export default function ProblemList() {
  return (
    <section>
      <p className="eyebrow">MINI ROUTER</p>
      <h1>题目列表</h1>
      <p className="intro">点击题目，观察地址栏路径与页面内容同时切换。</p>
      <div className="problem-list">
        {PROBLEMS.map((problem) => (
          <Link className="problem-card" key={problem.id} to={"/problem/" + problem.id}>
            <span>{problem.id}. {problem.title}</span>
            <small>{problem.difficulty} <b aria-hidden="true">→</b></small>
          </Link>
        ))}
      </div>
    </section>
  );
}`,
  },
  "/index.js": {
    code: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode><App /></StrictMode>
);`,
  },
  "/problems.js": {
    code: `export const PROBLEMS = [
  {
    id: 1,
    title: "二分搜索",
    difficulty: "简单",
    description: "在有序数组中，每次排除一半范围来寻找目标值。",
    code: "function binarySearch(numbers, target) {\\n  let left = 0;\\n  let right = numbers.length - 1;\\n\\n  while (left <= right) {\\n    const middle = Math.floor((left + right) / 2);\\n    if (numbers[middle] === target) return middle;\\n    if (numbers[middle] < target) left = middle + 1;\\n    else right = middle - 1;\\n  }\\n  return -1;\\n}",
  },
  {
    id: 2,
    title: "斐波那契数列",
    difficulty: "简单",
    description: "用迭代方式计算第 n 个斐波那契数，避免重复递归。",
    code: "function fibonacci(n) {\\n  let previous = 0;\\n  let current = 1;\\n\\n  for (let index = 0; index < n; index += 1) {\\n    [previous, current] = [current, previous + current];\\n  }\\n  return previous;\\n}",
  },
];`,
  },
  "/router.jsx": {
    code: `export function Link({ to, children, onClick, ...props }) {
  function handleClick(event) {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) return;

    event.preventDefault();
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  return <a href={to} onClick={handleClick} {...props}>{children}</a>;
}`,
  },
  "/styles.css": {
    code: `* { box-sizing: border-box; }

body {
  margin: 0;
  background: #f8fafc;
  color: #17202a;
  font-family: ui-sans-serif, system-ui, sans-serif;
}

main {
  max-width: 42rem;
  margin: 0 auto;
  padding: 2rem 1.5rem 3rem;
}

.browser-path {
  display: flex;
  gap: .5rem;
  align-items: center;
  margin: 0 0 2rem;
  padding: .65rem .8rem;
  border: 1px solid #d6dde5;
  border-radius: .4rem;
  background: #fff;
  color: #5b6675;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: .8rem;
}

.browser-path span { color: #006cac; font-size: 1rem; }
.eyebrow { margin: 0 0 .7rem; color: #006cac; font-size: .72rem; font-weight: 800; letter-spacing: .13em; }
h1 { margin: 0; font-size: clamp(1.75rem, 5vw, 2.35rem); letter-spacing: -.045em; }
.intro { max-width: 34rem; margin: .85rem 0 1.5rem; color: #5b6675; line-height: 1.65; }

.problem-list { display: grid; gap: .7rem; }
.problem-card {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: center;
  padding: 1rem 1.1rem;
  border: 1px solid #d6dde5;
  border-radius: .45rem;
  background: #fff;
  color: inherit;
  text-decoration: none;
}
.problem-card:hover { border-color: #006cac; color: #006cac; }
.problem-card small { color: #087b71; font-weight: 700; white-space: nowrap; }
.problem-card b { margin-left: .35rem; }

.back-link { color: #006cac; font-weight: 700; text-decoration: none; }
.problem-detail h1 { margin-top: .5rem; }
.difficulty { display: inline-block; margin: .8rem 0 1rem; padding: .18rem .5rem; border-radius: 999px; background: #dff6f2; color: #087b71; font-size: .8rem; font-weight: 700; }
.problem-detail > p:last-of-type { line-height: 1.7; }
pre { margin: 1.5rem 0 0; padding: 1rem; overflow-x: auto; border: 1px solid #d6dde5; border-radius: .45rem; background: #eef3f7; font-size: .83rem; line-height: 1.55; }
.empty-state { padding: 2rem 0; }
`,
  },
  "/public/index.html": {
    code: `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8" /><title>迷你路由</title></head><body><div id="root"></div></body></html>`,
  },
};

export const miniRoutePlayground = {
  files,
  activeFile: "/App.jsx",
  visibleFiles: [
    "/App.jsx",
    "/ProblemDetail.jsx",
    "/ProblemList.jsx",
    "/router.jsx",
    "/problems.js",
    "/index.js",
    "/styles.css",
    "/public/index.html",
  ],
  customSetup: {
    entry: "/index.js",
  },
  label: "React · 迷你路由",
} satisfies SandpackPlaygroundProps;
