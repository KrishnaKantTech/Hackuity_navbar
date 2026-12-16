#!/usr/bin/env python3
"""Regenerate every file derived from nav.html.

    python3 tools/regen.py

  embed.html                        demo host page — nav.html spliced in
  webflow/htmltoflow.html           markup + the two inline embeds from dist/
  webflow/navbar.webflow.json       Designer paste payload (4 roots)
  webflow/navbar.webflow.singleroot.json   same, wrapped in one div
  webflow-paste-extension/payload/  both payloads, copied in

The extension payloads used to be copied by hand and went stale — the whole
point of doing it here is that they cannot drift from nav.html again.
"""
import copy, json, pathlib, re, subprocess, sys, uuid

ROOT = pathlib.Path(__file__).resolve().parent.parent

# dist/ first: htmltoflow.html carries the inline embeds, not CDN links.
subprocess.run([sys.executable, str(ROOT / "tools" / "build.py")], check=True,
               stdout=subprocess.DEVNULL)

nav = (ROOT / "nav.html").read_text()
tag = re.search(r"nav\.html\s+·\s+(v[\d.]+)", nav).group(1)

# ── embed.html ──────────────────────────────────────────────────────────────
embed = (ROOT / "embed.html").read_text()
head, _, rest = embed.partition("<body>\n")
_, main, tail = rest.partition('<main id="main"')
(ROOT / "embed.html").write_text(f"{head}<body>\n\n{nav.strip()}\n\n{main}{tail}")

# ── webflow/htmltoflow.html ─────────────────────────────────────────────────
# Same order as the live site: markup, then the script embed, then the CSS.
body = nav.split("-->", 1)[1].strip()          # drop the header comment block
h2f = (f'{body}\n\n'
       f'{(ROOT / "dist" / "nav-js.embed.html").read_text()}'
       f'{(ROOT / "dist" / "nav-css.embed.html").read_text()}')
(ROOT / "webflow" / "htmltoflow.html").write_text(h2f)
if len(h2f) > 50_000:
    print(f"note: webflow/htmltoflow.html is {len(h2f):,} chars — over one Code "
          f"Embed's 50,000 limit, so split it across embeds if you ever paste it")
# ── webflow paste payloads ──────────────────────────────────────────────────
full = ROOT / "webflow" / "navbar.webflow.json"
subprocess.run([sys.executable, str(ROOT / "tools" / "nav-to-webflow.py"), str(full)],
               check=True, stdout=subprocess.DEVNULL)

doc = json.loads(full.read_text())
pay = doc["payload"]
child = {c for n in pay["nodes"] for c in n.get("children", [])}
roots = [n["_id"] for n in pay["nodes"] if n["_id"] not in child]

# Webflow rejects a multi-root paste in some contexts; this is the fallback.
sr = copy.deepcopy(doc)
wrapper = {
    "_id": str(uuid.uuid4()), "type": "Block", "tag": "div",
    "classes": [], "children": roots,
    "data": {"devlink": {"runtimeProps": {}, "slot": ""}, "displayName": "",
             "attr": {"id": ""}, "xattr": [], "search": {"exclude": False},
             "visibility": {"conditions": []}},
}
sr["payload"]["nodes"].insert(0, wrapper)
(ROOT / "webflow" / "navbar.webflow.singleroot.json").write_text(json.dumps(sr))

ext = ROOT / "webflow-paste-extension" / "payload"
if ext.is_dir():
    (ext / "navbar.json").write_text(full.read_text())
    (ext / "navbar-singleroot.json").write_text(json.dumps(sr))

print(f"regenerated at {tag}: embed.html, webflow/htmltoflow.html, "
      f"{len(pay['nodes'])} nodes / {len(pay['styles'])} styles "
      f"({len(roots)} roots), extension payloads synced")
