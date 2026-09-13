import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  SandpackCodeEditor,
  SandpackFileExplorer,
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  defaultDark,
  defaultLight,
  type SandpackFiles,
  type SandpackPredefinedTemplate,
  type SandpackSetup,
} from "@codesandbox/sandpack-react";
import "../../styles/sandpack-workbench.css";

export interface SandpackPlaygroundProps {
  /** Sandpack 虚拟项目中的文件。 */
  files: SandpackFiles;
  /** 编辑器初始打开的文件。 */
  activeFile: string;
  /** 编辑器标签栏可见的文件。文件树会显示所有未隐藏文件。 */
  visibleFiles?: string[];
  /** Sandpack 项目模板，默认使用 React。 */
  template?: SandpackPredefinedTemplate;
  /** 用于自定义入口、依赖或运行环境。 */
  customSetup?: SandpackSetup;
  /** 固定工具栏左侧的案例标识。 */
  label?: string;
}

function useSiteTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const documentRoot = document.documentElement;
    const updateTheme = () => setTheme(documentRoot.dataset.theme === "dark" ? "dark" : "light");
    updateTheme();

    const observer = new MutationObserver(updateTheme);
    observer.observe(documentRoot, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}

type ResizeTarget = "explorer" | "preview";

interface DragState {
  target: ResizeTarget;
  startX: number;
  startWidth: number;
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

function FileTreeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
      <path d="M9.5 4v16" />
      <path d={open ? "m14.5 9-3 3 3 3" : "m11.5 9 3 3-3 3"} />
    </svg>
  );
}

function PreviewIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12s3.3-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.3 5.5-9.5 5.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.4" />
      {!open && <path d="M4 4 20 20" />}
    </svg>
  );
}

function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {active ? (
        <path d="M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6" />
      ) : (
        <path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5" />
      )}
    </svg>
  );
}

export default function SandpackPlayground({
  files,
  activeFile,
  visibleFiles,
  template = "react",
  customSetup,
  label = "互动代码",
}: SandpackPlaygroundProps) {
  const theme = useSiteTheme();
  const workbenchRef = useRef<HTMLDivElement>(null);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [explorerWidth, setExplorerWidth] = useState(180);
  const [previewWidth, setPreviewWidth] = useState(320);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const updateFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === workbenchRef.current);
    };

    document.addEventListener("fullscreenchange", updateFullscreenState);
    return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
  }, []);

  const beginResize = (target: ResizeTarget, event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragState({
      target,
      startX: event.clientX,
      startWidth: target === "explorer" ? explorerWidth : previewWidth,
    });
  };

  const resize = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;

    const offset = event.clientX - dragState.startX;
    if (dragState.target === "explorer") {
      setExplorerWidth(clamp(dragState.startWidth + offset, 144, 360));
    } else {
      setPreviewWidth(clamp(dragState.startWidth - offset, 260, 620));
    }
  };

  const stopResize = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragState(null);
  };

  const resizeWithKeyboard = (
    target: ResizeTarget,
    event: KeyboardEvent<HTMLDivElement>,
  ) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    const amount = event.shiftKey ? 40 : 16;
    const direction = event.key === "ArrowRight" ? 1 : -1;
    if (target === "explorer") {
      setExplorerWidth((width) => clamp(width + direction * amount, 144, 360));
    } else {
      setPreviewWidth((width) => clamp(width - direction * amount, 260, 620));
    }
  };

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    await workbenchRef.current?.requestFullscreen();
  };

  const layoutStyle = {
    "--explorer-width": `${explorerWidth}px`,
    "--preview-width": `${previewWidth}px`,
  } as CSSProperties;
  const resolvedFiles: SandpackFiles = {
    "/App.js": { code: "", hidden: true },
    ...files,
  };

  return (
    <SandpackProvider
      template={template}
      customSetup={customSetup}
      files={resolvedFiles}
      theme={theme === "dark" ? defaultDark : defaultLight}
      options={{
        activeFile,
        visibleFiles: visibleFiles ?? Object.keys(files),
        recompileMode: "delayed",
        recompileDelay: 350,
      }}
    >
      <div
        ref={workbenchRef}
        className="sandpack-workbench-shell"
        data-explorer-open={explorerOpen}
        data-preview-open={previewOpen}
        data-resizing={Boolean(dragState)}
      >
        <div className="sandpack-workbench__toolbar">
          <div className="sandpack-workbench__context">
            <span className="sandpack-workbench__status" aria-hidden="true" />
            {label}
          </div>
          <div className="sandpack-workbench__commands">
            <button
              type="button"
              className="sandpack-workbench__command"
              aria-label={previewOpen ? "收起预览" : "展开预览"}
              aria-pressed={previewOpen}
              title={previewOpen ? "收起预览" : "展开预览"}
              onClick={() => setPreviewOpen((open) => !open)}
            >
              <PreviewIcon open={previewOpen} />
            </button>
            <button
              type="button"
              className="sandpack-workbench__command"
              aria-label={isFullscreen ? "退出全屏" : "进入全屏"}
              aria-pressed={isFullscreen}
              title={isFullscreen ? "退出全屏" : "进入全屏"}
              onClick={toggleFullscreen}
            >
              <FullscreenIcon active={isFullscreen} />
            </button>
          </div>
        </div>
        <div className="sandpack-workbench__viewport">
          <SandpackLayout className="sandpack-workbench" style={layoutStyle}>
            <aside className="sandpack-workbench__explorer" aria-label="项目文件">
              <p className="sandpack-workbench__eyebrow">
                <span className="sandpack-workbench__eyebrow-label">项目文件</span>
                <button
                  type="button"
                  className="sandpack-workbench__panel-toggle"
                  aria-label={explorerOpen ? "收起文件树" : "展开文件树"}
                  aria-pressed={explorerOpen}
                  title={explorerOpen ? "收起文件树" : "展开文件树"}
                  onClick={() => setExplorerOpen((open) => !open)}
                >
                  <FileTreeIcon open={explorerOpen} />
                </button>
              </p>
              <SandpackFileExplorer autoHiddenFiles initialCollapsedFolder={[]} />
            </aside>
            <div
              className="sandpack-workbench__resizer sandpack-workbench__resizer--explorer"
              role="separator"
              aria-orientation="vertical"
              aria-label="调整文件树宽度"
              tabIndex={0}
              onPointerDown={(event) => beginResize("explorer", event)}
              onPointerMove={resize}
              onPointerUp={stopResize}
              onPointerCancel={stopResize}
              onKeyDown={(event) => resizeWithKeyboard("explorer", event)}
            />
            <section className="sandpack-workbench__editor" aria-label="代码编辑器">
              <SandpackCodeEditor
                showTabs
                showLineNumbers
                showInlineErrors
                showRunButton
                wrapContent
              />
            </section>
            <div
              className="sandpack-workbench__resizer sandpack-workbench__resizer--preview"
              role="separator"
              aria-orientation="vertical"
              aria-label="调整预览宽度"
              tabIndex={0}
              onPointerDown={(event) => beginResize("preview", event)}
              onPointerMove={resize}
              onPointerUp={stopResize}
              onPointerCancel={stopResize}
              onKeyDown={(event) => resizeWithKeyboard("preview", event)}
            />
            <section className="sandpack-workbench__preview" aria-label="运行预览">
              <SandpackPreview
                showNavigator={false}
                showOpenInCodeSandbox={false}
                showRefreshButton
                showOpenNewtab
              />
            </section>
          </SandpackLayout>
        </div>
      </div>
    </SandpackProvider>
  );
}
