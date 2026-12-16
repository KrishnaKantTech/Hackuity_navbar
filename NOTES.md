# Hackuity Navbar — VARIANT B (fixed-height bar)

> Sibling of the growing-container build. **The bar pill never changes height.** The mega-menu is
> a separate surface behind it that swaps content and resizes on its own.
>
> Measured: desktop pill stays `74` with AI-Platform open (panel `508`) and with Partners open
> (panel `300`). Panel top lands at `y=94` — Figma's exact value. Tablet pill stays `80`, body top
> `y=98` — again Figma exact. Mobile drawer bottom `794` — Figma exact.
>
> Because the tuck is the defining feature here, it uses Figma's **measured per-breakpoint** values
> (desktop 20 · tablet 22 · mobile 24) rather than the single 24px the other build unifies on.

---

# Build notes

Source: Figma `7Dm6a0NkHsli9Q8VTy4FAx` — sections Desktop `212:8186`, Tablet `212:8188`, Mobile `212:8190`.
Every number in `nav.css` was read from the file via the Figma MCP server. Nothing was measured off a screenshot.

```
nav.html      structure reference — ONE DOM for all breakpoints. The one-time
              conversion source for Webflow; not shipped to the CDN.
nav.css       source of the `nv-css` embed. Tokens → desktop base → max-width 1619/767/479
nav.js        source of the `nv-script` embed. No dependencies, no jQuery
dist/         the two inline embeds, built by tools/build.py (§ 30)
embed.html    demo host page — generated from nav.html, not hand-edited
preview.html  all three breakpoints side by side in iframes
```
(Until v1.10.1 nav.css / nav.js shipped from jsDelivr and `fonts/` held Aeonik. § 30.)

## 0. Architecture — fixed pill, panel behind

`.nv-bar` is its own rounded pill: glass fill, 24px radius, shadow, fixed height. `.nv-shell`
is just a stacking wrapper with no surface of its own. The panel is pulled up by `--panel-tuck` so
its square top edge hides behind the pill, and carries `border-radius: 0 0 24px 24px` plus the same
shadow — exactly how Figma constructs it.

Stacking matters: `.nv-body` deliberately has **no** `z-index`, so it never becomes a stacking
context. That lets the lifted desktop link row (z-index 3) paint above the pill (2) while the panel
(1) stays behind it.

The list is a single `<ul>` at every breakpoint:

| | where it lives | how |
|---|---|---|
| Desktop | the bar row | lifted with `top: -74px`; the height animation runs on `.nv-panels` so the body never clips it |
| Tablet | 193px rail on the **right** | `.nv-body` becomes `grid-template-columns: 1fr 193px`; the body is the clipped animator |
| Mobile | the drawer | drilling into a head hides the list (`.is-drilled`) and shows that panel |

Open `embed.html` directly in a browser — no build step, no server.

---

## 1. Verification — measured, not asserted

A Playwright harness rendered the build at 13 widths and compared every box against Figma. The
harness itself is not checked in — this is its output, kept as the record of what was measured:

```
label            w     left right  top  bottomGap  height  radius  logo        login  hamburger    row-h  type
desktop-1920   1920     64    64    40      854       74     24px  in-bar      yes    no             74   18px/26px
desktop-1700   1700     64    64    40      854       74     24px  in-bar      yes    no             74   18px/26px
desktop-1620   1620     64    64    40      854       74     24px  in-bar      yes    no             74   18px/26px
tablet-1619    1619     32    32    40      848       80     24px  in-bar      no     icon+label     74   18px/26px
tablet-1440    1440     32    32    40      848       80     24px  in-bar      no     icon+label     74   18px/26px
tablet-1024    1024     32    32    40      848       80     24px  in-bar      no     icon+label     74   18px/26px
tablet-991      991     32    32    40      848       80     24px  in-bar      no     icon+label     74   18px/26px
tablet-768      768     32    32    40      848       80     24px  in-bar      no     icon+label     74   18px/26px
mobile-767      767     16    16     —       24       80     24px  standalone  no     icon-only      76   20px/28px
mobile-480      480     16    16     —       24       80     24px  standalone  no     icon-only      76   20px/28px
mobile-479      479     16    16     —       24       80     24px  standalone  no     icon-only      76   20px/28px
mobile-402      402     16    16     —       24       80     24px  standalone  no     icon-only      76   20px/28px
mobile-375      375     16    16     —       24       80     24px  standalone  no     icon-only      76   20px/28px

PROBLEMS: none — all measurements within 1px of Figma
```

Also checked: **zero horizontal overflow at every width from 375 to 1920**, and no reflow jump at the 1620/1619, 768/767 or 480/479 boundaries.

Tablet open state, measured: drawer `960 × 542` at `x=32, y=96`; mega-menu column `767` wide; link rail `193` wide starting `24px` down; rows exactly `74px`. Figma says `767 + 193 = 960`. Match.

---

## 2. ⚠ The 1610 problem — the one thing you need to decide

The desktop bar cannot hold its own contents below **1610px**. This is a property of the design, not the build. Measured in-browser with the real Aeonik Bold:

| Piece | Width |
|---|---|
| padding-left | 24 |
| logo | 175.535 |
| gap | 40 |
| **7 nav links** (18px/700, 24px padding each side) | **929** |
| gap | 40 |
| Login + 8 + Book a Demo | 258 |
| padding-right | 16 |
| **bar total** | **1482** |
| **+ 128 side inset → viewport needed** | **1610** |

Per-link widths: AI-Platform 145 · Solutions 127 · Partners 120 · Why Hackuity 165 · Pricing 107 · Resources 137 · Company 129.

Webflow's tablet breakpoint is 991, so a literal reading would keep the desktop bar down to 992 — where it overflows by **330px**. At 1440 (the most common laptop) it overflows by **39px**.

**What I shipped:** the hamburger layout switches in at **≤1619px**. Pixel-exact everywhere, no overflow anywhere. The cost is that a 1440px laptop gets the tablet nav.

**Your three options:**

| Option | Change | Trade-off |
|---|---|---|
| **A — as shipped** | switch at 1619 | Nothing breaks. 1440 laptops see the hamburger. |
| **B — compact desktop** | change 1619 → 1439 in `nav.css` (both the media query and `--nv-bp-tablet`) | Full 7-link bar down to 1440. Costs **two** non-Figma values: link padding 24→12, bar gap 40→24. Below 1440 nothing saves it. |
| **C — ask the designer** | reduce link padding or font size in Figma, or drop a link | The only way to get the full bar onto 1280 screens honestly. Dropping *Pricing* into the CTA group would free 107px. |

Change the number in **two places in `nav.css`** — the `@media (max-width:1619px)` query and the
`--nv-bp-tablet` token beside it. `nav.js` reads that token at runtime, so there is no third place
to keep in sync any more.

---

## 3. Decisions taken

| Decision | Why | Impact |
|---|---|---|
| Desktop menu list is canonical (7 items) everywhere | Your call | Mobile drawer now shows AI-Platform / Solutions / Partners / Why Hackuity / Pricing / Resources / Company, not the 6-item Figma mobile list |
| Bottom bar from ≤767 down | Your call | Tablet top bar covers 768–1619; mobile bottom bar covers ≤767 |
| Desktop/tablet are one growing shell; mobile keeps a separate drawer | Figma draws desktop and tablet as a single rounded surface, but on mobile the bar is a distinct pill overlapping the drawer's bottom 24px | Matches each artboard rather than forcing one mechanism onto all three |
| Height animated in JS, not `grid-template-rows: 0fr/1fr` | The CSS-only trick animates open/close but cannot animate *between two content heights* | Switching heads morphs the navbar's height, which is the behaviour you asked for |
| Clipping target differs per breakpoint | On desktop the link row is lifted into the bar, so a clipped `.nv-body` would hide it — the animation runs on `.nv-panels` there and on `.nv-body` elsewhere | One `<ul>`, no duplicated DOM, nothing clipped that shouldn't be |
| Pricing is a plain link, no panel | Figma has no "Nav Open – Pricing" frame | If it should have one, say so |
| Tablet rail on the right | Figma `158:991` puts the 193px rail on the right with left-pointing chevrons | You asked for right-opening; the file says otherwise and the chevron direction confirms the file's intent. Flip `grid-template-columns` and `.nv-menu{grid-column}` to reverse it |
| Card icon tiles are flat `#f0ebff` | Figma's asset URLs are blocked from this sandbox | Every tile carries `data-icon="…"` so the real SVGs drop straight in |
| Mobile list-open button shows ✕ Close | Figma only draws the drilled state (back chevron) | If the list state should also show ☰, it's one line in `syncButton()` |
| Aeonik Bold ships as `.otf` | This sandbox has no brotli, so I couldn't make a woff2 | Works everywhere, ~161KB vs ~45KB. Convert at fontsquirrel/`fonttools` before launch |
| Logo wordmark is live text, not the SVG | Figma's asset URLs are blocked from my sandbox by robots.txt | **The one approximated element.** Export the Logo layer as SVG and drop it in — box geometry is already exact (175.535 × 34; mobile 222 × 43) |

---

## 4. Webflow porting map

Desktop is the master. Write these unprefixed, then override in the three `max-width` breakpoints.

| Webflow class | Desktop (base) | Tablet ≤991 | Mobile L ≤767 | Mobile P ≤479 |
|---|---|---|---|---|
| `nv-wrap` | fixed · top 40 · L/R 64 | L/R 32 | top auto · bottom 24 · L/R 16 | — |
| `nv-bar` | H 74 · pad 0/16/0/24 · gap 40 | H 80 · pad 16/16/16/24 · space-between | pad 16 · gap 16 | — |
| `nv-shell` | radius 24 · `rgba(255,255,255,.7)` · blur 20 · shadow `0 0 10px #e8e8e8` · overflow hidden | — | overflow **visible** (the drawer escapes the pill) | — |
| `nv-body` | white · height animated to the active panel | grid `1fr 193px` · clipped animator | absolute above the bar · own radius `24 24 0 0` + shadow | — |
| `nv-logo` (in bar) | 175.535 × 34 | — | **hide** | — |
| `nv-logo` (standalone) | **hide** | — | show · fixed · top 80 · centred · 222 × 43 | — |
| `nv-menu` | row, inside bar | column, drawer rail, 193 wide, 24 top pad | full width | — |
| `nv-link` | pad 24 · 18/26 · w700 · `#202020` | H 74 · space-between · chevron on | H 76 · 20/28 · tracking −.08 | — |
| `nv-btn--ghost` (Login) | H 48 · pad-x 24 · r16 · `#2a006bee` | **hide** | — | — |
| `nv-btn--primary` | H 48 · pad-x 24 · r16 · `#8a68e9` · w500 · white | — | — | — |
| `nv-menu-btn` | **hide** | show · H 48 · pad-x 24 · r16 · gap 12 · icon 20 + "Menu" | 48 × 48 · icon only · no label | — |
| `nv-body` @ ≤767` | n/a | below bar · top 56 · grid `1fr 193px` · radius `0 0 24 24` | above bar · bottom 56 · 1 col · radius `24 24 0 0` · pad-bottom 40 | — |
| `nv-panel` | abs · top 50 · radius `0 0 24 24` · white · shadow | in flow, left column | **hide** | — |

Webflow notes:
- No `:has()`, no container queries, no custom media — every state is a class toggled by JS (`is-open`, `is-active`, `is-scrolled`).
- One class per Webflow class. Combo classes map to `--ghost` / `--primary` / `--standalone` / `--inbar`.
- **Rename any `nv-` class you like** — `nav.js` never reads one. It finds everything through
  `data-nav-el` / `data-nav-panel`. Those attributes are the contract that must survive the port;
  see the header comment in `nav.html` for the full list.
- The `1619` breakpoint is **not** a Webflow breakpoint. Put that media query in a custom-code embed, or pick option B/C above.
- The height animation is JS-driven (`applyHeight()` in `nav.js`). Webflow Interactions can't measure a sibling's natural height, so keep the script — don't try to rebuild it as an IX2 timeline.
- `overflow: hidden` lives on `.nv-panels` (desktop) and `.nv-body` (tablet/mobile) — whichever one is
  animating its height. That is what clips the growing surface and gives it the bottom radius.
  Don't let Webflow move it, and don't add `overflow:hidden` to `.nv-shell`.

---

## 5. Interaction

- **Desktop** — 90ms hover intent opens; moving to another head morphs the height, it does not close and reopen; click toggles; click-outside and Esc close. The active head gets `rgba(55,0,255,.11)` (Colors/Violet Alpha/3) as a **square** block spanning the full 74px row, with accent-coloured text — straight from Figma `352:26027`.
- **Tablet** — ☰ Menu becomes **✕ Close**. The 193px rail sits on the **right** with `<` chevrons; the mega-menu fills the 767px on the left. First menu auto-selected so the left column is never blank. Verified: rail `x=799 w=193`, panels `x=32 w=767` — Figma's 767 + 193 = 960.
- **Mobile** — ☰ opens the link list. Tapping a head **replaces** the list with that menu's panel and the button becomes a **back chevron** in a lavender tile; back returns to the list. The drawer scrolls whenever its content is taller than the room between the logo and the bar — both for a long panel and for the 7-item link list on a short screen (see § 7).
- Body scroll lock with scroll-position restore; focus trap in the open drawer; `aria-expanded` / `aria-controls` throughout; visible `:focus-visible` ring; drawer closes on link click, Esc, scrim click and breakpoint change.
- `prefers-reduced-motion: reduce` kills all transitions and transforms.
- Works with JS off: every link stays in the DOM and reachable.

---

## 6. Pass 2 — what's left

1. **Extract 4 mega-menus**: Solutions `212:7135`, Why Hackuity `212:7768`, Resources `212:7907`, Company `212:8044`. AI-Platform `87:289` and Partners `212:7449` are complete and are the two proven patterns (promo + 2 columns, and 3-column grid).
2. **Export the icons** — ~30 SVGs. Every tile already has `data-icon`, so it's a mechanical swap.
3. **Export the logo SVG** — the only approximated element.
4. **Tablet promo strip** — the media/text split is a reasonable reading; the internals of Figma `158:1101` (767 × 312) are not yet extracted, so that one block is not measured-exact.
5. Decide the 1610 question in § 2.
6. Convert `Aeonik-Bold.otf` → woff2 (needs brotli; unavailable in this sandbox).


---

# 7. Pass 3 — the Webflow / CDN split

The build was re-cut for the three-layer port: **structure** converts once into native Webflow
elements, **CSS/JS** stay here and ride in from jsDelivr, **CMS-driven nav items are on hold** —
the seven links are static markup.

## 7.1 What changed

| | Before | After |
|---|---|---|
| Files | `navbar.html` · `navbar.css` · `navbar.js` | `nav.html` (reference) · **`nav.css`** · **`nav.js`** (shipped) |
| Classes | `navbar_*`, bare `is-*` states | every class `nv-*`, every state `nv-is-*` |
| Custom properties | `--space-4`, `--bar-h`, `--colors-accent-9` … on `:root` | all `--nv-*`, still on `:root` |
| Reset | global `*`, `html`, `body`, `ul`, `a`, `button`, `h1,h2`, `svg` | **gone** — Webflow injects its own |
| Page background | `body{background:radial-gradient(…)}` inside the mobile query | moved to the host page (`embed.html`) |
| JS element lookup | `getElementById` + `.navbar_*` class selectors | `data-nav-el` / `data-nav-panel` attributes only |
| Breakpoints | `TABLET_MAX` in JS **and** the media queries | `--nv-bp-tablet` / `--nv-bp-mobile` in `nav.css`, read by `nav.js` |
| Reduced motion | global `*{transition-duration:.001ms}` | scoped to the component |

### Why the reset had to go, without losing the layout

Deleting it outright would have handed the nav straight to Webflow's `ul{padding-left:40px}` and
its link colours. So each element reset became a **component-scoped rule** under
§ 2 "component baseline" in `nav.css` — `.nv-menu{margin:0;padding:0;list-style:none}`,
`.nv-link,.nv-menu-btn{…button normalisation…}`, `.nv-group-label{margin:0}`, and so on.
Nothing in the file selects a bare element any more, so it cannot reach outside the component.

### The JS contract

`nav.js` contains exactly one list of class names — the `CLS` map at the top, which is only ever
*written*, never used to find anything. Everything it reads is an attribute:

```
data-nav-el="root|shell|bar|body|panels|panel|menu|item|link|toggle|toggle-label|scrim|logo-standalone"
data-nav-panel="platform|solutions|partners|why|resources|company"
data-nav-state="menu|close|back"     written by JS, read by CSS for the icon swap
data-nav-icon="…"                    marks the ~30 icon tiles for the pass-2 SVG swap
```

Rename `nv-` classes in Webflow freely. Move a `data-nav-el` and you break the script.

## 7.2 The mobile scroll bug — root cause

Two symptoms, one cause plus one bad constant.

**1 · The drawer could never scroll.** The tablet block carries
`.nv-body.nv-is-scrollable{overflow:hidden}` on purpose — on tablet the 193px rail shares the grid
row with the mega-menu, so scrolling the body would drag the rail along with it; only `.nv-panels`
may move. But the mobile block lives *inside* `max-width:1619`, and it never restated that rule.
So mobile inherited "the body must not scroll" while `nav.js` had already correctly decided the
body **is** the scroller at that breakpoint (`scroller()` returns the body on mobile). JS added
`is-scrollable`, CSS answered `overflow:hidden`, and the drawer sat there clipped.

Measured before the fix, at 375 × 667 with "Platform overview" open:
`scrollHeight 1450` · `clientHeight 487` · `overflow-y: hidden`.

The fix is four lines in the mobile block, after the tablet rule so it wins on source order:

```css
.nv-body.nv-is-scrollable{
  overflow-x:hidden; overflow-y:auto;
  overscroll-behavior:contain; -webkit-overflow-scrolling:touch;
}
```

**2 · "Company" was unreachable at 375 × 667.** The seven links are `7 × 76 + 40 = 572px`.
`maxHeight()` used a hard-coded `innerHeight - 180`, which is `487` on a 667-tall screen — so the
7th row (456→532 inside the drawer) fell past the clip. With no scroll it was simply gone. The same
constant also put the drawer's top edge at `y=100`, **overlapping the standalone logo** (which ends
at `y=123`) by 23px.

`maxHeight()` now measures the live layout instead of guessing:

```
mobile          floor = bar.top + --nv-panel-tuck        (the drawer's tucked bottom edge)
                ceil  = logo.bottom + 16, when the logo is on screen; else 16
desktop/tablet  cap   = innerHeight - 40 - (bar.bottom - --nv-panel-tuck)
```

A token change in `nav.css` can no longer desync the script.

## 7.3 Verified after the fix

Measured in Chrome, transitions disabled so the settled geometry is read, not a frame mid-animation.

| Case | Result |
|---|---|
| 375 × 667 · link list | drawer `y 139 → 587` (h 448), `overflow-y:auto`, `scrollHeight 572` → scrolls 124px. **Company lands fully inside the drawer**, clear of the pill |
| 375 × 667 · logo clearance | drawer top 139 vs logo bottom 123 — **16px gap, no overlap** (was a 23px overlap) |
| 375 × 667 · Platform panel | `scrollHeight 1450` / `clientHeight 448` → scrolls 1002px; the last card ("Hackuity connectors") reaches the bottom |
| 402 × 874 · Figma artboard | drawer bottom **794** — Figma exact, unchanged. List fits at 572, no scrollbar |
| 768 × 900 · tablet | body `overflow-y:hidden`, `scrollTop` pinned at 0 · panels `overflow-y:auto` scrolled 266px · **rail moved 0px** · rail width 193 |
| 1440 × 900 | bar 80 · panel top **98** — Figma exact · hamburger shown, Login hidden · rail 193 · scrim opens |
| 1920 × 900 | bar 74 · panel top **94**, panel height **508** — both Figma exact · no hamburger · active item `rgba(55,0,255,.11)` · no horizontal overflow |
| 1920 × 560 (short desktop) | panel capped to 426, `overflow-y:auto`, scrolls 82px, bottom edge 520 ≤ 560 — the 40px gap holds |

No console errors at any width.

## 7.4 CDN

Tag, then point Webflow at the tag — never at `@main`, or a push edits the live site:

```
https://cdn.jsdelivr.net/gh/OWNER/REPO@v1.0.0/nav.css
https://cdn.jsdelivr.net/gh/OWNER/REPO@v1.0.0/nav.js
```

`nav.css` loads Aeonik with **relative** URLs, so `fonts/` must ship inside the same tag — on
jsDelivr they resolve next to the stylesheet. Delete that block if Webflow hosts the font instead.

Still open from § 6: the four pass-2 panels, the ~30 icon SVGs, the logo SVG, and converting
`Aeonik-Bold.otf` (~161KB) to woff2 — this machine has no `fonttools`/`brotli` bindings either.


---

# 8. Blank mega-menu column after crossing the breakpoint

**Reported:** "sometimes AI-Platform does not appear and shows a blank white div."
**Pre-existing** — reproduced on the original `navbar.js` as well, so this is not
fallout from the pass-3 refactor.

## 8.1 Cause

`applyHeight()` animates one element, and *which* element depends on the breakpoint:

```
desktop        sizer = .nv-panels     (the link row is lifted into the bar, so the
                                       body must not clip)
tablet/mobile  sizer = .nv-body       (the list lives inside the body)
```

It wrote the height **inline**. Nothing ever took it back off. So:

1. On desktop, open a mega-menu and close it again → `.nv-panels` is left with
   `style="height:0px"`.
2. Drag the window below 1620. The tablet rules want `.nv-panels{height:auto}`,
   but an inline declaration outranks any stylesheet rule, so it stays 0.
3. Open the drawer. `.nv-body` sizes itself correctly from the panel's content
   (704px at 1600x856), the rail renders, the head shows as active — and the
   mega-menu column inside it is clipped to zero. A tall, correct-looking drawer
   wrapped around nothing.

That is the whole "sometimes": it only bites after a desktop panel has been
opened *and closed*, and then only once you cross the breakpoint — which is
exactly what happens when the build is reviewed by dragging the window.

Crossing with a panel left **open** was the milder version of the same fault:
`.nv-panels` carried `height:508px` into tablet and the column was clipped short
rather than to nothing.

## 8.2 Fix

`applyHeight()` now hands back whatever the other element is holding before it
measures anything:

```js
if (panelsEl !== node) panelsEl.style.height = '';
if (body     !== node) body.style.height = '';
if (panelsEl !== sc)   panelsEl.classList.remove(CLS.scrollable);
if (body     !== sc)   body.classList.remove(CLS.scrollable);
```

Order matters — the reset has to happen before `naturalHeight()`, or the
measurement is taken through the stale height.

## 8.3 Verified

A randomised fuzz that exercises a breakpoint, tears the state down, crosses to a
different breakpoint and opens there. The detector asserts the scroll container
has a non-zero client height while the drawer is open.

| Build | Result |
|---|---|
| original `navbar.js` (positive control) | **3 failures in 14 runs** — every one `.navbar_panels` inline `height:0px`, clientHeight 0, on `desktop -> tablet` and `mobile -> tablet` |
| fixed `nav.js` | **0 failures in 16 runs** |

Deterministic check of the reported sequence — desktop, open a panel, close it,
resize to 1575, open the drawer:

```
before   .nv-panels  inline 0px    clientHeight 0      <- blank column
after    .nv-panels  inline (none) clientHeight 704    <- full mega-menu
```

Reverse direction (tablet -> desktop) also confirmed: panels 508, promo painted.

Section 7.3's whole table was re-run after the fix and is unchanged — 375 list
scrolls 124px with Company inside, 375 panel scrolls 1002px, 402 drawer bottom
794, 768 rail drift 0, 1440 panel top 98, 1920 panel top 94 / height 508.


---

# 9. The Webflow import — native clipboard JSON, not an HTML converter

## 9.1 Why the converter route failed

Flowboard (HTML -> Webflow, Chrome extension) was tried first.

- **Nav Mode "Native"** mapped the markup onto Webflow's own Navbar widget:
  `header.nv-wrap` became `w-nav`, `ul.nv-menu` became `w-nav-menu`, the seven
  `li` plus Login and the CTA collapsed into ten flat `w-nav-link`s. Every
  `data-nav-*` attribute was dropped. Total loss.
- **Nav Mode "Custom"** kept the tree correctly — `nv-wrap > nv-shell > nv-bar /
  nv-body > nv-menu > nv-item > nv-link` all survived, and so did the custom
  attributes. But it kept **only one class per element** and dropped every `id`.
  That loses all 15 combo classes: `nv-btn` off the buttons, `--standalone` /
  `--inbar` off the two logos, `--menu` / `--close` / `--back` off the three
  hamburger icons, `--thirds`, `--loose`, `--tight`, `--muted`, `--plain`.

Also relevant: the free plan caps a conversion at 8,000 characters, and the
markup is 16.4K.

## 9.2 What replaced it

Webflow's own copy/paste payload — `{"type":"@webflow/XscpData", ...}` — pasted
straight into the Designer. No extension, no size cap, exact fidelity.

`tools/nav-to-webflow.py` generates `webflow/navbar.webflow.json` from
`nav.html`. Regenerate after any markup change:

```
python3 tools/nav-to-webflow.py webflow/navbar.webflow.json
```

Schema, confirmed by copying sample elements out of the live Designer:

| Piece | Shape |
|---|---|
| base class | `{"comb":"", "children":[comboId, ...]}` |
| combo class | `{"comb":"&", "children":[]}` |
| id | `data.attr.id` |
| custom attribute | `data.xattr:[{"name":..,"value":..}]` |
| text | `data.text:true` + child node `{"text":true,"v":"..."}` |
| link | `type:"Link"`, `data.link:{"mode":"external","url":..}` |
| list / item | `type:"List"` tag `ul` · `type:"ListItem"` tag `li` |
| heading / para | `type:"Heading"` tag `h2` · `type:"Paragraph"` |
| tag override | `type:"Block"` with `tag:"header"` (or section) |
| inline SVG | `type:"HtmlEmbed"`, markup in `data.content` |

Generated: 194 nodes, 58 styles (43 base + 15 combo), 106 custom attributes,
9 ids, 18 SVG embeds, 4 roots. Validated by rebuilding HTML from the JSON and
diffing against `nav.html` — 135 class-carrying elements, class sets identical,
every `data-nav-*`, `aria-*` and `id` accounted for.

## 9.3 Two changes Webflow forced

**1. Webflow has no `<button>` element.** The six panel heads and the hamburger
become `<a href="#">`. `nav.js` used to gate its click wiring on
`tagName === 'BUTTON'`, which would have left the whole nav dead. It no longer
looks at tag names at all — `items` is already filtered to `[data-nav-panel]`,
so anything found there is a panel toggle whatever element it is. The toggle now
calls `preventDefault()` so the `#` never reaches the URL.

Consequence: the close-on-link-click rule had to learn the difference between a
head and a real link, or tapping "AI-Platform" on mobile would drill in *and*
close the drawer in the same gesture:

```js
if (a.closest(hook('item') + '[data-nav-panel]')) return;   // a head - never close
```

The compound selector matches only an `<li>` that owns a panel, so Pricing (an
item with no panel) and every in-panel card link still close the drawer.

**2. Webflow wraps every Embed in `<div class="w-embed">`.** The 18 icons are
Embeds after the port, so that wrapper sits between `.nv-ico` and its `<svg>`.
Left in flow the SVG measures `height:100%` of an auto-height div and collapses
to nothing. `nav.css` now drops it out of the layout:

```css
.nv-wrap .w-embed,.nv-logo--standalone .w-embed{display:contents}
```

Harmless outside Webflow — there is no `.w-embed` there.

Spans become divs across the board (Webflow's Span is inline-text only and
cannot nest). Every selector in `nav.css` is class-based, so this is invisible.
The one tag-qualified rule, `a.nv-card:hover`, still behaves: the disabled
Partners card is a div, and it should not have a hover state.

## 9.4 Verified

The JSON was rendered back to HTML in Webflow's exact output shape — `<a>`
instead of `<button>`, `.w-embed` around every icon, plus a stand-in for
Webflow's base CSS (`ul{padding-left:40px}`, `a{text-decoration:underline}`,
`h2{font-size:32px}`, the `.w-embed` clearfix) — and run through the full suite
beside the original markup:

| | original `<button>` | Webflow `<a>` + `.w-embed` |
|---|---|---|
| desktop bar / panel top / panel height | 74 / 94 / 508 | 74 / 94 / 508 |
| tablet body / rail width / rail drift | 704 / 193 / 0 | 704 / 193 / 0 |
| mobile drawer / scrolled / Company inside | 448 / 124 / yes | 448 / 124 / yes |
| mobile drill: drawer stays open, toggle | 448 / back | 448 / back |
| Pricing still closes the drawer | 0 | 0 |

**Identical on every measure.** Also checked: `location.hash` stays empty at all
three breakpoints (no `#` jump), the logo SVG measures 34px tall inside its
`.w-embed` (so `display:contents` does its job), and only one hamburger icon is
visible at a time (so the combo classes survive the round trip).

---

# 10. v1.0.1 — combo classes flattened into `data-nav-variant`

## 10.1 Cause

The port is going through the **htmltoflow** app (Webflow marketplace) rather
than the JSON paste route of § 9. It handles an element with two classes badly:
it keeps the **first** as the Webflow class and drops the rest into a custom
attribute literally named `class` —

```
<a class="nv-logo nv-logo--inbar">   →   Webflow class: nv-logo
                                          Attributes:   class = nv-logo--inbar
```

Every modifier rule in `nav.css` is a standalone selector (`.nv-logo--inbar{}`),
so the modifier silently stops applying on all 14 elements that carried a
second class. Nothing errors — the navbar just renders slightly wrong
everywhere, which is the worst failure mode to debug in the Designer.

## 10.2 Fix

**One class per element.** The second class became `data-nav-variant`, a
space-separated list matched with `~=`:

| was | now |
|---|---|
| `class="nv-logo nv-logo--inbar"` | `class="nv-logo" data-nav-variant="inbar"` |
| `class="nv-btn nv-btn--ghost nv-login"` | `class="nv-btn" data-nav-variant="ghost login"` |
| `class="nv-card nv-is-disabled"` | `class="nv-card" data-nav-variant="disabled"` |

15 CSS selectors were rewritten to match. There is now nothing for an importer
to lose: the class lands in Webflow's Style panel, the variant in the
Attributes panel, and neither can overwrite the other.

## 10.3 The specificity trap

The obvious rewrite is wrong:

```css
.nv-logo--standalone            /* (0,1,0) */
.nv-logo[data-nav-variant~="standalone"]   /* (0,2,0)  ← outranks base rules it used to lose to */
```

The first diff run caught it: the standalone logo went from `color:#5c5768`
(inherited from the host page) to `#202020`, because the shared
`.nv-wrap,.nv-logo--standalone,.nv-skip-link{}` reset at the top of the file
suddenly beat the later `.nv-logo{}` rule.

`:where()` contributes **zero** specificity, so this restores the old cascade
exactly:

```css
.nv-logo:where([data-nav-variant~="standalone"])   /* (0,1,0) — identical */
```

All 15 use that form except `disabled`, which replaced `.nv-card.nv-is-disabled`
— already (0,2,0), so it stays a bare attribute selector.

## 10.4 Verified

`_diff.html` (temporary) loaded the pre-change build and the new one in
same-origin iframes at the same width, then compared **34 computed properties
on every element** in the navbar subtree (~200 elements):

| width | closed | Platform open | Partners open (`thirds`) |
|---|---|---|---|
| 1920 | 0 diffs | 0 diffs | 0 diffs |
| 1620 | 0 diffs | — | — |
| 1024 | 0 diffs | — | 0 diffs |
| 768 | 0 diffs | — | — |
| 402 | 0 diffs | 0 diffs | 0 diffs |

Zero differences, closed and open, at every breakpoint. Also re-checked by hand:
ghost vs primary button, the greyed-out "Partner Program" card and its muted
icon tile, and one hamburger icon visible at a time.

## 10.5 Generated files

`embed.html` and `webflow/htmltoflow.html` are both copies of `nav.html`. After
any markup edit:

```
python3 tools/regen.py
```

`webflow/navbar.webflow.json` (§ 9 route) was regenerated too — combo count is
now **0**, which is the whole point. `webflow/navbar.webflow.singleroot.json`
is a hand-made variant and is **stale** as of v1.0.1.

`webflow/verify-port.js` is the console check to paste into the Webflow preview:
it counts every `data-nav-el`, every `data-nav-variant`, and flags any element
that still carries two classes.

## 10.6 htmltoflow — measured, rejected

The flattening in § 10.2 was done to survive the **htmltoflow** app. It wasn't
enough, and the app is not usable for this component at all. Measured against
the published output of a real import (`siegcourse.webflow.io/testing`):

| | `nav.html` | published |
|---|---|---|
| `<button>` | 7 | **0** |
| `<svg>` | 18 | **3** |
| `id` | 9 | **1** |
| `data-nav-el` | 31 | **0** |
| `data-nav-panel` | 12 | **0** |
| `data-nav-variant` | 14 | **0** |
| `data-nav-icon` | 7 | **0** |
| `aria-expanded` / `aria-controls` | 7 / 7 | **0** / **0** |

Webflow has no native button element, so all seven `<button>`s were discarded
outright — six menu items became literally `<li class="nv-item"></li>`, and the
hamburger vanished. Every panel lost `class="nv-panel"` while keeping `hidden`,
so nothing could ever open. With no `data-nav-*` left, `nav.js` finds nothing
and no variant rule matches — which is why both logos rendered at once.

The symptoms reported (dead hover, empty mega menus, two logos) were all one
cause. Nothing about the markup can fix it: the attributes and the buttons are
gone before Webflow ever sees them.

**Use the paste payload** (§ 9). It converts `<button>` → `<a>` and wraps icons
in `.w-embed` deliberately, carries all 120 custom attributes, and was verified
identical in § 9.4. The Designer will not take it from the OS clipboard —
"The clipboard is empty" is Webflow's own message, and the reason
`webflow-paste-extension/` exists.

## 10.7 One command, no stale copies

`webflow-paste-extension/payload/navbar.json` was a hand-made copy and was
still the pre-flattening build — combos and all — when the extension route came
back into play. `tools/regen.py` now owns every derived file:

```
nav.html ─┬─→ embed.html
          ├─→ webflow/htmltoflow.html
          ├─→ webflow/navbar.webflow.json          (194 nodes, 4 roots)
          ├─→ webflow/navbar.webflow.singleroot.json (195 nodes, 1 root)
          └─→ webflow-paste-extension/payload/{navbar,navbar-singleroot}.json
```

All four payloads now report 43 styles, **0 combos**, 31 `data-nav-el` and
14 `data-nav-variant`.

---

# 11. How the navbar actually got into Webflow

Done 2026-08-25, live on `siegcourse.webflow.io/testing`. Both converter routes
are dead; the thing that works is a single Code Embed.

## 11.1 The paste API is gone

§ 9 assumed the `@webflow/XscpData` clipboard payload would paste into the
Designer. Driving the Designer directly and instrumenting it proved otherwise:

- Patching `DataTransfer.prototype.getData` and pressing a real ⌘V, Webflow
  **does** ask for `text/plain` and **does** receive the payload — then silently
  discards it. No console error, nothing on canvas.
- The same happens with `webflow/control-sample.json`, three nodes copied out of
  Webflow itself. So the payload was never the problem.
- Webflow's own ⌘C writes **nothing** to the OS pasteboard (`pbpaste` → 0 bytes).
  Element copy/paste goes through an in-memory `ClipboardStore`, which after a
  copy holds `{clippedElement, ix2State, designerState, pageState, …}` — and
  `designerState` alone is **3.8 MB** of live state. It is not a construction
  target, and nothing is written to localStorage, sessionStorage, or IndexedDB,
  so it does not even survive a reload.

`webflow-paste-extension/` cannot work, and neither can any variation on it.
The XscpData payloads are kept only as a structural record.

## 11.2 `wf.addToCanvas` — a good probe, not a route

The Designer exposes `window.wf.addToCanvas(wfdl)` and
`window.wf.exportTrainingData()`. WFDL is Webflow's own printed element
language, and a round trip works:

```
<Basic::Block "uuid"> { text: false, tag: >div, styleBlockIds: [ ],
  xattr: [ { name: "class", value: "nv-logo", }, ], … } </Basic::Block>
```

`wf.validateWFDL()` gives a fast validate loop, and a generated tree for all
194 nodes validated clean. But `addToCanvas` assigns
`window._webflow.state.DesignerStore` directly instead of dispatching, so
nothing is persisted — **everything vanishes on reload.** Display only.

One genuinely useful finding survives from it: **an `xattr` named `class`
renders as a real `class` attribute**, with no Webflow style block behind it.
So the Style panel never has to know about `nv-*` at all.

## 11.3 What shipped: one Code Embed

Add panel → double-click **Code Embed** → paste `webflow/htmltoflow.html`
(17,863 chars, well under Webflow's 50,000 limit) into the code editor → Save &
Close. The OS clipboard works fine here — it was only Webflow's *element* paste
that ignored it.

The embed carries the CDN `<link>`, the markup, and the CDN `<script>`, so the
page needs nothing else.

## 11.4 Verified on the published page

`nav.html` vs the published HTML:

| | source | published |
|---|---|---|
| `data-nav-el` | 31 | **31** |
| `data-nav-panel` | 12 | **12** |
| `data-nav-variant` | 14 | **14** |
| `data-nav-icon` | 7 | **7** |
| `aria-expanded` / `aria-controls` | 7 / 7 | **7 / 7** |
| `<button>` | 7 | **7** |
| `<svg>` | 18 | **18** |
| combo classes | 0 | **0** |

Byte-faithful. Compare with § 10.6, where the same markup through htmltoflow
lost all 7 buttons, all 64 `data-nav-*`, and 15 of 18 SVGs.

`webflow/verify-port.js` on the live page:

```
css loaded: true | js booted: true | structure: OK
```

Behaviour checked live: mega menu opens on hover with full content, the
Partners `thirds` panel lays out as a real 3-column grid, the disabled card and
its muted icon tile render greyed, Escape closes and clears the scrim, and
exactly **one** logo is visible — the three symptoms from the htmltoflow import
are all gone.

## 11.5 What this costs

The navbar is one embed, not native Webflow elements: it cannot be restyled in
the Designer, and the Style panel stays empty. Given that the architecture
already puts CSS and JS in this repo, that is close to free — the structure now
comes from `nav.html` too, so all three layers have a single source. Editing
means: edit `nav.html`, `python3 tools/regen.py`, tag, then repaste the embed.

If native elements are ever genuinely required, neither converter nor clipboard
will get you there. Nor, it turns out, does it have to be done by hand — the
**Webflow MCP** builds them directly. See § 12.


---

# 12. v1.1.0 — native Webflow elements, built through the MCP

Done 2026-08-25, live on `siegcourse.webflow.io/navbar-native`. The Testing page
and its Code Embed are untouched and remain the fallback.

§ 11.5 said native elements would have to be built by hand. That is wrong: the
Webflow MCP's `data_whtml_builder` takes HTML directly and produces real
Designer elements. It is the third route tried and the first that gives Webflow
ownership of the structure.

## 12.1 The one thing that decides the whole route

`data_whtml_builder` **drops every class it does not already recognise.** A
first probe carrying `class="nv-btn nv-btn--ghost nv-login"` came back with the
tree, the tags and every `data-*` attribute intact — and `styleNames` empty.

Create the styles first and the same call returns:

```
styleNames: ["nv-btn", "nv-btn--ghost", "nv-login"]
```

Full combo chain, in order. So the sequence is **styles, then markup** — never
the other way round. `data_style_tool > create_style` accepts an empty
`properties: []`, which is exactly what is wanted here: the Style panel gets a
real class, and every declaration still comes from `nav.css` on the CDN.

58 styles: 43 base + 15 combos. The three-deep chain works —
`nv-login` with `parent_style_names: ["nv-btn", "nv-btn--ghost"]` yields
selector `.nv-btn.nv-btn--ghost.nv-login`.

Combo classes are therefore **back** in `nav.html` as of v1.1.0. The
`data-nav-variant` flattening of § 10 existed only to survive htmltoflow, and
htmltoflow is not in the pipeline any more.

## 12.2 What the builder preserves, and the two things it does not

Preserved with no special handling: `data-nav-el` / `data-nav-panel` /
`data-nav-icon`, every `aria-*`, `id`, and the tag map —
`header`/`section`/`ul`/`li`/`h2`/`p` all land as the right Webflow type, and
`<span>` stays a real Span rather than collapsing to a div as it did in § 9.3.

Two things needed work:

**1. SVGs become live DOM nodes, not embeds.** The builder turns `<svg>` into
`type:"DOM" tag:"svg"` with `path` children. That renders, but it puts 18 icons
beyond hand-editing in the Designer. Instead each `<svg>` was stripped out and
its parent tagged `data-svg-slot="N"`; after insertion the 18 slots were located
by that attribute, given an `HtmlEmbed` child, and the markup written to the
embed's `code` setting. The markers were then removed.

Take the SVG source **verbatim from `nav.html`**, not from a parsed tree —
Python's `HTMLParser` lowercases `viewBox` to `viewbox`. Browsers repair that
via the HTML5 SVG attribute-case table, so it renders either way, but there is
no reason to ship it broken.

**2. `hidden` does not survive publish.** The Designer stores it (`hidden: ""`)
and then emits nothing. Harmless — `nav.js` hides every panel at boot and
`.nv-panels{height:0;overflow:hidden}` clips them before that, so there is no
flash — but the published markup no longer matched the source. Setting
`hidden="hidden"` (a valid boolean-attribute form) publishes correctly.

## 12.3 Buttons

All 7 `<button>` became `<a href="#">`, as § 9.3 planned and § 9.4 measured.
`nav.js` already calls `preventDefault()` on the toggle and on every panel head,
and its close-on-link-click rule already excludes heads. `location.hash` stays
empty at all three breakpoints.

## 12.4 Verified — published HTML vs `nav.html`

Counted against the comment-stripped source, so the header comment's own
mentions of `data-nav-el` etc. do not inflate the totals:

| | source | published |
|---|---|---|
| `data-nav-el` | 31 | **31** |
| `data-nav-panel` | 12 | **12** |
| `data-nav-icon` | 7 | **7** |
| `aria-expanded` / `aria-controls` | 7 / 7 | **7 / 7** |
| `aria-hidden` / `aria-label` / `aria-disabled` | 29 / 3 / 1 | **29 / 3 / 1** |
| `id="nv-*"` | 9 | **9** |
| `hidden` | 7 | **7** |
| `<svg>` / `<path>` / `<line>` | 18 / 20 / 3 | **18 / 20 / 3** |
| `<ul>` / `<li>` / `<h2>` / `<section>` / `<header>` | 1/7/3/4/1 | **1/7/3/4/1** |
| `<button>` | 7 | **0** — all `<a href="#">`, by design |
| `nv-` class usages | 150 | **150** |
| combo-class elements | 14 | **14** |

**Zero diffs.** All 14 combo chains present, each modifier alongside its base.
18 `.w-embed` wrappers, `display:contents` doing its job.

`webflow/verify-port.js` on the published page:

```
css loaded: true | js booted: true | structure: OK
```

## 12.5 Verified — behaviour

Desktop measured directly; tablet and mobile in same-origin iframes, because
`mode()` reads `window.innerWidth` and the media queries apply per frame.

| | § 9.4 | this build |
|---|---|---|
| desktop bar / panel top / panel height | 74 / 94 / 508 | **74 / 94 / 508** |
| tablet rail width / rail drift | 193 / 0 | **193 / 0** |
| tablet bar height / panel height | — | 80 / 542 — identical to `/testing` |
| mobile drill: drawer stays open, toggle | open / back | **open / back** |
| `location.hash` | empty | **empty** |

Also checked live: logo SVG measures 34px inside its `.w-embed`; exactly one
logo visible at every width; exactly one hamburger icon at a time
(menu → close → back through the mobile drill); Partners `thirds` panel lays out
as three real columns; the disabled card and its muted tile render greyed
(`rgba(0,0,0,.27)` on a `rgba(0,0,0,.06)` tile against `#f0ebff` normal);
Escape closes and clears the scrim.

The empty purple card-icon tiles are **expected** — `data-nav-icon` still marks
them for the pass-2 SVG swap.

## 12.6 Order of operations

```
create_page (duplicateOf: Testing)      → new page, carries the old embed
remove_element                          → delete that embed
create_style × 58                       → 43 base + 15 combo, all empty
whtml_builder × 4                       → the 4 roots, SVGs stripped to slots
element_builder × 18                    → an HtmlEmbed per slot
set_settings × 18                       → the SVG markup, verbatim
remove_attribute × 18                   → drop the data-svg-slot markers
set_attributes × 7                      → hidden="hidden" on 6 panels + scrim
element_builder + move_element          → one wrapper div, everything inside (§ 12.8)
element_builder × 2 + set_settings × 2  → the CDN <link> and <script>, inside it
publish_site                            → publishToWebflowSubdomain, customDomains: []
```

Publishing with an empty `customDomains` array leaves the production domains
alone — `academy.siegpath.com` and `course.siegpath.com` both still report
`lastPublished: 2025-11-06`.

## 12.7 What this buys

Webflow now owns the structure. The Style panel lists all 58 classes, every
element is selectable in the Navigator, and the markup is edited in the Designer
from here on — `nav.html` was the one-time source and is not regenerated into
Webflow again. CSS and JS stay in this repo and ride the CDN, unchanged.


## 12.8 One wrapper, so the navbar travels

The four roots started as four siblings on `<body>`, with the CDN `<link>` and
`<script>` in the page's custom code. That works, but copying the navbar to
another page means copying four elements **and** remembering the custom code.

They are now one unit:

```
Body
└── div  "Hackuity Navbar"          ← copy this, get everything
    ├── HtmlEmbed   <link  … nav.css>
    ├── a.nv-skip-link
    ├── a.nv-logo.nv-logo--standalone
    ├── header.nv-wrap
    ├── div.nv-scrim
    └── HtmlEmbed   <script defer … nav.js>
```

Page-level custom code is now **empty** — the loaders moved into the wrapper.
Exactly one of the two may exist. Two copies of `nav.js` is not a harmless
duplicate: see § 12.9.

The wrapper carries **no class and no styles**, and that is load-bearing:

- `.nv-wrap` and `.nv-scrim` are `position:fixed`; `.nv-skip-link` and (on
  mobile) `.nv-logo--standalone` are `position:absolute` against the initial
  containing block. A wrapper with `transform`, `filter`, `will-change`,
  `contain` or `position:relative` would become their containing block and
  break all four. A plain static div does not.
- It also creates no stacking context, so the `z-index:100 / 99 / 98` ordering
  between bar, scrim and standalone logo survives untouched.

Verified after the move: `cssLoaded: true`, `jsBooted: true`, `structure: OK`,
one non-script child on `<body>`, wrapper `position: static` with 6 children,
and the published page still reports 31 `data-nav-el`, 12 `data-nav-panel`,
7 `data-nav-icon`, 18 `<svg>` and 150 `nv-` class usages.

A `<link rel="stylesheet">` inside `<body>` is valid — the spec marks it
body-ok — and it still lands after Webflow's own stylesheet, which is the one
ordering rule that matters (README, "What the port must preserve").

## 12.9 The duplicate-loader trap

Symptom: mega-menu heights snap instead of animating, on hover and on switching
between panels of different heights.

Cause: the page was loading **nav.js twice** — once from page custom code and
once from a pair of loader embeds. Two instances both bind to the same DOM and
fight over the same inline `height`:

- each instance's `applyHeight()` overwrites the value the other just set;
- each instance's `naturalHeight()` sets `transition:none` on the sizer to take
  a measurement, which cancels the other's in-flight transition.

Nothing errors. The structure is perfect, `verify-port.js` still says
`structure: OK`, and the only visible symptom is that the height animation is
gone.

`nav.js` has no re-entry guard, so this is worth checking first whenever the
animation misbehaves:

```js
document.querySelectorAll('script[src*="nav.js"]').length   // must be 1
document.querySelectorAll('link[href*="nav.css"]').length   // must be 1
```


---

# 13 · The link list is divs now, not `ul`/`li` (v1.2.0)

Done 2026-08-26 on the `testing-mcp` page (slug still `/navbar-native`).
`.nv-menu` is a Webflow **Div Block** with `role="list"`; each `.nv-item` is a
Div Block with `role="listitem"`. Zero `List` elements remain on the page.

## 13.1 Why — the Slot rule, not taste

The plan is a Slot inside `.nv-menu` and an `nv-item` **component** dropped into
it, so items can be added without touching the tree. A Webflow `List` cannot
host either:

- a Slot is created with `data_element_builder type:"ComponentSlot"` and only
  goes **inside a component definition**; and only component *instances* may
  live in a slot — never a plain element;
- `set_tag` on a `List` accepts **`ul|ol` only**. There is no List → Div
  conversion, which is why the 7 items had to be rebuilt rather than retagged.

Per-item `data-nav-panel` is not a blocker for the component step later:
`set_settings` takes an `attributes` entry with `value_binding`, so a `string`
prop can drive the attribute value per instance. Same for `aria-controls`.
The label is a `textContent` prop.

## 13.2 Nothing in the repo cared about the tags

- `nav.js` resolves everything through `[data-nav-el]`. The `li` in
  `items.forEach(function (li) …)` is a variable name, not a selector.
- `nav.css` is class-only. `.nv-menu{margin:0;padding:0;list-style:none}`
  existed to beat Webflow's `ul{padding-left:40px}` — a div never inherits that,
  so the div is the safer element. The rule stays; `list-style` is inert on it.
- `verify-port.js` counts by attribute (`menu:1, item:7`), so it is unaffected.

`role="list"`/`"listitem"` are not decoration: `.nv-menu` is `display:flex`,
which already strips list semantics in Safari/VoiceOver. The roles put them back,
so the div build is *more* consistent for screen readers than the `ul` was.

## 13.3 Order of operations

```
whtml_builder × 1        → the div menu, inserted `before` the old <ul>,
                           12 SVGs stripped to data-svg-slot markers
element_builder × 12     → an HtmlEmbed per slot
set_settings × 12        → the SVG markup (chevron ×6, caret ×6)
remove_attribute × 12    → drop the markers
remove_element × 1       → the old <ul>
publish_site             → publishToWebflowSubdomain, customDomains: []
```

Two details worth keeping:

**Take the embed markup from an existing embed, not from `nav.html`.** The live
embeds hold the SVG on one line; `nav.html` wraps its attributes across two.
Reading the old chevron embed's `code` setting first made the new twelve
byte-identical to the old.

**The builder keeps source whitespace as `String` nodes.** Newlines between the
spans inside each `.nv-link` became `textContent:" "` siblings — the § 12 build
has none. Harmless and deliberately left alone: a whitespace-only text run in a
flex container generates no flex item, so `gap` is untouched. Measured on the
published page: `.nv-menu` has exactly 7 flex children and `.nv-link` keeps its
`gap: 8px`.

## 13.4 Verified on the published page

`siegcourse.webflow.io/navbar-native`, published to the Webflow subdomain only —
`academy.siegpath.com` and `course.siegpath.com` untouched.

| | source | published |
|---|---|---|
| `data-nav-el` | 31 | **30** — the missing one is § 13.5 |
| `data-nav-panel` / `data-nav-icon` | 12 / 7 | **12 / 7** |
| `aria-expanded` / `aria-controls` | 7 / 7 | **7 / 7** |
| `aria-hidden` / `aria-label` / `id="nv-*"` | 29 / 3 / 9 | **29 / 3 / 9** |
| `<svg>` / `<path>` / `<line>` | 18 / 20 / 3 | **18 / 20 / 3** |
| `<ul>` / `<li>` | 0 / 0 | **0 / 0** |
| `role="list"` / `role="listitem"` | 1 / 7 | **1 / 7** |
| `<button>` | 7 | **0** — all `<a>`, § 12.3 |

In the browser: `cssLoaded: true`, `jsBooted: true`, one `nav.css` link and one
`nav.js` script (§ 12.9 clean). `.nv-menu` is `DIV[role=list]`, all 7 items are
`DIV[role=listitem]`, all 7 links are `A`, 12 SVGs inside the menu. Forcing one
icon visible at desktop measures 20×20 with the right `d` — carets
`m9 18 6-6-6-6`, chevrons `m15 18-6-6 6-6`.

Hover on desktop still drives the panel morph: hovering AI-Platform sets
`nv-is-active` on that item, unhides its panel and flips `aria-expanded`;
switching to Company moves both and animates the body height (0 → 508px);
`mouseleave` clears it.

## 13.5 Pre-existing gaps, NOT from this change

Three elements § 12.8 recorded are no longer on the page, all outside the menu
subtree that was rebuilt. They were removed in the Designer at some point after
§ 12 was written:

- `a.nv-skip-link` — gone
- `div.nv-scrim` (`data-nav-el="scrim"`) — gone. This is the only thing
  `verify-port.js` now reports (`scrim → 0, expected 1`). `nav.js` guards it
  (`if (scrim) …`), so nothing errors, but the drawer has no dim layer and
  click-outside-to-close is dead on tablet/mobile.
- the in-bar logo's `span.nv-logo-word` — gone, so the bar shows the mark
  without the word. The standalone (mobile) logo still has its word.

The wrapper div is down to 4 children from the 6 in § 12.8.

## 13.6 The repo mirrors it

`nav.html` is v1.2.0 and its derived files were regenerated by
`tools/regen.py`. `nav.css` and `nav.js` are unchanged, so the loaders on the
page still point at the **v1.1.1** CDN tag and that is correct — v1.2.0 has to be
tagged and pushed before anything references it.


---

# 14 · The bar is full-bleed — `--nv-bar-inset` is 0 (v1.2.1)

Done 2026-08-27. `.nv-wrap` now sits `left: 0 / right: 0` at every width.

## 14.1 What changed in nav.css

`--nv-bar-inset` was 64px desktop, overridden to 32px at `max-width:1619px`
and 16px at `max-width:767px`. The root value is now `0px` and both overrides
are deleted, so the token has one source of truth and no breakpoint can
reintroduce a side gap. `--nv-bar-top` (40px) and `--nv-panel-tuck` are
untouched — only the horizontal inset went away.

## 14.2 The tag was cut, unlike § 13.6

Unlike v1.2.0, this one had to ship: nav.css itself changed, and the CDN
pins an immutable tag. So `v1.2.1` is tagged and pushed, and every loader
(`README.md`, `nav.html`, `embed.html`, `webflow/htmltoflow.html`) points at
it. The derived files came from `tools/regen.py`, which reads the tag out of
the `nav.html` header comment — bump that line first or the regen re-emits
the old CDN URLs.


---

# 15 · The bar lives in Webflow's `.container-1280` (v1.3.0 → v1.3.1)

Done 2026-08-30. Full-bleed is gone again — but this time the bar is not inset
by an arbitrary token, it is *inside the same container the page content uses*.

## 15.1 What the reference page actually does

Measured on `https://hackuityai.webflow.io/book-a-demo` at a 1710px viewport:

```
.container-1280   width:100%; max-width:84rem (1344); padding-inline:2rem (32)
                  → 1280px content box, x=215 … 1495
.book-a-demo-wrap x=215  w=1280      ← every section on the page sits here
@media (max-width:767px) .container-1280 { padding-inline:1rem }
```

The page's own media queries are Webflow's stock tiers and nothing else:
`min-width 1920 / 1440 / 1280` and `max-width 991 / 767 / 479`. There is **no**
1619 anywhere on the page — that number was ours alone.

Note the page also has `.container-1792` (max-width 116rem, same 32px gutter),
and the *current* Webflow build wraps `.nv-wrap` in one. That wrapper is why the
bar reads as full-bleed. See § 15.5.

## 15.2 What changed in nav.css

`--nv-bar-inset` is deleted. Two tokens replace it:

```css
--nv-container-max: 1280px;   /* the content box — this IS the pill's width */
--nv-container-pad: 32px;     /* the gutter outside it; 16px at <=767 */
```

The gutter goes on `.nv-wrap` (still `fixed; left:0; right:0`) and the cap goes
on `.nv-shell`, not the other way round. That ordering is load-bearing:
`.nv-menu` (desktop) and `.nv-body` (mobile drawer) are absolutely positioned
against `.nv-shell`, and an abspos child resolves against the **padding box**.
Put the padding on `.nv-shell` and the drawer would spill 2 × 32px wider than
the pill it is tucked behind.

## 15.3 Making 7 links fit 1280 — this is NOTES § 2 option B

The desktop row needed 1466px inside the old full-bleed bar. The budget is now
a hard 1280. Two things give it back: the link type drops 18px → **16px** (593px
of text becomes 527px), and the horizontal link padding drops 24 → **16px**:

```
24 bar padding-left
175.535 logo
24 gap            (was 40 — --nv-space-7 → --nv-space-5)
751 links         (527 text at 16px + 14 × 16px --nv-link-pad; was 929)
32 slack
91 Login
8 actions gap
158 Book a Demo
16 bar padding-right
= 1280, with 32px of breathing room between the last link and Login
```

`--nv-menu-left` drops 239.535 → **223.535** (24 + 175.535 + 24) to match the
smaller bar gap. `--nv-link-pad` is horizontal only, and `line-height` stays
**26px** even though the font shrank — the link's vertical padding is still
`--nv-space-5`, and 24 + 26 + 24 is the 74px row height the active item's
square highlight is drawn off. Measured: the row is still exactly 74px.

The tablet block sets `--nv-link-pad: var(--nv-space-5)` to put 24px back; the
193px rail has the room and nothing there is width-constrained.

## 15.4 Why the collapse moved 1619 → 1279 (v1.3.1)

v1.3.0 collapsed at 1439, which cost the whole 1280–1439 band — every 1366 and
1440-class laptop got the hamburger. It does not have to.

The container caps at 1280 content from **1344px of viewport** up; below that it
is `vw − 64`, bottoming out at **1216** at exactly 1280px of viewport. So the
question is only whether the row fits 1216, and at 12px link padding it does:

```
24 padL + 175.535 logo + 24 gap + 695 links (527 text + 14 × 12) + 91 Login
+ 8 + 158 Demo + 16 padR = 1191.5   →  24px to spare inside 1216
```

Hence a **new § 5b block** in `nav.css`: `@media (max-width:1439px)` sets
`--nv-link-pad: 12px` and nothing else. It is one token, placed *before* the
collapse block so the collapse block's `24px` still wins on the rail.

`--nv-bp-tablet` is therefore `1279`, the media query is `max-width:1279px`, and
the three states line up with Webflow's stock tiers exactly:

| viewport | Webflow tier | nav |
|---|---|---|
| ≥1440 | 1440 / 1920 | row, 16px link padding |
| 1280–1439 | 1280 | row, 12px link padding |
| 992–1279 | Desktop base | hamburger + 193px rail |
| 768–991 | Tablet | hamburger + 193px rail |
| ≤767 / ≤479 | Mobile | bottom bar + drawer |

Below 1280 nothing saves it — the container keeps shrinking while the row's
floor stays ~1191, so 1279 is a real wall, not a chosen one.

`nav.js` reads the token, so only its fallback literal had to move.

Webflow's Tablet tier (≤991) needs no rules of its own — the `max-width:1439px`
block already covers it, exactly as the old 1619 block used to.

Verified in `embed.html` at 1920 / 1440 / 1439 / 1400 / 1344 / 1300 / 1281 /
1280 / 1279 / 1200 / 1024 / 992 / 991 / 768 / 767 / 480 / 479 / 402 / 375: zero
horizontal overflow anywhere, correct gutter (32 above 767, 16 below), a 74px
row at every width, and both flips landing exactly on their boundaries —
16px→12px padding at 1440/1439, row→hamburger at 1280/1279. Worst-case gap
between the last link and Login is **24px, at 1280**. Injected over the live
Book-a-Demo page the bar measures `x=215 w=1280`, identical to
`.book-a-demo-wrap`.

## 15.5 Two things the Webflow port has to do

1. **Delete the `.container-1792` wrapper** between `.nv-wrap` and `.nv-shell`.
   It is redundant now and its 32px padding would double the gutter.
2. **`.nv-menu` left is a Designer value, not the token.** On the live build
   `.nv-menu` computes `left:239.535px` even when `--nv-menu-left` is
   overridden — the native rebuild wrote the number into a Webflow style block.
   Set it to `223.535px` in the Designer or the link row sits 16px too far
   right and the gap to Login collapses to 6px.

## 15.6 The tag

`v1.3.0` — minor, not patch: the collapse breakpoint and the link type both
moved, so this is not a drop-in for v1.2.1. `v1.3.1` follows immediately with
§ 15.4's compact band, recovering 1280–1439. `nav.html` is byte-identical in
both, but its header comment carries the tag `tools/regen.py` reads, so it was
bumped and every derived file regenerated. Loaders repointed in `README.md`,
`nav.html`, `embed.html` and `webflow/htmltoflow.html`.

Nothing in § 15.5 changes for v1.3.1 — the Webflow markup is untouched, so the
port still only needs the `.container-1792` deletion, the `.nv-menu`
`left:223.535px` fix, and the two loaders repointed.


---

# 16 · `.nv-panel-inner` — the Webflow component slot (v1.4.0)

Done 2026-08-30. The mega-menu content needs to be editable by a client in the
Webflow Editor, which means it has to be a Webflow **component** placed on a
protected page, not markup this repo owns. Components already exist on
`hackuityai.webflow.io/in-draft/navbar` — six `.nav-menu-components`, each a
full-width block carrying its own `48px 40px 40px`.

## 16.1 What was added

One empty div, first child of all six panels:

```html
<div class="nv-panel" id="nv-panel-platform" ...>
  <div class="nv-panel-inner"></div>
  ...hand-built content, to be deleted once the component is in...
</div>
```

and one rule pair in `nav.css` § 5:

```css
.nv-panel-inner { flex: 1 1 auto; width: 100%; min-width: 0; align-self: stretch }
.nv-panel-inner:empty { display: none }
```

That is the whole change. No JS: `nav.js` only toggles `hidden` on a panel and
reads `scrollHeight` off `.nv-panels` / `.nv-body`, so a component's height
flows into the surface animation for free.

## 16.2 Three decisions worth writing down

**Styleless on purpose.** No padding, no background, no gap. The components
bring all three, and a slot that contributed any of them would double up.

**`:empty`, not a modifier class.** The slot ships in all six panels while only
some are converted. `:empty` keeps an unused slot out of `.nv-panel`'s 32px gap,
so a half-done port renders exactly as it did before. The cost is that the div
is whitespace-sensitive — `<div class="nv-panel-inner"></div>` must stay written
with nothing between the tags, `tools/regen.py` included. The alternative,
`.nv-panel:has(.nv-panel-inner > *)`, is banned by the file's own contract.

**`width:100%` + `align-self:stretch`, not `flex:1 1 100%`.** `.nv-panel` is a
row on desktop and `flex-direction:column` at ≤1279. A 100% flex-basis means
*height* in a column and would collapse the slot; a width does the right thing
in both directions.

## 16.3 Measured

Stand-in component (full-width block, 48/40/40 padding, 528px tall) dropped into
`#nv-panel-platform` with the hand-built siblings removed:

| viewport | slot width | surface height | overflow |
|---|---|---|---|
| 1710 (desktop) | 1280 | 528 | 0 |
| 1300 (compact row) | 1236 | 528 | 0 |
| 1024 (tablet, 193px rail) | 767 | 542 | 0 |
| 402 (mobile drawer) | 370 | 568 | 0 |

Empty slots change nothing: platform still measures 588px and partners 320px,
the same as before the slot existed.

**The component has to be responsive.** It is drawn at 1280 and gets 1280 on
desktop, but the tablet rail leaves it 767 and the mobile drawer `vw − 32`.
Nothing in nav.css can fix that from outside.

## 16.4 Still open

`.nv-panel-wrap` in `nav.css` § 5 matches nothing in `nav.html` and has done
since at least v1.2.1 — dead rule, safe to delete next time § 5 is touched.


---

# 17 · Colour bound to Webflow variables — Dark mode (v1.5.0)

Done 2026-08-31. The site has a "Color" variable collection with a **Dark** mode,
applied via a `dark-theme` class on the `body` div (see
`/in-progress/cookie-policy`). The navbar ignored it and stayed light. The
requirement was one source of truth: a client retinting a variable must retint
the navbar.

## 17.1 The mechanism, and the one rule that makes it work

Webflow emits its collection as custom properties — 65 on `:root`, and 64 of
them redefined on `.dark-theme` / `.body.dark-theme`:

```css
:root        { --_color---white: white;    --_color---text-primary: #202020 }
.dark-theme  { --_color---white: #1c1c1e;  --_color---text-primary: white   }
```

`.nv-wrap` is a descendant of `.body.dark-theme`, so the override is in scope.
The trap is *where* the `--nv-*` tokens are declared:

> A custom property is substituted against the element it is **declared** on.

Leave `--nv-surface: var(--_color---white)` on `:root` and it resolves once,
against `:root`, and freezes at the Base value forever — `.dark-theme` sits
*below* `:root` and can never reach back up. So the whole colour block moved off
`:root` onto the four elements nav.html actually roots at:

```css
.nv-skip-link, .nv-logo--standalone, .nv-wrap, .nv-scrim { --nv-*: var(--_color---*, fallback) }
```

Everything else inherits. No JS, no media query, no second palette. `:root`
keeps the spacing / radius / type / geometry / breakpoint tokens, which is also
where `nav.js` still reads `--nv-bp-*` from.

`--nv-shadow` had to move too — it is `0 0 10px 0 var(--nv-gray-4)`, so it
carries a colour and would have resolved against a `--nv-gray-4` that no longer
existed on `:root`.

## 17.2 The mapping, and the four that are not one-to-one

Every token is `var(--_color---<name>, <original Figma value>)`. The fallback is
what keeps `embed.html` / `preview.html` correct off-Webflow — verified
byte-identical to pre-v1.5.0 there.

Four choices are deliberate rather than obvious:

| token | variable | why not the obvious one |
|---|---|---|
| `--nv-white-alpha-9` (the bar pill) | `effects-translucent` | White Alpha 9 does not flip — it would leave a **white bar on a dark page**. Effects/Translucent is the only translucent surface with a Dark value (`#1c1c1e99`). |
| `--nv-violet-alpha-3` (active item) | `accent--alpha-3` | Violet Alpha 3 does not flip, and `#3700ff1c` is invisible on a dark ground. Accent Alpha 3 flips to `#7042fc38`. |
| `--nv-gray-4` (pill glow + `.nv-split`) | `gray--gray-3` | Gray 4 is `#e8e8e8` in *both* modes — a bright halo round a dark bar, and a bright hairline. Gray 3 flips `#d8d8d8 → #2c2c2c`. |
| `--nv-text-heading` | `text-primary` | No variable is `#1d1d21`; text-primary is `#202020` and flips to white. |

Two stay literal: `--nv-accent-contrast` (white label on Accent 9, which is the
same in both modes, so it must NOT flip) and `--nv-scrim-bg` (a dark page scrim
reads correctly either way).

Two stray `background: #fff` — `.nv-skip-link` and `.nv-promo-media` — became
`var(--nv-surface)`, or they would have stayed white panels on a dark menu.

## 17.3 Base-mode deltas, measured

Binding to the site palette shifts five base values slightly. All were checked
on `/book-a-demo` and none is visible except the last:

| token | was | now |
|---|---|---|
| `--nv-accent-alpha-11` | `.933` alpha | `.94` |
| `--nv-text-heading` | `#1d1d21` | `#202020` |
| `--nv-icon-tile-bg` | `#f0ebff` | `#f3f0ff` |
| `--nv-gray-4` | `#e8e8e8` | `#d8d8d8` |
| `--nv-accent-9-hover` | `#7a55e4` | `#6c47c5` (Accent 10) |
| `--nv-white-alpha-9` | 70% white | **60%** (Effects/Translucent) |

The last one is the only perceptible change — the light-mode bar is slightly
more see-through. That is now a Webflow knob, not a code one: raising
Effects/Translucent's Base alpha to 70% restores the old look for the whole
site. Same for the hover: adding a `#7a55e4` Dark/Base pair to Accent 10, or a
new variable, brings it back. Do **not** re-hardcode either into nav.css.

## 17.4 `getComputedStyle` lies about `<a>` colour — do not chase it

Verifying this cost an hour. On the dark page, `getComputedStyle(navLink).color`
reported `rgb(32,32,32)` while every ancestor and a `<span>` probe injected
beside it reported white, and the link **rendered white**. Forcing
`--nv-text-primary: red` inline on `.nv-wrap`, and even
`.nv-link { color: … !important }`, did not move the reported value.

That is Chrome's `:visited` privacy restriction: for an `<a href>`, the API
returns a value computed in a restricted context rather than the used value.
Probe with a non-anchor element, or read the screenshot. Both agreed the moment
they were asked properly.

Also note `nav.css` is served cross-origin from jsDelivr, so `ss.cssRules`
throws on it — a JS scan of `document.styleSheets` silently cannot see any of
the navbar's own rules. Curl the file instead.

## 17.5 Verified

- `/in-progress/cookie-policy` (Dark): bar `rgba(28,28,30,.6)`, panel surface
  `#1c1c1e`, wordmark + links white, Login `#baa4ff`, active item `#7042fc38`,
  icon tiles `#191627`, pill glow `#2c2c2c`. No light-mode artefact left.
- `/book-a-demo` (Base): unchanged apart from § 17.3.
- `embed.html` standalone, no Webflow variables present: all nineteen tokens
  fall back to their exact pre-v1.5.0 values.


---

# 18 · Matching the dark Figma frame exactly (v1.5.1)

Done 2026-08-31. § 17 made the navbar flip; this makes it flip to the *drawn*
colours. Source: `7Dm6a0NkHsli9Q8VTy4FAx` node **4423:6218** (`HyHorizontalMenu`,
dark). Resolved variables on that frame:

```
Colors/Gray Alpha/4        #fdfdea19     <- bar fill
Colors/Gray/4              #323232       <- 0 0 10px shadow
Tokens/Colors/text-primary #ffffff
Variables/Misc/Brand-font  #ffffff
Colors/Accent/Accent/9     #8a68e9
Tokens/Colors/accent-contrast #ffffff
```

Text, logo, button and label already matched § 17. Two did not.

## 18.1 The bar fill — one token, two different Figma variables

Figma draws the **light** bar with White Alpha 9 (70% white) and the **dark**
bar with Gray Alpha 4 (`rgba(253,253,234,.1)`). Those are two separate
variables, not one variable in two modes, so no single `var()` can follow both:

| Webflow variable | Base | Dark (before) |
|---|---|---|
| `white-alpha-9` | rgba(255,255,255,.7) — the light bar | rgba(255,255,255,.7) — *unset, = base* |
| `gray--alpha-4` | rgba(0,0,0,.09) | rgba(253,253,234,.1) — the dark bar |

§ 17 dodged this with `effects-translucent` (60% white / `#1c1c1e99`), which
flipped but matched neither frame and dropped the light bar from 70% to 60%.

Fixed in Webflow rather than in CSS: **White Alpha 9's Dark value is now
`rgba(253,253,234,.1)`**, so one variable carries both frames and
`--nv-white-alpha-9` maps straight to it. Base returns to exactly 70% — the
§ 17.3 regression is gone.

That edit was safe because White Alpha 9 had *no* distinct Dark value: it was
70% white on dark pages, which is wrong for anything using it. Any other
dark-mode consumer improves too. It is still site-wide — worth knowing.

## 18.2 The glow

Same shape: Gray 4 was `#e8e8e8` in both modes, so § 17 borrowed Gray 3
(`#d8d8d8 → #2c2c2c`) to get *a* flip. Figma actually wants `#323232`, so
**Gray 4's Dark value is now `#323232`** and `--nv-gray-4` maps back to Gray 4.
Base returns to exactly `#e8e8e8`; `.nv-split` follows for free.

## 18.3 Login is not gone

`I4423:6218;5531:23309` (the 92px Login button) is `hidden="true"` in this
frame — hidden in the instance, not removed from the design. No structural
change, and nav.html keeps it.

## 18.4 Net effect on Base mode

v1.5.0 shifted six base values (§ 17.3). v1.5.1 reverts the two that were
visible: the bar is 70% white again and the glow is `#e8e8e8` again. What
remains is the four imperceptible ones — alpha-11 `.933→.94`, text-heading
`#1d1d21→#202020`, icon tile `#f0ebff→#f3f0ff`, hover `#7a55e4→#6c47c5`.
Only the hover is arguably worth a variable of its own later.


---

# 19 · The desktop panel crossfade (v1.6.0)

Done 2026-08-31. Reference: finsweet.com, whose mega-menu tab switch fades and
slides the old content out while the new slides in. Their build is GSAP 3.15
driving a class toggle on `.nv-dropdown-pane` equivalents. Ours is CSS —
`.nv-panel` already had a JS-owned show/hide, so the whole effect is two extra
states on it and one attribute above it. No library.

## 19.1 Why the outgoing panel leaves the flow

The height morph and the crossfade want opposite things. The morph needs
`.nv-panels` to size to *one* panel; the crossfade needs *two* on screen. The
resolution: the incoming panel stays in normal flow and is the only thing that
dictates height, and the outgoing one is lifted to `position:absolute` for the
length of its fade, where it costs the layout nothing.

That broke `applyHeight()` in a way worth remembering. It measured
`node.scrollHeight`, and **an absolutely positioned child still counts toward
scrollHeight** — so mid-swap it returned the taller of the two panels and a
swap onto a shorter panel never shrank. Desktop now measures the active
panel's own box instead:

```js
if (mode() === 'desktop' && activePanel) {
  var live = panelByKey(activePanel);
  if (live) want = Math.ceil(live.getBoundingClientRect().height) || want;
}
```

`.nv-panels` carries no padding and `.nv-panel` no margin, so container height
== panel height, exactly. `getBoundingClientRect` over `offsetHeight` for the
sub-pixel: the swap only ever *translates* a panel, and translation does not
change a measured height. Tablet and mobile still measure the container —
their sizer is `.nv-body`, which holds the link list too, and no leaver ever
exists below 1280.

## 19.2 Direction comes from the DOM, not from a table

`data-nav-swap` on `.nv-panels` is `next` / `prev` / `open` / `close`, derived
from the two heads' index in `items` — which is DOM order, which is the visual
order of the link row. Reorder the row in Webflow and the animation reorders
with it. One attribute drives both halves, so the two panels can never be
written to travel the same way.

`open` and `close` are deliberately not sideways. Opening from closed unfolds
8px vertically (`--nv-swap-rise`); closing only fades, because the surface
collapsing already *is* the movement and a slide on top of it fights the
height transition.

## 19.3 The overlap is a delay, not a shorter duration

Out runs 0–180ms, in runs 80–340ms. The 80ms `--nv-swap-in-delay` is the whole
effect: without it the two are simultaneous and the panel reads as a
dissolve; with it the old content is already leaving before the new arrives.
Measured live at the crossover, both sit near 50% opacity ~24px apart moving
in opposite directions.

`--nv-swap-shift` was 24px on the first pass and read as a twitch on a 1280
panel. 40px. The ceiling is roughly 56px — past that the incoming right-hand
column arrives visibly clipped by `.nv-panels`' `overflow:hidden`.

## 19.4 Two classes, one frame apart

`.nv-is-enter` carries `transition:none` so the start state lands in a single
frame instead of animating *into* the offset it is about to animate out of.
`void p.offsetWidth` commits it — without that forced reflow there is no
before-change style and the browser coalesces both writes into no transition
at all. Same dance for `.nv-is-leave` → `.nv-is-out`.

## 19.5 The leaver has to be reclaimable

Cleanup is a timer, `--nv-swap-out-dur` + 120ms grace, and **nav.js reads that
token from the CSS** (`cssMs()`) rather than carrying a copy — the same trick
`--nv-bp-tablet` already uses for the breakpoints. Retune the CSS and the
timer follows.

`finalizeLeaver()` sets `hidden` against the *current* selection, not against
what was leaving, so a panel re-hovered mid-fade comes back visible instead of
hiding itself. Only one leaver is allowed at a time: hover intent already
rate-limits switching to 90ms, and three half-faded panels stacked up read as
mud.

`setPanel(key, instant)` gained the second argument for one caller — the
breakpoint-crossing branch of the resize handler. Animating a panel the
viewport is about to restyle is pointless and can strand it mid-fade. The
tablet block also resets `opacity` / `transform` / `transition` on `.nv-panel`
rather than trusting the script to have cleaned up.

## 19.6 The component slot is carried, never touched

Everything is applied to `.nv-panel`. Nothing reaches inside `.nv-panel-inner`
(§ 14), so a Webflow component dropped in that slot inherits the crossfade for
free and the height still measures off the live content. Verified with the
slot filled: 504px measured, 504px set, nothing clipped.

## 19.7 Verified

Desktop 1500px — direction correct both ways, height morphs 588↔112,
A→C→E→A thrash leaves zero stray classes. Tablet 1000px and mobile — no
`data-nav-swap` written, instant switch, rail and drilldown unchanged.
Crossing 1280 *mid-swap* with the duration stretched to 20s: cleans to zero
strays and the drawer still works. No console errors.



# 20 · The desktop-up flip (v1.7.0)

## 20.1 Why

The CSS was moving into Webflow's Style panel, so `nav.css` and the Designer had
to be able to hold the same rules. They could not, because of one mismatch —
and it was **direction, not value**.

The numbers already lined up exactly. `max-width:1279px` and `min-width:1280px`
are the same boundary; so are `max-width:1439px` and `min-width:1440px`. There
was nothing to renumber.

But Webflow's tiers above `main` only run **upward** — `large` (≥1280), `xl`
(≥1440), `xxl` (≥1920) — while its downward tiers are `medium` (≤991), `small`
(≤767), `tiny` (≤479). There is **no max-width tier between 992 and 1279**. A
`@media (max-width:1279px)` block therefore has nowhere to land in the Designer.

Two ways out:

| | |
|---|---|
| Invert inside Webflow only | Base mode holds tablet values; `nav.css` keeps saying the opposite. Two shapes to hold in your head, and every one of the ~111 rules ported by hand has to be flipped mentally on the way in. |
| **Flip `nav.css` too** | One shape. Base = collapsed, desktop is an override. Chosen. |

## 20.2 What moved

Base is now the **collapsed** layout. Section 6 (`min-width:1280px`) is the
horizontal desktop row; section 6b (`min-width:1440px`) restores 16px link
padding. Sections 7 (≤767) and 8 (≤479) did not move — they already matched
Webflow's `small` and `tiny`, and they still inherit from the base above them.

Only **37 declarations** actually differed between desktop and tablet; those
moved up into section 6. The other 93 base declarations were already universal
and stayed exactly where they were.

Section 6 also carries **83 explicit resets to initial values** — `width:auto`,
`flex-direction:row`, `justify-content:normal`, `display:block` and friends.
None of them change anything: they restore the value a property already had
when it was simply never declared. They exist because an override tier has to
say "back to default" out loud, where a base tier could just stay silent.

## 20.3 nav.js did not change

`nav.js` switches on `w > 1279 → desktop` and `w > 767 → tablet`. Those are the
exact complements of `min-width:1280px` and `max-width:767px`, so the script and
the media queries still cannot drift. `--nv-bp-tablet` / `--nv-bp-mobile` keep
their values, and the token comment now spells the pairing out.

## 20.4 Proved, not eyeballed

`tools/cascade.py` resolves the whole file to a per-selector declaration map at
16 viewport widths (375 … 1920), with real specificity ordering, shorthand
expansion, and combinator matching — so `.nv-promo+.nv-groups` is correctly
scored against `.nv-groups` rather than treated as an unrelated key.

Run it on the old file and the new one and diff:

```
declaration comparisons across 16 widths : 17648
identical                                : 17150
explicit resets to the initial value     :   498
REAL BEHAVIOUR DIFFS                     :     0
```

## 20.5 The one bug it surfaced

The old tablet block wrote `.nv-groups, .nv-promo+.nv-groups` as a single
selector. That handed the promo-adjacent groups `(0,2,0)` specificity — enough
to outrank the plain `.nv-groups` rule in the **mobile** block, which is only
`(0,1,0)`. So on mobile, the one panel that has a promo (Platform) kept 48/40/40
padding and a 40px gap while the other five sat at 24.

That reads like an accident, not a decision. But the flip was meant to change
nothing, so it is **preserved** — as an explicit `.nv-promo+.nv-groups` rule at
the bottom of section 7, with a comment saying to delete it to make mobile
uniform. Deciding that is a separate change from this one.


# 21 · Moving the look into the Webflow Style panel (v1.7.0)

## 21.1 What moved

93 rules — 481 declarations across 53 styles, at `main` / `large` / `small` —
now live in the Style panel, with spacing, radius, sizing, type and colour
**bound to variables** (the `Nav` collection from § 20, and the existing
`Color` collection) rather than baked in as literals. `nav.css` went from 1458
lines to 822.

`nav.css` keeps everything the panel cannot express:

| stays | why |
|---|---|
| component baseline (§ 2) | must load AFTER Webflow's normalize — that is its whole job |
| `[data-nav-swap]`, `[data-nav-state]`, `[hidden]` | no attribute selectors in the panel |
| `nv-is-*` combos, `a.nv-card:hover`, `.nv-promo+.nv-groups` | no state combos, tag or sibling selectors |
| `.nv-panel--thirds .nv-groups` and friends | no descendant selectors |
| transitions | durations and easings are `--nv-*` tokens Webflow has no type for |
| `--nv-shadow`, `backdrop-filter`, `grid-template-areas` | composite alias / prefixed / not in the panel |
| `@font-face`, `prefers-reduced-motion` | not expressible at all |

`.nv-scrim` had no Webflow style to write into, so it stays whole.
`.nv-panel-wrap` turned out to be dead — zero occurrences in `nav.html` — and
was deleted.

## 21.2 Three Webflow MCP quirks

Each returns a bare `An internal error occurred`, so each cost a bisect:

| sent | what Webflow wants |
|---|---|
| `background` + a colour variable | `background-color` — the shorthand hard-errors on a variable |
| `gap` / `row-gap` / `column-gap` + a size variable | `grid-row-gap` / `grid-column-gap`, the legacy spelling |
| `border-radius` with differing corners | the four corner longhands |

Also: a batch does **not** stop on the first error. Later actions still run, so
failures are per-action and a partial batch is normal.

## 21.3 The load-order trap, which is the whole difficulty

`nav.css` loads AFTER Webflow's stylesheet. So anything left behind in
`nav.css` **wins** over the panel at equal specificity. Three ways that bites,
all found by verification rather than by reading:

1. **The baseline clobbers the panel.** § 2 still sets `padding:0` on
   `.nv-link` / `.nv-menu-btn` and on the `.nv-menu` `<ul>`. Once the real
   padding moved to Webflow it sat in an *earlier* sheet and lost. Those
   properties had to stay.
2. **Shorthands reset longhands they never name.** `font: inherit` in § 2 wipes
   `font-size`, `line-height` and `font-weight`. Comparing property names alone
   misses this completely — it showed up only as 508 wrong computed values in a
   browser diff.
3. **A property's tiers cannot be split.** `.nv-body`'s base
   `grid-template-columns` had to stay (composite token value), so its `large`
   override could not go either: a media query adds no specificity, so the base
   in the later sheet would win at every width.

The rule that falls out: **a property moves to Webflow only if every tier of it
moves, and only if nothing left in `nav.css` re-declares it at equal or higher
specificity.** A combo (`.nv-btn.nv-btn--ghost`, 0-2-0) or a pseudo
(`.nv-link:hover`) outranks § 2's bare class, so those are safe and stayed.

## 21.4 The tooling, and why it is worth keeping

Four scripts that only make sense together:

```
tools/build_import.py     nav.css            -> webflow/import-plan.json
tools/strip_imported.py   the plan           -> rewrites nav.css
tools/emit_webflow_css.py the plan           -> nav-panel.css
tools/verify_flip.py      two stylesheets    -> real-cascade diff over nav.html
```

`strip_imported` and `emit_webflow_css` **read the plan** rather than
recomputing it. The first version recomputed, drifted from what was actually
imported, and produced exactly the § 21.3 breakages. That is the single most
important property of this pipeline: one source of truth for what moved.

## 21.5 Verified twice, two different ways

`verify_flip.py` resolves both stylesheets over the real element tree from
`nav.html` — 1204 elements including runtime `nv-is-*` and `data-nav-swap`
variants — at 16 widths, with true specificity ordering:

```
declaration comparisons : 353600
REAL BEHAVIOUR DIFFS    :      0
```

Then the same claim in a real browser: `__cmp.html` iframes `embed.html`
(new split) against `embed.orig.html` (pre-split) at 1600/1350/1100/900/600/400
and diffs 55 computed properties on all 141 `nv-` elements:

```
comparisons : 46530
DIFFS       :     0
```

The browser pass is not redundant — it is what caught § 21.3 case 2, which the
simulator was blind to until it learned that `font` is a resetting shorthand.

## 21.6 Tokens still duplicated

Eleven are declared in `nav.css` AND in the Webflow `Nav` collection, because
rules on both sides use them: `--nv-bar-h`, `--nv-blur`, `--nv-font`,
`--nv-link-pad`, `--nv-panel-tuck`, `--nv-radius-6`, `--nv-rail-w`,
`--nv-space-5`, `--nv-space-7`, `--nv-space-8`, `--nv-space-10`. Change one,
change the other.

The remaining `:root` tokens are no longer read by `nav.css`; they are kept so
`nav-panel.css` resolves when previewing standalone. A cleaner fix, not done
here, is to have `nav.css` read Webflow's own variables with the current value
as fallback — `--nv-panel-tuck: var(--_nav---panel-tuck, 22px)` — the same
trick § 1b already uses for colour. It needs checking that Webflow emits its
breakpoint variable modes on `:root` and not on a wrapper class.

## 21.7 Publish order

`nav.css` v1.7.0 must not go live before the Webflow styles do:

1. commit, tag **v1.7.0**, push — nothing changes yet, the site still loads v1.6.0
2. publish Webflow — the panel styles go live but v1.6.0 still overrides them,
   so the site looks identical
3. point the custom-code `<link>` at v1.7.0 and publish again

Caveat for step 2: the 14 combo classes get *higher* specificity in Webflow
(`.nv-btn.nv-btn--ghost`, 0-2-0) than `nav.css`'s single-class versions
(0-1-0), so those switch over the moment you publish. The values are copied
verbatim, so it renders the same — but they flip early.

# 22 · Closing the panel on a head that owns no panel (v1.7.1)

## 22.1 The bug

Hover Resources, then Pricing. The Resources panel stays open under the Pricing
head. It closes only when the pointer leaves the navbar entirely.

`nav.js` collected the heads as

```js
var items = all(hook('item') + '[data-nav-panel]', nav);
```

and hung the desktop `mouseenter` on that list. Pricing carries no
`data-nav-panel`, so it fell out of the list and never got a hover binding at
all — nothing was telling the open panel to go. Same for the logo, Login and
Book a Demo, which are not `[data-nav-el="item"]` in the first place.

## 22.2 The rule

Landing on anything in the bar that is not a panel head closes the open panel.
Hovering one is a decision to leave the mega-menu.

## 22.3 Two bindings, one helper

`hoverClose()` is the whole fix. It schedules `clearPanel` on **hoverTimer**,
the same timer the open path uses, which is what makes a pass-through free: the
next head's `mouseenter` clears the pending close before it fires, so sweeping
across Pricing to Resources never collapses and re-grows the surface. It closes
on `HOVER_OUT` (200ms), the grace period the nav's own `mouseleave` already
uses, rather than inventing a third delay.

1. **Pricing** — `[data-nav-el="item"]:not([data-nav-panel])`, `mouseenter`.
   The complement of the `items` selector, so the two lists cannot overlap or
   leave a head unbound however the link row is edited in Webflow.

2. **The bar pill** — `mouseover` on `[data-nav-el="bar"]`. Covers the logo,
   Login, Book a Demo, the Menu button and the dead space between them in one
   listener, and covers whatever gets added to the bar in the Designer later.

Two details that are easy to get wrong:

- **`mouseover`, not `mouseenter`, for the bar.** `mouseenter` fires once on
  entry to the bar's subtree. Moving logo → Login is a crossing *inside* it and
  would not fire again, so a panel opened by keyboard or click while the
  pointer already sat in the bar could survive.
- **No exclusion list is needed.** `.nv-bar` and `.nv-body` are siblings under
  `.nv-shell` (§ 0). Desktop only *lifts* `.nv-menu` into the bar's row
  visually — in the DOM the heads are never under `.nv-bar`, so the bar's
  handler cannot see them and cannot fight the open path.

`mode() !== 'desktop'` guards both. The tablet rail and the mobile drilldown
switch panels by tap and must not react to a pointer at all.

## 22.4 Verified

In a real browser, `.nv-panels`' inline height read as the truth:

| | |
|---|---|
| Rest on Pricing / logo / Login / Book a Demo | `0px` — closed |
| Sweep *through* Pricing → Company | `112px` — stays open |
| Sweep *through* the logo → Resources | `112px` — stays open |
| Tablet, drawer open, hover all four | unchanged, panel still selected |

The pass-through cases had to be driven by dispatched events at 40ms spacing.
The browser-automation harness needs about five seconds per hover step, so a
"sweep" through it is really a five-second rest and closes — correctly, and for
the wrong reason.


# 23 · The mobile scroll reveal (v1.8.0)

## 23.1 What it does

Below 768 the bar sits at the bottom of the viewport. As of v1.8.0 it does not
start there — it starts *below* it, and slides up once the page has been
scrolled past `--nv-reveal-at` (50vh out of the box). Scroll back above that
and it leaves the same way. Nothing above 767 changes at all.

## 23.2 Why a threshold and not a direction

The obvious alternative was the familiar one: hide on scroll down, show on
scroll up. It was considered and rejected.

- On mobile that bar **is** the navigation. The hamburger is in it. Hiding it
  while the reader scrolls down takes the menu away exactly while they are
  exploring the page.
- Direction-reveal earns its keep on *top* headers, where the point is
  reclaiming reading space. A bottom bar costs 80px, in the part of the screen
  a thumb already owns. It is cheap to leave up.
- Rubber-banding and one-finger micro-scrolls make direction detection jittery
  unless a delta threshold is layered on top, which is more code guarding
  against a flicker that the threshold model never has.
- It reads wrong. A bar that leaves when you scroll down reads as the nav
  running away; a bar that arrives once you commit to the page reads as the nav
  turning up.

## 23.3 The tuck is the default, not a class

`.nv-wrap` is parked in section 7 of nav.css and `nv-is-revealed` is what
brings it back, rather than the reverse. Written the other way — visible by
default, `nv-is-tucked` added at boot — the bar would flash into view on every
load before the deferred script ran.

The cost is that the reveal now depends on nav.js. That is not a new
dependency: at this tier the drawer, the drilldown and the initial
`p.hidden = true` on every panel are all script-driven already, so a nav.js
that fails to load was never a working mobile navbar.

The Webflow Designer never executes custom code, so the canvas is unaffected —
the bar sits where it always did while you are editing.

## 23.4 The travel, and the one number that can drift

```css
transform: translateY(calc(100% + var(--nv-space-5) + var(--nv-space-4)));
```

`100%` is the bar's own height and nothing else: `.nv-body` is `position:
absolute` at this tier, so the drawer never counts toward it. Then 24 to clear
the gap the wrap holds above the viewport bottom, then 16 to get `--nv-shadow`'s
10px blur off the screen with it.

That 24 is the one number here that can drift — it mirrors
`bottom: var(--nv-space-5)`, which lives in the **Webflow Style panel**, not in
this file. Move one, move the other.

`visibility` rides along because an off-screen transform is still focusable and
still in the accessibility tree. It is given a transition *delay* rather than a
duration, so it flips at the end of the slide out and at the start of the slide
in. Section 9 zeroes every delay under `.nv-wrap`, so reduced motion cuts
instead of sliding, with no separate rule.

## 23.5 The drawer overrides the scroll position

`lockScroll()` pins `<body>` with `position: fixed`, and for as long as it does,
`window.scrollY` reads **0**. Without a guard, opening the menu would compute
"top of page", slide the bar out — and take the drawer hanging off it along.
So `syncReveal()` returns early and forces the revealed state whenever
`drawerOpen` is true, and `openDrawer()` calls it *before* anything measures,
because `maxHeight()` reads the bar's live rect.

## 23.6 Two things that had to be resolved in JS

**The unit.** `getComputedStyle().getPropertyValue('--nv-reveal-at')` returns
`"50vh"`, not `"422px"` — custom properties come back unresolved. `cssPx()`
honours vh / vw / % / rem / px and falls back on anything it cannot resolve,
rather than letting `parseFloat` quietly produce `50` and summon the bar 50px
down the page.

**The cache.** `syncReveal()` runs inside the scroll rAF. Reading a custom
property there would force a style resolve every frame, so both numbers are
resolved once and cleared on resize — which is also what keeps a vh threshold
honest when the viewport changes.

There is deliberately **no breakpoint check**. The class is toggled at every
width and only the mobile block styles it, so crossing 768 in either direction
cannot strand the bar in a state the new tier disagrees with.

## 23.7 Verified

In a real browser, a 390x844 frame, threshold 422, hysteresis 40:

| Scroll Y | `nv-is-revealed` | |
|---|---|---|
| 0 (boot) | no | parked at `translateY(120px)`, `visibility:hidden` |
| 421 | no | one pixel short |
| 422 | **yes** | arrives |
| 383, 382 | yes | hysteresis holds it |
| 381 | no | leaves, 40px below where it arrived |
| 600 | yes | again |

Geometry, measured with the transition suppressed: tucked `top: 860` against an
844 viewport (fully clear); revealed `top: 740`, `bottom: 820` — 844 − 24, the
resting position, unchanged from v1.7.1.

The drawer guard, scrolled to 600: open the drawer and `window.scrollY` drops
to 0 while the class stays on and the drawer still sizes to 572px against a bar
at 740. Close it, and 600 comes back with the bar still up.

At 1000 and 1400 wide the class still toggles and the bar never moves —
`top: 40`, `transform: none`, `visibility: visible` in every state.

The tab has to be driven with dispatched `scroll` events. Chrome suspends
`requestAnimationFrame` entirely in a background tab, and the handler this
feature hangs off is rAF-throttled, so a scripted `scrollTo` in a tab that is
not being painted never reaches it.


# 24 · Closing the panel on a sideways exit (v1.8.1)

## 24.1 The bug

Open a panel, move the pointer out of it to the left or the right. It stays
open. Move out below (or above) it and it closes. Horizontal exits and vertical
exits behaved differently, which no rule in the component intended.

## 24.2 Why

The close-on-leave was bound to the root:

```js
nav.addEventListener('mouseleave', …);     // [data-nav-el="root"], the <header>
```

`.nv-wrap` is `position: fixed; left: 0; right: 0` — a strip the full width of
the viewport. Inside it, `.nv-shell` is `max-width: var(--nv-container-max)`,
centred, and *that* is the box the pill and the panel surface fill. At 1600
wide the shell runs 160 → 1440; the wrap runs 0 → 1600.

So the two boxes share their top and bottom edges and disagree only on the
sides. A pointer leaving the panel downward crosses both edges at once and the
root fires `mouseleave`. A pointer leaving sideways lands in the wrap's gutter —
still inside the root — and nothing fires. `elementFromPoint` in the gutter
returns `.nv-wrap` while a panel is open, which is the whole bug in one call.

## 24.3 The fix

Bind the leave to the shell instead:

```js
shell.addEventListener('mouseleave', …);   // [data-nav-el="shell"]
```

`shell` was already resolved for the `nv-is-open` class. Its box *is* the
panel's box in both axes: `.nv-bar` and `.nv-body` are its only children, the
lifted `.nv-menu` sits inside the bar's row, and the tucked `.nv-panels` is
offset with `position: relative`, which moves the paint but not the box. The
vertical behaviour is therefore unchanged — the shell's bottom edge is the
wrap's bottom edge — and the sides now close on the same `HOVER_OUT` grace
period as everything else. Nothing else in the handler moved; the `mode()`
guard still keeps the tablet rail and the mobile drilldown pointer-blind.

The root keeps no pointer binding at all now. Nothing should ever want one: its
gutters are dead space over the page, and a rule that treats them as part of
the menu is exactly what this bug was.

## 24.4 Verified

Chrome, 1600 × 723, the AI-Platform panel open and grown to 588px, the pointer
rested inside it and then moved out in one direction. `.nv-panels`' inline
height and the shell's `nv-is-open` class read one second later:

| Exit | v1.8.0 (root) | v1.8.1 (shell) |
|---|---|---|
| Right, into the gutter (x 1520) | `588px`, open | `0px`, closed |
| Left, into the gutter (x 80) | `588px`, open | `0px`, closed |
| Below the panel (y 715) | `0px`, closed | `0px`, closed |
| Above the bar (y 23) | — | `0px`, closed |

Two traps in the harness, both worth knowing next time:

- **The automation tab was `document.visibilityState === "hidden"`** (its
  window sat behind another) and Chrome throttled its timers to the point
  where the 90ms hover-intent fired 650ms late and the 200ms close 500ms late,
  while `requestAnimationFrame` did not fire at all. Every "the panel stayed
  open" reading taken 600ms after the exit was a throttled timer, not the
  bug. Raise the window first — `osascript` can — and check the state before
  trusting a single timing.
- **Hover coordinates are screenshot pixels, not CSS pixels.** The harness
  scales by the screenshot's size over the viewport's (0.886 here); a hover
  aimed at a CSS coordinate lands 13% off. Calibrate with one `mousemove`
  listener before aiming at anything narrower than a panel.


# 25 · The frosted backdrop behind the drawer (v1.9.0)

## 25.1 The ask

Figma's "Mobile – Nav close" frame puts a backdrop between the page and the
open drawer:

```css
background: var(--Overlays-White-Alpha-9, rgba(255, 255, 255, 0.70));
backdrop-filter: blur(10px);            /* effect style "BG Blur" */
```

The page shows through, whitened and blurred — the standalone logo included.
The component's scrim was `rgba(32, 32, 32, .28)`, a dim, kept literal on
purpose (§ 17: "a dark scrim reads correctly in both modes").

## 25.2 The variable

"Overlays / White Alpha 9" is already in the site's **Color** collection, and
already carries the navbar's dark value from § 18:

| | |
|---|---|
| name | `White-Alpha-9` |
| id | `variable-5c9af05e-a39c-4822-8593-73070cb1ed65` |
| CSS | `--_color---white-alpha-9` |
| Base | `rgba(255, 255, 255, 0.7)` |
| Dark | `rgba(253, 253, 234, 0.1)` |

`nav.css` has aliased it as `--nv-white-alpha-9` since v1.5.0 for the bar
pill, declared on the four component roots — `.nv-scrim` among them — so the
lookup already happens inside `.dark-theme`. The scrim just points at it:

```css
.nv-scrim {
  background: var(--nv-white-alpha-9);
  backdrop-filter: blur(var(--nv-scrim-blur));   /* 10px, section 1 */
  …
}
```

That block sits in section 7, `@media (max-width:767px)`, so it is the
**mobile** drawer's backdrop only — the tablet drawer keeps the base dim
(`--nv-scrim-bg`, still literal, § 17). `--nv-scrim-blur` is a `nav.css`
token, not a Nav variable: nothing in Webflow reads it, because nothing in
Webflow can — see below.

## 25.3 Why the rule stays whole in nav.css

§ 21 left `.nv-scrim` out of the Style-panel port because there was nothing to
write into: the element had been deleted from the Designer (§ 13.5). Restoring
it raised the question again, and the answer is still "keep it here":

- `backdrop-filter` has no Style-panel equivalent (§ 21.1's table), so the
  half that makes it a *frosted* backdrop could never move.
- The § 21 tooling emits `nav-panel.css` from the plan plus the *pre-strip*
  `nav.css`; it cannot produce a rule that did not exist at the import, so a
  Webflow-side scrim style would have to be mirrored by hand — the exact drift
  § 21.4 was built to prevent.
- The colour is still the Webflow variable at runtime, which is the property
  that matters: retint White Alpha 9 in the Variables panel and the backdrop
  follows, in both modes.

So the `nv-scrim` class in Webflow is **empty** — created only so the element
can carry it. Do not give it properties; anything put there is shadowed by the
CDN sheet at equal specificity (§ 21.3).

## 25.4 The element, restored in Webflow

The `navbar` component (`a9f0ac1b-05ec-daf1-8168-a101288a0a4f`, 15 instances)
had no `[data-nav-el="scrim"]` at all — `nav.js` guards it, so the drawer
simply had no backdrop and no click-outside-to-close on the live site. Added
through the MCP, unpublished:

| | |
|---|---|
| style | `nv-scrim`, id `adcc8950-db52-9b04-0de3-b83ff46980ca`, no properties |
| element | `9ea3b357-6850-7f75-ff8d-d1ef8d639588`, a Div Block |
| class | `nv-scrim` |
| attributes | `data-nav-el="scrim"`, `hidden="hidden"` |
| position | after `.nv-wrap`, before the `nv-script` embed — `nav.html`'s order. **Moved inside `.nv-wrap` in v1.9.2, § 28.** |

Stacking is unchanged: `.nv-logo--standalone` 98 < `.nv-scrim` 99 < `.nv-wrap`
100, so the standalone logo sits *under* the backdrop and blurs with the page,
which is how the frame draws it.

It goes live only when the site is published **and** the two embeds point at a
tag that carries this `nav.css` — the scrim needs both the element and the
rule.

## 25.5 Verified

`embed.html`, drawer opened from the bar:

| | |
|---|---|
| 500 wide (mobile), open | `rgba(255,255,255,.698)`, `blur(10px)`, opacity `1`, rect `0 0 500 667` |
| 1000 wide (tablet), open | `rgba(32,32,32,.28)`, `backdrop-filter: none`, opacity `1` |
| z-index | `99` at both |

The `.698` is the fallback (no Webflow variables on the local host); on the
site it resolves to the variable. Not yet verified on the site itself — that
needs the publish.

## 25.6 Tablet keeps the dim

The scrim is one element for tablet and mobile. The first cut frosted both;
Krishna confirmed the backdrop is for screens under 768 only, so the frost
moved into section 7 and the base rule went back to the literal dim. On the
live site that dim is *new* too — the element had been gone since § 13.5 — so
the tablet drawer now has a scrim again where it recently had none.


# 26 · A home link in the mobile drawer (v1.9.0)

## 26.1 The ask

With the drawer open on a phone there was no way to the home page: the bar at
the bottom holds Book a Demo and the ✕, and the standalone logo at the top of
the page sits *under* the scrim (98 < 99 — § 25.4), whose click closes the
drawer. Figma's "Mobile – Nav Open" (`158:1212`) puts a logo at the top of the
drawer card:

```
Menu            x 16  y 207  370 × 587
  Frame 1                    370 × 91      <- 24 + 43 + 24
    Logo        x 74  y 24   222 × 43      <- (370 − 222) / 2 = 74: centred
  HyHorizontalMenuItem × 6   370 × 76
```

Same size as `.nv-logo--standalone`, which is what Krishna asked for. The six
sub-screen frames (`167:4529`, `167:6379`, `167:6727`, `167:6812`, `167:7043`)
open straight on their group list at `y 24` — no logo on drill-in.

## 26.2 Where it went

A third copy of the logo, first child of `.nv-body`, before `.nv-menu`:

```html
<a class="nv-logo nv-logo--drawer" href="/" aria-label="Hackuity — home">
  <span class="nv-logo-mark" aria-hidden="true"><svg …/></span>
  <span class="nv-logo-word">hackuity</span>
</a>
```

Not inside `.nv-menu`: that is `role="list"`, and a link in it that is not a
`listitem` gets announced as a bogus eighth entry. Being a sibling costs one
runtime-state rule instead — `.nv-body.nv-is-drilled .nv-logo--drawer
{ display:none }` in `nav.css` § 7, next to the one that hides the list.

No `data-nav-el`. `nav.js` has nothing to do with it: the body's click handler
already closes the drawer on any `a[href]` inside it, and on mobile the sizer
measures `.nv-body`'s `scrollHeight`, which includes a first child's margins
because the body is a BFC (`position:absolute; overflow:hidden`). The drawer
therefore grows by exactly the 91px the frame shows — 6 × 76 + 40 + 91 = 587,
the Menu height in Figma.

## 26.3 Look in Webflow, state in nav.css

Same split as every other logo variant (§ 21):

| | |
|---|---|
| `.nv-logo.nv-logo--drawer`, base | `display: none` |
| `small` (≤ 767) | `display: block; width: 222px; height: 43px; font-size: 43px; margin: space-5 auto` |
| Webflow style id | `252ad9da-fef0-4f9d-f4f4-b2b4b5bbca95`, combo under `nv-logo` |
| `nav-panel.css` | both blocks hand-added — the emitter reads the v1.7.0 plan and cannot produce them; the file header now says so |
| `nav.css` § 7 | the drill-in hide |

Margins rather than padding on the link: `.nv-logo-mark` / `.nv-logo-word` are
absolutely positioned in percentages of the link's padding box, so padding
would enlarge the box and shift the lockup.

## 26.4 The element in Webflow

Added to the `navbar` component through the MCP, unpublished, as the first
child of `[data-nav-el="body"]` (`…a101288a0a6d`):

| | |
|---|---|
| link | `b34e8f6d-5632-f5f2-af64-3ad8889a2dd2`, Link Block, `nv-logo nv-logo--drawer`, URL `/`, `aria-label="Hackuity — home"` |
| mark | `8770bf1b-…-63f2025ed142`, DOM `span.nv-logo-mark`, `aria-hidden="true"` → embed `bffcf12c-…-484cc7c65725` carrying the standalone mark's SVG verbatim |
| word | `86a6bce1-…-a6702944ddf5`, DOM `span.nv-logo-word` → "hackuity" |

One difference from the standalone logo, deliberate: this one is a real
Webflow URL link (`linkType: url, href: /`); the standalone carries `href` as a
custom attribute with `linkType: none`, a leftover of the v1.1.0 build.

## 26.5 Verified

`embed.html` at 420 × 723, drawer open:

| | |
|---|---|
| logo rect | `x 99, y 40, 222 × 43` — body starts at 16, so 24 down and (388 − 222) / 2 = 83 in: centred |
| first row | `y 107` = 40 + 43 + 24 |
| computed | `display:block; font-size:43px; margin: 24px 83px` |
| drill into AI-Platform | `display:none`, panel at the body's top |
| back | `display:block`, `y 40` again |
| 1000 and 1400 wide | `display:none` at both |

Not yet on the site — needs the tag bump and a publish, like § 25.


# 27 · The backdrop gets its own variable (v1.9.1)

§ 25 bound the mobile backdrop to White Alpha 9 because that is what the
Figma frame names. On the dark site it looked whitish: White Alpha 9's Dark
value is `rgba(253, 253, 234, .1)` — set in § 18 for the *bar pill*, where a
pale 10% tint is right — and a pale frost over a dark page is not.

Rather than touch White Alpha 9 (the bar depends on it), the backdrop now has a
Color variable of its own, created by Krishna in the Designer:

| | |
|---|---|
| name | `Overlays / Scrim` |
| CSS | `--_color---overlays--scrim` |
| Base | `rgba(255, 255, 255, .7)` |
| Dark | `rgba(0, 0, 0, .7)` |

`nav.css` 1b aliases it as `--nv-overlay-scrim` with the Base value as the
fallback, and § 7's `.nv-scrim` reads that instead of `--nv-white-alpha-9`.
Nothing else changed — same blur, same tablet dim, same element.

One thing to know: the alias only works if the CSS name in Webflow is exactly
`--_color---overlays--scrim`. Webflow derives it from the group and variable
names, so "Overlays" as the folder and "Scrim" as the name is what produces
it. If it comes out different, the fallback wins in *both* modes and Dark is
white again — the symptom to look for. The variable did not exist yet when
this was written; verify the name with `query_variables` after it does.


# 28 · The scrim moves inside the header (v1.9.2)

Krishna asked for `.nv-scrim` to be the last child of `.nv-wrap` rather than
its sibling. Done through the MCP (`move_element`, append to
`…a101288a0a56`) and mirrored in `nav.html`; `nav.js` is untouched — it finds
the scrim by attribute and never asks where it lives.

Two things had to hold for the move to be free:

1. **It still covers the viewport.** `position:fixed` is contained by the
   nearest transformed ancestor, and `.nv-wrap` *is* transformed below 768
   while tucked (§ 23). But the scrim only ever shows with the drawer open,
   which needs the bar revealed, and revealed is `transform: none`. Measured:
   scrim rect `0 0 420 723` at 420 wide, `0 0 1000 623` at 1000, with the wrap
   at `transform: none`.

2. **Stacking.** `.nv-wrap` is `z-index: 100`, so it is a stacking context and
   the scrim's 99 now ranks *inside* it — above `.nv-bar` (2) and the drawer
   (1) unless something outranks it. `.nv-shell` gets `z-index: 100` in the
   Style panel (mirrored in `nav-panel.css`): one context holding the bar, the
   drawer and the lifted desktop row, above the scrim. Relative to the page
   nothing changed — the header as a whole still clears
   `.nv-logo--standalone` (98), so the scrim still frosts the standalone logo.
   100 rather than the 109 first floated: it needs only to beat 99, and 100
   reads as "the nav proper, at the header's own level".

Checked at 420, 1000 and 1400: drawer rows and bar hit-test above the scrim,
the tablet gutter hits the scrim and a click there closes the drawer, the
desktop heads still hit-test above the pill and the panel opens. The served
`nav.css` changes only in comments; the embeds can stay on v1.9.1, though
v1.9.2 exists so the headers match the tree.


# 29 · A head is a page as well as a panel (v1.10.0)

## 29.1 The ask

Hackuity want each head to *go* somewhere: hover "Why Hackuity" and its panel
opens, click it and the browser follows the head's own link. Krishna set the
heads up as Link Blocks in the Designer — AI-Platform carries
`/platform-overview` on the staging site as of 2026-09-11, the other five are
still `href="#"` — so the tree needed nothing from this side. The behaviour
did: `nav.js` called `preventDefault()` on every head click since § 9.3, which
is exactly what stopped a click from being a click.

## 29.2 The rule, per input

`nav.js` no longer treats a head click as one thing. It reads the head's
`href` at click time — live, not cached, so a link set in the Editor after
boot counts — and the input that produced the click:

| Input | Head with a page | Head on `href="#"` |
|---|---|---|
| desktop, mouse / pen | hover opens the panel; **click follows the link** (no `preventDefault`, so Cmd/Ctrl-click and middle-click keep their new tab) | click toggles the panel, as before |
| desktop, touch (iPad Pro in landscape) | first tap opens the panel, a second tap on the *open* head follows the link | tap toggles |
| desktop, keyboard | **Enter** follows the link; **ArrowDown** or **Space** opens the panel and moves focus to its first link; **Escape** closes it and hands focus back to the head; **Tab** off the panel's last link closes it | same, minus the navigation |
| tablet, mobile | tap switches the rail / drills in — the page is **not reachable** here, see 29.3 | same |

Touch is told apart by `pointerType` on the `pointerdown` that precedes the
click, caught on the way in and cleared on the way out. Safari never puts
`pointerType` on the `click` event itself, and a keyboard click sends no
`pointerdown` at all, so it reads as `''` and falls through to the link.
`keydown` clears it too, so a tap followed by Enter cannot inherit the tap.

Why a keyboard path had to be added: the head was a `<button>` in `nav.html`
and Enter / Space toggled it. As an `<a href>` Enter is navigation, and
without ArrowDown a keyboard user could open no panel at all. ArrowDown is the
menubar convention; Space is what the head used to answer to. Focus moves
*into* the panel on open because the panels sit after all seven heads in the
DOM: Tab from "AI-Platform" lands on "Solutions", not on the platform panel,
so a focus-opens-panel design would never have let the keyboard reach the
first six. Escape returns focus to the head that opened the panel rather than
letting it drop to `<body>` when the panel hides.

The panel is left alone on `focusout` when `relatedTarget` is null — the
window blurring, or a click on a non-focusable spot — because neither should
close a panel a mouse is still resting on; the document click already handles
the second case.

## 29.3 Open: the page below desktop

Below 1280 there is no hover, so the tap on a head *is* the panel's opener
and the head's page is out of reach from the rail and the drawer. This is a
product decision, not a code one. Two ways out, either of which is a later
version:

1. **An overview link inside the panel** — a "Platform overview →" card or the
   promo CTA already pointing at the same page. No DOM contract change; the
   panel component already owns its content.
2. **A split row** — the label navigates, the caret (`.nv-link-caret`, the
   `>` already drawn on mobile) opens. Needs the caret to become its own
   element in the contract (`data-nav-el="caret"`) and a hit-target wide
   enough for a thumb; the tablet rail draws no caret today and would need
   one.

Until one is chosen, the link is desktop-only and the tablet/mobile behaviour
is unchanged from v1.9.2.

## 29.4 What Webflow needs

- Nothing in the tree. `.nv-link` was already an `<a>` (§ 12.3); the Designer
  just gives it a page. A head left on `#` keeps toggling.
- The two embeds bumped to `@v1.10.0` — the behaviour is in `nav.js`,
  `nav.css` changes only in its header.
- `.nv-link` is already opted out of "All Links" and has no `:visited` rule,
  so the current-page head can be styled through Webflow's `w--current` if
  wanted; nothing does yet.

## 29.5 Verified

`embed.html` served locally, Chrome 1568 × 760 with the window raised
(`document.hasFocus() === true` — with it behind another window Chrome still
moves `activeElement` on `focus()` but fires **no** focus events, and the
focusout test read as a failure until the window was in front; § 24.4's
throttling trap has a focus-shaped twin). Synthetic events with a document
listener reading `defaultPrevented` before stopping the navigation itself:

| | prevented | state after |
|---|---|---|
| mouseenter AI-Platform, 250ms | — | `platform` active, panels `449px` |
| click AI-Platform (page) | **false** | unchanged — the browser would navigate |
| click Solutions (`#`) | true | `solutions` active |
| click Solutions again | true | closed |
| touch pointerdown + click AI-Platform | true | `platform` open |
| touch pointerdown + click again | **false** | navigates |
| focus Partners, ArrowDown | — | `partners` open, focus on its first link |
| Escape | — | closed, focus back on Partners |
| Space on Partners, then focus the skip link | — | closed |
| Partners open, focus the bar logo | — | stays open — inside the shell |
| Partners open, `blur()` | — | stays open — `relatedTarget` null |

Then with real input: hover AI-Platform at (457, 70) opened the panel; a
real click at the same point left for `/platform-overview` (the local server's
404 — the navigation is the point). At 1000 wide, Menu → Solutions →
AI-Platform in the rail switched the rail both ways and stayed on
`/embed.html`; at 420, Menu → AI-Platform drilled in (`nv-is-drilled`, toggle
state `back`) and stayed. One trap on the way: a stale cached `nav-panel.css`
without § 28's `.nv-shell { z-index: 100 }` put the scrim over the rail and
every rail tap closed the drawer — hard-reload before trusting a tablet
reading against a local server.


# 30 · Off jsDelivr, fonts back to Webflow (v1.11.0)

## 30.1 The ask

Client ticket #1, 2026-12-16. hackuity.ai loaded nav.js from
`cdn.jsdelivr.net/gh/KrishnaKantTech/Hackuity_navbar@v1.10.1`: a personal repo
Hackuity does not control, no SRI. And the nav CSS, pasted inline into the
`nv-css` embed, still carried the `@font-face` block with relative `fonts/`
URLs: three 404s per page (`/fonts/Aeonik-*`), plus the `OWNER/REPO` and
"convert to woff2" comments in the page source.

## 30.2 What the live page was (fetched 2026-12-16)

- `</header>` → `nv-script` embed (jsDelivr `<script defer>`) → `nv-css` embed
  (all of nav.css, comments included, 36,986 chars).
- Webflow's shared CSS already declares Aeonik 300 / 400 / 500 / 700 / 900
  (`.otf`, CORS `*`). nav.css only uses 400 / 500 / 700.
- No CSP header, so inline `<script>` is allowed.

## 30.3 What changed

- **Both embeds are inline now.** `tools/build.py` strips comments and
  indentation and writes `dist/nav-js.embed.html` (13.6k chars) and
  `dist/nav-css.embed.html` (10.0k). One version-stamp comment each. Webflow's
  embed limit is 50k. No CDN, so no SRI to maintain.
- **nav.js boots on `DOMContentLoaded`** when the document is still loading.
  Inline, it would otherwise run before the `nv-css` embed after it is parsed.
  Under `defer` the guard is a no-op, so `embed.html` behaves as before.
- **No `@font-face` in nav.css.** Webflow serves Aeonik. `fonts/` is gone
  from the repo (a commercial font in a public repo). `embed.html` points
  local previews at the live site's Webflow uploads.
- `regen.py` runs `build.py` first and puts the inline embeds in
  `webflow/htmltoflow.html` (45.4k). `release.sh` no longer prints CDN URLs.

## 30.4 Verified

- **Stripping changes no code:** the output is byte-identical to an
  independent regex strip, and every kept line is the source line minus its
  comment, in order. The stripper steps over strings and the six regex
  literals (`/vh$/` …). The stripped script parses (`new Function`).
- **Same behaviour, headless Chrome 1440 / 1024 / 390.** Page A: `embed.html`
  with v1.10.1's nav.js under `defer`. Page B: the `dist/` embeds pasted after
  `</header>` in the live order (script, then CSS). Hover head 0, hover head 1,
  leave; Menu, drill in, back, close. State, panel heights and bar rect
  recorded after each step: A and B identical at all three widths.
- Fonts on page B: Aeonik 400 / 500 / 700 `loaded`, no `fonts/` request.
