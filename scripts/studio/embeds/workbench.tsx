import { createRoot } from "react-dom/client";
import SandpackPlayground from "../../../src/components/react/SandpackPlayground";
import { csrRenderPlayground } from "../../../src/data/sandpack/csrRender";
import { miniRoutePlayground } from "../../../src/data/sandpack/miniRoute";
import { useStateRoutePlayground } from "../../../src/data/sandpack/useStateRoute";
import "./workbench.css";

const demos = {
  "use-state": useStateRoutePlayground,
  "mini-route": miniRoutePlayground,
  csr: csrRenderPlayground,
};

function syncTheme() {
  try {
    document.documentElement.dataset.theme =
      localStorage.getItem("brucey.studio.dark") === "true" ? "dark" : "light";
  } catch {
    // An embedded page may have no access to storage. Use the default theme.
  }
}

syncTheme();
window.addEventListener("storage", syncTheme);

const root = document.getElementById("workbench")!;
const standalone = root.dataset.demo === "playground";
const requested = standalone
  ? new URLSearchParams(location.search).get("demo")
  : root.dataset.demo;
const active =
  requested === "mini-route" || requested === "csr" ? requested : "use-state";

createRoot(root).render(
  <>
    {standalone && (
      <header>
        <a className="home" href="../" aria-label="BruceY 首页">
          BruceY<span>.</span>
        </a>
        <nav aria-label="互动代码示例">
          {Object.entries(demos).map(([id, demo]) => (
            <a
              key={id}
              href={`?demo=${id}`}
              aria-current={active === id ? "page" : undefined}
            >
              {demo.label}
            </a>
          ))}
        </nav>
      </header>
    )}
    <SandpackPlayground {...demos[active]} />
  </>,
);
