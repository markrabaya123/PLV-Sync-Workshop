# Runs the student's main.py inside Pyodide. `source` and `typed` (the Input box) are set by worker.js.
import builtins
import io
import sys
import traceback

sys.stdin = io.StringIO(typed)


# works like a terminal: shows the prompt, then the answer taken from the Input box
def _input(prompt=""):
    print(prompt, end="", flush=True)
    line = sys.stdin.readline()
    if not line:
        print()
        raise EOFError("input() has nothing to read. Type your answers in the Input box, one per line, then Run again.")
    line = line.rstrip("\n")
    print(line)
    return line


def _run():
    builtins.input = _input
    with open("main.py", "w", encoding="utf-8") as f:
        f.write(source)
    try:
        exec(compile(source, "main.py", "exec"), {"__name__": "__main__", "__builtins__": builtins})
    except SystemExit as e:
        if e.code is not None and not isinstance(e.code, int):
            print(e.code, file=sys.stderr)
    except BaseException as e:
        sys.stdout.flush()
        error = traceback.TracebackException.from_exception(e)
        # hide this file's own lines, so students only see theirs
        error.stack[:] = [f for f in error.stack if f.filename != "<runner>"]
        print("".join(error.format()), end="", file=sys.stderr)
    sys.stdout.flush()
    sys.stderr.flush()


_run()
