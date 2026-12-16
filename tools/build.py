#!/usr/bin/env python3
"""Build the two Webflow Code Embeds the live site runs on.

    python3 tools/build.py

  dist/nav-css.embed.html   <style>  nav.css, comments stripped   → `nv-css` embed
  dist/nav-js.embed.html    <script> nav.js,  comments stripped   → `nv-script` embed

Both are pasted INTO Webflow, so hackuity.ai loads nothing from GitHub or
jsDelivr and has no outside host to trust (and no SRI hash to keep in step).
Each file keeps one comment, the version stamp, so a page source still says
which release it runs.

No minifier, no dependency: only comments and indentation go, the code is left
as written so it is still readable in the browser. The stripper steps over
strings and JS regex literals (nav.js has six, e.g. `/vh$/.test(raw)`), so a
`/*` or a quote inside either is never mistaken for a comment or a string.
"""
import pathlib, re, subprocess, sys

ROOT  = pathlib.Path(__file__).resolve().parent.parent
DIST  = ROOT / "dist"
LIMIT = 50_000          # Webflow's per-embed character limit


# A `/` starts a regex literal, not a division, when the code before it cannot
# end an expression: an operator or opening bracket, or one of these keywords.
REGEX_AFTER = set("(,=:[!&|?{};+-*%<>~^")
REGEX_KEYWORDS = ("return", "typeof", "case", "do", "else", "in", "of", "void",
                  "delete", "throw", "new", "instanceof", "yield", "await")


def regex_can_start(out: list) -> bool:
    tail = "".join(out[-16:]).rstrip()
    if not tail:
        return True
    if tail[-1] in REGEX_AFTER:
        return True
    word = re.search(r"([A-Za-z_$][\w$]*)$", tail)
    return bool(word) and word.group(1) in REGEX_KEYWORDS


def skip_regex(src: str, i: int, name: str) -> int:
    """i is on the opening `/`; return the index just past the flags."""
    j, in_class = i + 1, False
    while j < len(src):
        c = src[j]
        if c == "\\":
            j += 2; continue
        if c == "\n":
            sys.exit(f"{name}: unterminated regex literal at offset {i}")
        if c == "[":
            in_class = True
        elif c == "]":
            in_class = False
        elif c == "/" and not in_class:
            j += 1
            while j < len(src) and src[j].isalpha():
                j += 1
            return j
        j += 1
    sys.exit(f"{name}: unterminated regex literal at offset {i}")


def strip_comments(src: str, name: str) -> str:
    js = name.endswith(".js")
    out, i, n = [], 0, len(src)
    quote = None
    while i < n:
        c = src[i]
        if quote:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(src[i + 1]); i += 2; continue
            if c == quote:
                quote = None
            i += 1
        elif c in "'\"`":
            quote = c; out.append(c); i += 1
        elif src.startswith("/*", i):
            j = src.find("*/", i + 2)
            if j < 0:
                sys.exit(f"{name}: unclosed comment at offset {i}")
            # A comment that spans lines still separates statements (ASI), so
            # it leaves a newline behind; an inline one leaves a space.
            out.append("\n" if "\n" in src[i:j] else " ")
            i = j + 2
        elif js and src.startswith("//", i):
            j = src.find("\n", i)
            i = n if j < 0 else j
        elif js and c == "/" and regex_can_start(out):
            j = skip_regex(src, i, name)
            out.append(src[i:j]); i = j
        else:
            out.append(c); i += 1
    if quote:
        sys.exit(f"{name}: unclosed {quote} string")
    lines = (ln.strip() for ln in "".join(out).splitlines())
    return "\n".join(ln for ln in lines if ln) + "\n"


def version(src: str, name: str) -> str:
    m = re.search(r"HACKUITY NAVBAR\s+·\s+" + re.escape(name) + r"\s+·\s+(v[\d.]+)", src)
    if not m:
        sys.exit(f"{name}: no version in the header")
    return m.group(1)


def build(name: str, tag: str) -> pathlib.Path:
    src = (ROOT / name).read_text()
    ver  = version(src, name)
    body = strip_comments(src, name)
    if re.search(rf"</{tag}", body, re.I):
        sys.exit(f"{name}: contains </{tag}, which would end the embed early")
    html = f"<{tag}>\n/* Hackuity navbar {ver} · {name} */\n{body}</{tag}>\n"
    if len(html) > LIMIT:
        sys.exit(f"{name}: {len(html):,} chars, over Webflow's {LIMIT:,} embed limit")
    out = DIST / (name.replace(".", "-") + ".embed.html")       # nav-css / nav-js
    out.write_text(html)
    return out


DIST.mkdir(exist_ok=True)
built = [build("nav.css", "style"), build("nav.js", "script")]

# Parse the stripped script (without running it) as a last guard.
js   = (DIST / "nav-js.embed.html").read_text()
code = js.split("\n", 1)[1].rsplit("</script>", 1)[0]
try:
    check = subprocess.run(
        ["node", "-e", "new Function(require('fs').readFileSync(0, 'utf8'))"],
        input=code, text=True, capture_output=True)
except FileNotFoundError:
    check = None
if check and check.returncode:
    sys.exit("dist/nav-js.embed.html does not parse:\n" + check.stderr)

for p in built:
    print(f"{p.relative_to(ROOT)}  {len(p.read_text()):,} chars")
if not check:
    print("(node not found — the JS syntax check was skipped)")
