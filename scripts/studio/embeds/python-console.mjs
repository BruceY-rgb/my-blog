// A Markdown fence can contain many statements. Compile its entire body in
// interactive mode so CPython calls sys.displayhook and keeps the original lines.
// The wrapper's globals (source, stdin and helpers) stay out of the lesson.
export const pythonConsole = `
import __main__, ast, io, linecache, sys

sys.stdin = io.StringIO(stdin)
filename = "main.py"
if globals().get("project"):
    # Each run has a new Pyodide worker and its own in-memory filesystem.
    import os
    os.makedirs("/project", exist_ok=True)
    os.chdir("/project")
    filename = project["entry"]
    for file in [*project["files"], {"path": filename, "code": source}]:
        os.makedirs(os.path.dirname(file["path"]) or ".", exist_ok=True)
        with open(file["path"], "w", encoding="utf-8") as handle:
            handle.write(file["code"])
    folder = os.path.dirname(filename)
    sys.path[:0] = [os.path.abspath(folder), os.getcwd()]
    sys.argv = [filename]
    __main__.__file__ = filename
    __main__.__package__ = folder.replace("/", ".") or None

linecache.cache[filename] = (len(source), None, source.splitlines(True), filename)
tree = ast.parse(source, filename)
program = compile(ast.Interactive(body=tree.body), filename, "single",
                  flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True)
try:
    pending = eval(program, vars(__main__))
    if pending is not None:
        await pending
finally:
    sys.stdout.flush()
    sys.stderr.flush()
`;
