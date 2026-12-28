import { checkProject, type ProjectFiles } from "../project-files.mjs";
import { moduleGraph } from "./javascript-project";
import { pythonConsole } from "./python-console.mjs";

type Language = "python" | "javascript";
type Assets = Record<string, Blob>;
type Modules = ReturnType<typeof moduleGraph>;

// Only fixed local assets are fetched, and only after Run. Immutable Blobs can
// be shared with a fresh worker for each run without copying the whole runtime.
let runtime: Assets | undefined;
async function pythonAssets(signal: AbortSignal): Promise<Assets> {
  if (runtime) return runtime;
  const root = new URL("../python/", import.meta.url);
  const files = [
    "pyodide.js",
    "pyodide.asm.js",
    "pyodide.asm.wasm",
    "python_stdlib.zip",
    "pyodide-lock.json",
  ];
  const entries = await Promise.all(
    files.map(async (file) => {
      const response = await fetch(new URL(file, root), {
        mode: "same-origin",
        redirect: "error",
        signal,
      });
      if (!response.ok) throw new Error(file);
      return [file, await response.blob()] as const;
    }),
  );
  return (runtime = Object.fromEntries(entries));
}

// These two functions run in separate realms. Keep them self-contained. User
// code and stdin always travel as structured data, never as part of srcdoc.
function workerMain() {
  self.onmessage = async ({ data, ports }) => {
    self.onmessage = null;
    const send = ports[0].postMessage.bind(ports[0]);
    const {
      code,
      stdin,
      files,
      project,
      modules,
    }: {
      code: string;
      stdin: string;
      files?: Assets;
      project?: ProjectFiles;
      modules?: Modules;
    } = data;
    const limit = 24_000;
    let output = "";
    let truncated = false;
    function write(text: string) {
      if (truncated) return;
      const space = limit - output.length;
      output += text.slice(0, space);
      if (text.length > space) {
        truncated = true;
        output += "\n… 输出过长，已截断";
      }
    }
    function format(value: unknown) {
      if (typeof value === "object" && value && !(value instanceof Error)) {
        try {
          return JSON.stringify(value, (_, v) =>
            typeof v === "bigint" ? String(v) : v,
          );
        } catch {
          // Circular objects still have a useful string representation.
        }
      }
      return String(value);
    }
    // No nested workers or unsolicited messages to the runner frame.
    for (const key of ["Worker", "SharedWorker", "postMessage"])
      Object.defineProperty(self, key, { value: undefined });
    const urls: string[] = [];
    try {
      if (files) {
        // The worker inherits connect-src 'none'. Serve Pyodide's WASM and
        // standard library entirely from memory, even on a cold first run.
        const indexURL = "https://runtime.invalid/";
        self.fetch = async (url) => {
          const file = Object.keys(files).find((f) => indexURL + f === String(url));
          if (!file) throw new Error("实验室不支持网络请求");
          const type = file.endsWith(".wasm") ? "application/wasm" : files[file].type;
          return new Response(files[file], { headers: { "Content-Type": type } });
        };
        const { loadPyodide } = self as unknown as typeof import("pyodide");
        const py = await loadPyodide({ indexURL, jsglobals: Object.create(null) });
        const decoder = new TextDecoder();
        const streams = {
          write(bytes: Uint8Array) {
            write(decoder.decode(bytes, { stream: true }));
            return bytes.length;
          },
        };
        py.setStdout(streams);
        py.setStderr(streams);
        const globals = py.toPy({ source: code, stdin, project });
        send(null);
        try {
          await py.runPythonAsync(data.pythonConsole, { globals });
        } finally {
          globals.destroy();
          write(decoder.decode());
        }
      } else {
        const lines = stdin.split("\n");
        if (lines.at(-1) === "") lines.pop();
        const readline = () => lines.shift();
        const log = (...args: unknown[]) => write(args.map(format).join(" ") + "\n");
        Object.assign(self, { stdin, readline, prompt: readline });
        Object.assign(console, {
          log,
          info: log,
          warn: log,
          error: log,
          debug: log,
          table: log,
        });
        send(null);
        if (modules) {
          // Construct URLs in the worker's isolated origin. Its termination
          // discards the entire module graph, including partially loaded files.
          for (const { path, parts } of modules) {
            const source = parts.map((part) =>
              typeof part === "number" ? JSON.stringify(urls[part]) : part,
            );
            source.push("\n//# sourceURL=lab:///" + path);
            urls.push(
              URL.createObjectURL(new Blob(source, { type: "text/javascript" })),
            );
          }
          await import(urls[urls.length - 1]);
        } else {
          const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
          const result = await new AsyncFunction(code)();
          if (result !== undefined) write(format(result));
        }
      }
      send({ output, error: false });
    } catch (error) {
      // Keep frames from the lesson and omit Pyodide's internal Python frames.
      let message = String(error);
      if (files) {
        const first = message.indexOf(
          '  File "' + (project?.entry || "main.py") + '", line ',
        );
        if (first >= 0) message = message.slice(first);
        message = message.replaceAll('File "/project/', 'File "');
      } else if (modules && error instanceof Error && error.stack) {
        for (const [i, url] of urls.entries())
          message = message.replaceAll(url, modules[i].path);
        const trace = error.stack
          .split("\n")
          .filter((line) => line.includes("lab:///"));
        if (trace.length) message += "\n" + trace.join("\n").replaceAll("lab:///", "");
        else if (error instanceof SyntaxError) {
          const location = modules.find((mod) => mod.syntaxAt)?.syntaxAt;
          if (location) message += "\n    at " + location;
        }
      }
      if (output && !output.endsWith("\n")) write("\n");
      write(message);
      send({ output, error: true });
    }
  };
}

function frameMain() {
  window.onmessage = ({ data, source, ports }) => {
    if (source !== parent || !ports[0]) return;
    window.onmessage = null;
    const port = ports[0];
    const { sourceCode, ...job } = data;
    const channel = new MessageChannel();
    let worker: Worker;
    const failed = () => {
      worker?.terminate();
      port.postMessage({ output: "无法启动代码运行环境，请重试。", error: true });
    };
    try {
      const url = URL.createObjectURL(sourceCode);
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      window.onpagehide = () => worker.terminate();
      worker.onerror = failed;
      channel.port1.onmessage = ({ data }) => {
        if (data !== null) worker.terminate();
        port.postMessage(data);
      };
      worker.postMessage(job, [channel.port2]);
    } catch {
      failed();
    }
  };
}

export function runCode(
  language: Language,
  code: string,
  stdin: string,
  done: (output: string, error: boolean) => void,
  project: ProjectFiles = {},
): () => void {
  const controller = new AbortController();
  const frame = document.createElement("iframe");
  const channel = new MessageChannel();
  let timer = window.setTimeout(
    () => finish("运行环境加载超时，请重试。", true),
    30_000,
  );

  function finish(output: string, error: boolean) {
    if (controller.signal.aborted) return;
    controller.abort();
    clearTimeout(timer);
    channel.port1.close();
    frame.remove();
    done(output, error);
  }
  channel.port1.onmessage = ({ data }) => {
    if (data === null) {
      clearTimeout(timer);
      timer = window.setTimeout(() => finish("运行超时，已停止（8 秒）。", true), 8000);
    } else {
      finish(data.output, data.error);
    }
  };
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-scripts");
  frame.srcdoc = `<!doctype html>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' ${language === "javascript" && project.entry ? "blob:" : ""}; worker-src blob:; connect-src 'none'">
    <script>(${frameMain.toString()})();<\/script>`;
  frame.onload = async () => {
    let modules: Modules | undefined;
    const { entry, files: sources } = project;
    try {
      checkProject({ language, entry, files: sources });
      if (language === "javascript" && entry && sources)
        modules = moduleGraph(entry, code, sources);
    } catch (error) {
      finish(error instanceof Error ? error.message : String(error), true);
      return;
    }
    try {
      const files =
        language === "python" ? await pythonAssets(controller.signal) : undefined;
      if (controller.signal.aborted) return;
      const scripts = files
        ? [files["pyodide.asm.js"], "\n", files["pyodide.js"], "\n"]
        : [];
      const sourceCode = new Blob([...scripts, `(${workerMain.toString()})();`], {
        type: "text/javascript",
      });
      frame.contentWindow!.postMessage(
        {
          sourceCode,
          files,
          project: files && entry ? { entry, files: sources } : undefined,
          modules,
          pythonConsole: files ? pythonConsole : undefined,
          code,
          stdin: stdin.replace(/\r\n?/g, "\n"),
        },
        "*",
        [channel.port2],
      );
    } catch {
      finish("加载本地运行环境失败，请刷新后重试。", true);
    }
  };
  document.body.append(frame);
  return () => finish("已停止运行", true);
}
