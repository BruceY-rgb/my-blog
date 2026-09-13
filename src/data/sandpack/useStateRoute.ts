import type { SandpackFiles } from "@codesandbox/sandpack-react";
import type { SandpackPlaygroundProps } from "../../components/react/SandpackPlayground";

const files: SandpackFiles = {
  "/App.jsx": {
    active: true,
    code: `import { useState } from "react";
import { problems } from "./problems";
import ProblemDetail from "./ProblemDetail";
import ProblemList from "./ProblemList";

export default function App() {
  const [selectedProblem, setSelectedProblem] = useState(null);

  return selectedProblem ? (
    <ProblemDetail
      problem={selectedProblem}
      onBack={() => setSelectedProblem(null)}
    />
  ) : (
    <ProblemList problems={problems} onSelect={setSelectedProblem} />
  );
}`,
  },
  "/ProblemDetail.jsx": {
    code: `export default function ProblemDetail({ problem, onBack }) {
  return (
    <main>
      <nav>
        <button onClick={onBack}>← 返回题目列表</button>
      </nav>
      <h1>{problem.title}</h1>
      <p>难度：{problem.level}</p>
      <p>
        页面没有重新加载；<code>useState</code> 改变后，React
        渲染了另一个组件。
      </p>
    </main>
  );
}`,
  },
  "/ProblemList.jsx": {
    code: `export default function ProblemList({ problems, onSelect }) {
  return (
    <main>
      <h1>题目列表</h1>
      <p>点击任意题目，观察右侧预览如何即时切换。</p>
      <ol>
        {problems.map((problem) => (
          <li key={problem.id}>
            <button onClick={() => onSelect(problem)}>
              {problem.id}. {problem.title}
              <span>{problem.level}</span>
            </button>
          </li>
        ))}
      </ol>
    </main>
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
    code: `export const problems = [
  { id: 1, title: "二分搜索", level: "简单" },
  { id: 2, title: "斐波那契数列", level: "简单" },
];`,
  },
  "/styles.css": {
    code: `* { box-sizing: border-box; }
body {
  margin: 0;
  color: #17202a;
  font-family: ui-sans-serif, system-ui, sans-serif;
}
main { max-width: 42rem; margin: 0 auto; padding: 2.5rem 1.5rem; }
nav { margin-bottom: 2rem; }
ol { display: grid; gap: .75rem; padding: 0; list-style-position: inside; }
li { border: 1px solid #d6dde5; border-radius: .35rem; padding: .75rem; }
button { border: 0; background: transparent; cursor: pointer; font: inherit; }
li button { display: flex; width: 100%; justify-content: space-between; text-align: left; }
span { color: #087b71; }
code { background: #eef2f5; padding: .1rem .3rem; }`,
  },
  "/public/index.html": {
    code: `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8" /><title>题目列表</title></head><body><div id="root"></div></body></html>`,
  },
};

export const useStateRoutePlayground = {
  files,
  activeFile: "/App.jsx",
  visibleFiles: [
    "/App.jsx",
    "/ProblemDetail.jsx",
    "/ProblemList.jsx",
    "/index.js",
    "/problems.js",
    "/styles.css",
    "/public/index.html",
  ],
  label: "React · useState",
} satisfies SandpackPlaygroundProps;
