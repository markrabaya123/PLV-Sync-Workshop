# Runs the student's main.py inside Pyodide. worker.js sets `source`, `ask` and `typed`:
# `ask` waits for a line typed in the console; browsers that can't wait get None and use `typed` (the Input box).
import builtins
import io
import sys
import traceback


class _Keyboard(io.TextIOBase):
    """sys.stdin: every line comes from the console while the program waits."""

    def __init__(self):
        self._left = ""
        self._ended = False

    def readable(self):
        return True

    def isatty(self):
        return True

    def readline(self, size=-1):
        if not self._left and not self._ended:
            from pyodide.ffi import run_sync

            sys.stdout.flush()
            line = run_sync(ask())
            if isinstance(line, str):
                self._left = line + "\n"
            else:
                self._ended = True  # Ctrl+D
        end = len(self._left) if size is None or size < 0 else size
        line, self._left = self._left[:end], self._left[end:]
        return line

    def read(self, size=-1):
        if size is not None and size >= 0:
            return self.readline(size)
        return "".join(iter(self.readline, ""))


_live = ask is not None
sys.stdin = _Keyboard() if _live else io.StringIO(typed)


# works like a terminal: shows the prompt, then waits for the answer
def _input(prompt=""):
    print(prompt, end="", flush=True)
    line = sys.stdin.readline()
    if not line:
        print()
        raise EOFError("input() has nothing to read" + ("" if _live else ". Type your answers in the Input box, one per line, then Run again."))
    line = line.rstrip("\n")
    if not _live:
        print(line)  # the console already shows what was typed live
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
