/* ============================================================================
   HACKUITY NAVBAR  ·  nav.js  ·  v1.11.0
   ----------------------------------------------------------------------------
   No dependencies, no jQuery. Ships INLINE: `tools/build.py` strips the
   comments and writes dist/nav-js.embed.html, which is pasted into the
   navbar's `nv-script` Code Embed in Webflow. Nothing is fetched from a CDN,
   so the site depends on no outside host for it (and needs no SRI hash).

   The bar pill never changes height. The panel surface behind it is animated to
   the active panel's height, so switching heads morphs the mega-menu rather
   than closing and reopening it.

     desktop (>1279)  hover a head -> panel surface grows to that panel, and
                      moving between two heads crossfades them: the old panel
                      fades out against the direction of travel while the new
                      one slides in. Timings and offsets are nav.css tokens
                      (--nv-swap-*); this file only writes `data-nav-swap` on
                      .nv-panels and toggles the three state classes.
                      A head is a page link as well as a panel trigger
                      (v1.10.0): click follows its href, hover opens its panel.
                      A head still on href="#" has no page, so click toggles
                      the panel as it used to. Keyboard: ArrowDown or Space
                      opens the panel and moves focus into it, Enter follows
                      the link, Escape closes and hands focus back.
     tablet  (<=1279) Menu -> Close; 193px rail on the RIGHT switches panels
     mobile  (<=767)  Menu -> list; tap a head -> that panel replaces the list,
                      and the button becomes a back chevron. The bar itself is
                      parked off-screen until the page has been scrolled past
                      --nv-reveal-at, then slides up from the bottom edge — see
                      "mobile reveal" below and nav.css section 7.

   ── Webflow contract ──────────────────────────────────────────────────────
   This file NEVER selects by class name. Everything it finds, it finds through
   `data-nav-el` / `data-nav-panel` attributes, so you are free to rename any
   Webflow class without touching the script:

     data-nav-el="root"             the <header>
     data-nav-el="shell"            stacking wrapper inside it
     data-nav-el="bar"              the fixed-height pill (measured, not styled)
     data-nav-el="body"             the growing/drawer surface
     data-nav-el="panels"           the panel stack (nav.js writes
                                    data-nav-swap="next|prev|open|close" here)
     data-nav-el="panel"            one mega-menu   + data-nav-panel="<key>"
     data-nav-el="menu"             the link list   (div, role="list")
     data-nav-el="item"             one row         + data-nav-panel="<key>"
     data-nav-el="link"             the <a> inside an item — its panel's
                                    trigger on hover, its page on click
     data-nav-el="toggle"           the hamburger
     data-nav-el="toggle-label"     its text span
     data-nav-el="scrim"            the full-page dim layer
     data-nav-el="logo-standalone"  the mobile logo above the drawer

   The only class names in this file are in the CLS map below — the state hooks
   nav.css listens for. Rename them in ONE place if Webflow needs it.
   Breakpoints come from --nv-bp-tablet / --nv-bp-mobile in nav.css, so the
   media queries and this script cannot drift apart.
   ========================================================================= */
(function (boot) {
  /* An inline script runs the moment it is parsed, and on the site the
     `nv-css` embed comes AFTER this one. Wait for the whole document, which is
     exactly what `defer` used to give. Under `defer` (embed.html) readyState
     is already 'interactive' here, so this runs at once, as before. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(function () {
  'use strict';

  /* ---------- the only class names this file knows ---------- */
  var CLS = {
    open:       'nv-is-open',
    active:     'nv-is-active',
    drilled:    'nv-is-drilled',
    scrollable: 'nv-is-scrollable',
    scrolled:   'nv-is-scrolled',
    revealed:   'nv-is-revealed', /* mobile: the bottom bar is up */
    enter:      'nv-is-enter',    /* incoming panel, start state */
    leave:      'nv-is-leave',    /* outgoing panel, parked out of flow */
    out:        'nv-is-out'       /* outgoing panel, end state */
  };

  var HOVER_IN  = 90;    /* hover intent before a desktop panel opens */
  var HOVER_OUT = 200;   /* grace period before it closes again */
  var MIN_H     = 160;   /* never squeeze a panel below this */
  var GAP_EDGE  = 40;    /* desktop/tablet: clearance at the viewport bottom */
  var GAP_LOGO  = 16;    /* mobile: clearance under the standalone logo */
  var RESIZE_MS = 120;

  var el = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var all = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };
  var hook = function (name) { return '[data-nav-el="' + name + '"]'; };

  var root  = document.documentElement;
  var nav   = el(hook('root'));
  if (!nav) return;

  var shell    = el(hook('shell'), nav) || nav;
  var bar      = el(hook('bar'), nav);
  var body     = el(hook('body'), nav);
  var panelsEl = el(hook('panels'), nav);
  var menuBtn  = el(hook('toggle'), nav);
  var btnLabel = el(hook('toggle-label'), nav);
  var scrim    = el(hook('scrim'));
  var logo     = el(hook('logo-standalone'));
  var items    = all(hook('item') + '[data-nav-panel]', nav);
  var panels   = all(hook('panel'), nav);

  if (!bar || !body || !panelsEl) return;

  var activePanel = null;    /* panel key, or null */
  var drawerOpen  = false;   /* tablet / mobile */
  var hoverTimer  = null;
  var scrollY     = 0;

  /* ---------- breakpoints, read from nav.css ---------- */
  function cssNum(name, fallback) {
    var v = parseFloat(getComputedStyle(root).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }
  function mode() {
    var w = window.innerWidth;
    if (w > cssNum('--nv-bp-tablet', 1279)) return 'desktop';
    return w > cssNum('--nv-bp-mobile', 767) ? 'tablet' : 'mobile';
  }

  /* Durations live in nav.css too. The swap's cleanup timer has to outlast the
     transition it is waiting on, so it reads the same token rather than
     carrying a copy that would silently drift the day the CSS is retuned. */
  function cssMs(name, fallback) {
    var raw = getComputedStyle(root).getPropertyValue(name).trim();
    var n = parseFloat(raw);
    if (isNaN(n)) return fallback;
    return /ms$/.test(raw) ? n : n * 1000;
  }

  /* Lengths live in nav.css too, and --nv-reveal-at is written in vh. A custom
     property comes back from getComputedStyle UNRESOLVED — "50vh", not "334px"
     — so the unit has to be honoured here. Every unit the component could
     reasonably be retuned to is covered; anything else falls back rather than
     parsing down to a bare number and summoning the bar at the top of the
     page. svh/dvh/lvh land on the vh branch, which is the intent anyway. */
  function cssPx(name, fallback) {
    var raw = getComputedStyle(root).getPropertyValue(name).trim();
    var n = parseFloat(raw);
    if (isNaN(n)) return fallback;
    if (/vh$/.test(raw))     return n / 100 * window.innerHeight;
    if (/vw$/.test(raw))     return n / 100 * window.innerWidth;
    if (/%$/.test(raw))      return n / 100 * window.innerHeight;
    if (/r?em$/.test(raw))   return n * (parseFloat(getComputedStyle(root).fontSize) || 16);
    if (/px$/.test(raw))     return n;
    if (/[a-z]$/i.test(raw)) return fallback;   /* a unit this cannot resolve */
    return n;                                   /* bare number, read as px */
  }

  /* Which element carries the animated height, and which one actually scrolls.
     On tablet they differ on purpose: scrolling the body would drag the 193px
     rail along with the mega-menu, so only the panel column moves. */
  function sizer()    { return mode() === 'desktop' ? panelsEl : body; }
  function scroller() { return mode() === 'mobile'  ? body : panelsEl; }

  /* ---------- height ---------- */
  function naturalHeight(node) {
    var prevH = node.style.height;
    var prevT = node.style.transition;
    node.style.transition = 'none';
    node.style.height = 'auto';
    var h = node.scrollHeight;
    node.style.height = prevH;
    void node.offsetWidth;             /* flush, so the next set animates */
    node.style.transition = prevT;
    return h;
  }

  /* How tall the surface is allowed to get, measured off the live layout rather
     than hard-coded numbers — the bar's own rect is the source of truth, so a
     token change in nav.css cannot desync this. */
  function maxHeight() {
    var rect = bar.getBoundingClientRect();
    var tuck = cssNum('--nv-panel-tuck', 20);

    if (mode() === 'mobile') {
      /* The drawer hangs ABOVE the bar and its bottom edge is tucked `tuck` px
         into the pill. Its ceiling is the standalone logo, when that is on
         screen — otherwise just the top of the viewport. */
      var floorY = rect.top + tuck;
      var ceilY  = GAP_LOGO;
      if (logo) {
        var lr = logo.getBoundingClientRect();
        if (lr.height > 0 && lr.bottom > 0) ceilY = Math.max(ceilY, lr.bottom + GAP_LOGO);
      }
      return Math.max(MIN_H, floorY - ceilY);
    }

    /* desktop / tablet: the surface starts `tuck` px above the bar's bottom
       edge and must stop short of the viewport bottom */
    return Math.max(MIN_H, window.innerHeight - GAP_EDGE - (rect.bottom - tuck));
  }

  function applyHeight() {
    var node = sizer();
    var sc   = scroller();
    var open = mode() === 'desktop' ? !!activePanel : drawerOpen;

    /* Both the sizer and the scroller swap elements at a breakpoint, so before
       touching anything, hand back whatever the OTHER element was left holding.
       Skipping this is what produced the blank mega-menu column: closing a
       panel on desktop writes `height:0px` inline on .nv-panels, and that
       inline value outranks the tablet/mobile rule that wants it back at
       `height:auto`. Cross below 1280, open the drawer, and the drawer sizes
       itself correctly around a panel column collapsed to nothing. */
    if (panelsEl !== node) panelsEl.style.height = '';
    if (body     !== node) body.style.height = '';
    if (panelsEl !== sc)   panelsEl.classList.remove(CLS.scrollable);
    if (body     !== sc)   body.classList.remove(CLS.scrollable);

    if (!open) {
      node.style.height = '0px';
      sc.classList.remove(CLS.scrollable);
      return;
    }

    /* An absolutely positioned child still counts toward scrollHeight, so
       while the outgoing panel is parked mid-fade, measuring .nv-panels would
       return the TALLER of the two panels and a shrinking swap would never
       shrink. The incoming panel's own layout box is the honest number —
       .nv-panels carries no padding and .nv-panel no margin, so the two are
       the same. getBoundingClientRect over offsetHeight for the sub-pixel:
       the swap only ever translates a panel, and translation does not change
       a box's measured height. */
    var want = naturalHeight(node);    /* measured only after the reset above */
    if (mode() === 'desktop' && activePanel) {
      var live = panelByKey(activePanel);
      if (live) want = Math.ceil(live.getBoundingClientRect().height) || want;
    }
    var cap  = maxHeight();

    sc.classList.toggle(CLS.scrollable, want > cap);
    node.style.height = Math.min(want, cap) + 'px';
    sc.scrollTop = 0;                  /* every panel switch starts at the top */
  }

  /* ---------- panel swap (desktop) ----------
     Hovering from one head to the next crossfades the two panels instead of
     blinking between them: the outgoing one lifts out of flow and fades away
     against the direction of travel while the incoming one slides in behind
     it, and .nv-panels morphs its height between the two.

     nav.js owns only the choreography — every offset, duration and easing is a
     token in nav.css. It writes `data-nav-swap` on .nv-panels (next / prev /
     open / close) and toggles three classes; the CSS decides what those mean.

     Nothing here reaches inside `.nv-panel-inner`. The Webflow component in
     that slot is animated by being carried, never by being touched, so a
     component swapped in the Editor inherits the effect for free. */
  var byKey = {};
  panels.forEach(function (p) { byKey[p.getAttribute('data-nav-panel')] = p; });

  var order = {};
  items.forEach(function (li, i) { order[li.getAttribute('data-nav-panel')] = i; });

  var leavers = [];
  var SWAP_TAIL = 120;               /* grace on top of the CSS out-duration */

  function panelByKey(k) { return k ? (byKey[k] || null) : null; }

  /* Put a leaver back in the deck. `hidden` is decided against the CURRENT
     selection, not against what was leaving, so a panel re-hovered mid-fade
     comes back visible rather than being hidden out from under itself. */
  function finalizeLeaver(p) {
    clearTimeout(p._nvLeaveTimer);
    p._nvLeaveTimer = null;
    p.classList.remove(CLS.leave, CLS.out);
    p.hidden = p.getAttribute('data-nav-panel') !== activePanel;
    var i = leavers.indexOf(p);
    if (i > -1) leavers.splice(i, 1);
  }

  function finalizeLeavers() {
    leavers.slice().forEach(finalizeLeaver);
  }

  function startLeave(p) {
    p.hidden = false;
    p.classList.remove(CLS.enter);
    p.classList.add(CLS.leave);      /* out of flow, still at rest */
    void p.offsetWidth;              /* commit that, so the next line animates */
    p.classList.add(CLS.out);
    leavers.push(p);
    p._nvLeaveTimer = setTimeout(function () { finalizeLeaver(p); },
                                 cssMs('--nv-swap-out-dur', 180) + SWAP_TAIL);
  }

  function startEnter(p) {
    p.hidden = false;
    p.classList.remove(CLS.leave, CLS.out);
    p.classList.add(CLS.enter);      /* faded + offset, transition suppressed */
    void p.offsetWidth;              /* commit it — without this there is no
                                        before-change style to animate from */
    requestAnimationFrame(function () { p.classList.remove(CLS.enter); });
  }

  function swapPanels(prev, next) {
    if (prev === next) {             /* re-hovering the open head is not a swap */
      var same = panelByKey(next);
      if (same) same.hidden = false;
      return;
    }

    /* One leaver at a time. Hover intent already rate-limits switching to
       90ms, and letting three half-faded panels stack up reads as mud. */
    finalizeLeavers();

    var dir = 'open';
    if (prev && next) dir = (order[next] > order[prev]) ? 'next' : 'prev';
    else if (prev)    dir = 'close';
    panelsEl.setAttribute('data-nav-swap', dir);

    var out = panelByKey(prev);
    if (out) startLeave(out);

    panels.forEach(function (p) {
      if (p === out) return;         /* the leaver stays on screen to fade */
      p.hidden = p.getAttribute('data-nav-panel') !== next;
    });

    var into = panelByKey(next);
    if (into) startEnter(into);
  }

  /* ---------- panels ---------- */
  function setPanel(key, instant) {
    var prev = activePanel;
    activePanel = key;

    /* Desktop crossfades. Tablet and mobile switch outright — the rail and the
       drilldown are unchanged. `instant` is the breakpoint-crossing escape
       hatch: animating a panel the viewport is about to restyle is pointless
       and can strand it mid-fade. */
    if (!instant && mode() === 'desktop') {
      swapPanels(prev, key);
    } else {
      finalizeLeavers();
      panelsEl.removeAttribute('data-nav-swap');
      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-nav-panel') !== key;
      });
    }

    items.forEach(function (li) {
      var on = li.getAttribute('data-nav-panel') === key;
      li.classList.toggle(CLS.active, on);
      var ctrl = el(hook('link'), li);
      /* no tag check — Webflow cannot emit <button>, so a head may be an <a>.
         `items` is already filtered to [data-nav-panel], so every ctrl here
         is a panel toggle whatever element it happens to be. */
      if (ctrl) ctrl.setAttribute('aria-expanded', String(on));
    });

    body.classList.toggle(CLS.drilled, mode() === 'mobile' && !!key);
    shell.classList.toggle(CLS.open, mode() === 'desktop' ? !!key : drawerOpen);
    syncButton();
    applyHeight();
  }

  function clearPanel() { setPanel(null); }

  /* ---------- menu button ---------- */
  function syncButton() {
    if (!menuBtn) return;
    var m = mode();
    var state = 'menu';
    if (m === 'mobile')      state = drawerOpen ? (activePanel ? 'back' : 'close') : 'menu';
    else if (m === 'tablet') state = drawerOpen ? 'close' : 'menu';

    menuBtn.setAttribute('data-nav-state', state);
    menuBtn.setAttribute('aria-expanded', String(drawerOpen));
    menuBtn.setAttribute('aria-label',
      state === 'back' ? 'Back' : (state === 'close' ? 'Close menu' : 'Menu'));
    if (btnLabel) btnLabel.textContent = state === 'close' ? 'Close' : 'Menu';
  }

  /* ---------- scroll lock ---------- */
  function lockScroll() {
    scrollY = window.scrollY || 0;
    document.body.style.position = 'fixed';
    document.body.style.top = -scrollY + 'px';
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
  }
  function unlockScroll() {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    window.scrollTo(0, scrollY);
  }

  /* ---------- drawer (tablet / mobile) ---------- */
  function openDrawer() {
    if (drawerOpen) return;
    drawerOpen = true;
    syncReveal();                      /* mobile: the bar must be up before
                                          maxHeight() measures its rect */
    shell.classList.add(CLS.open);
    if (scrim) { scrim.hidden = false; void scrim.offsetWidth; scrim.classList.add(CLS.open); }
    lockScroll();
    trapFocus(true);
    /* tablet opens on the first menu so the left column is never blank;
       mobile opens on the link list */
    if (mode() === 'tablet' && items.length) setPanel(items[0].getAttribute('data-nav-panel'));
    else setPanel(null);
  }

  function closeDrawer() {
    if (!drawerOpen) return;
    drawerOpen = false;
    shell.classList.remove(CLS.open);
    if (scrim) { scrim.classList.remove(CLS.open); scrim.hidden = true; }
    unlockScroll();
    syncReveal();                      /* scrollY is real again */
    trapFocus(false);
    setPanel(null);
  }

  /* ---------- focus trap ---------- */
  var trapHandler = null;
  function trapFocus(on) {
    if (trapHandler) { document.removeEventListener('keydown', trapHandler); trapHandler = null; }
    if (!on) return;
    trapHandler = function (e) {
      if (e.key !== 'Tab') return;
      var f = all('a[href],button:not([disabled])', shell).filter(function (n) {
        return n.getClientRects().length > 0;
      });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trapHandler);
  }

  /* ---------- wiring ---------- */
  if (menuBtn) {
    menuBtn.addEventListener('click', function (e) {
      e.preventDefault();                /* the toggle is an <a href="#"> in Webflow */
      if (mode() === 'mobile' && drawerOpen && activePanel) { setPanel(null); return; }  /* back */
      drawerOpen ? closeDrawer() : openDrawer();
    });
  }

  /* ---------- the heads ----------
     Every head is an <a> in Webflow. Since v1.10.0 the Designer can give one a
     page: hover still opens its panel, but a click follows the href instead
     of toggling. A head left on href="#" has nowhere to go, so it keeps the
     old toggle. Read live rather than cached, so a link set after boot counts. */
  function hasPage(ctrl) {
    var href = ctrl.getAttribute('href');
    return !!href && href !== '#';
  }

  /* The first link of a panel, for the keyboard path. preventScroll: the
     panel sits in a clipped surface whose height is mid-animation, and a
     plain focus() would scroll that surface to the link before the open has
     made room for it. */
  function focusInto(key) {
    var p = panelByKey(key);
    if (!p) return;
    var f = all('a[href],button:not([disabled])', p).filter(function (n) {
      return n.getClientRects().length > 0;
    });
    if (f.length) f[0].focus({ preventScroll: true });
  }

  var heads = {};                      /* panel key -> its head, for Escape */

  items.forEach(function (li) {
    var key  = li.getAttribute('data-nav-panel');
    var ctrl = el(hook('link'), li);

    li.addEventListener('mouseenter', function () {
      if (mode() !== 'desktop') return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { setPanel(key); }, HOVER_IN);
    });

    if (!ctrl) return;
    heads[key] = ctrl;

    /* What pressed the head. Safari never puts pointerType on the click
       event, so it is caught on the way in and cleared on the way out; a
       keyboard click sends no pointerdown and reads as ''. */
    var press = '';
    ctrl.addEventListener('pointerdown', function (e) { press = e.pointerType || ''; });

    ctrl.addEventListener('click', function (e) {
      var from = press;
      press = '';
      clearTimeout(hoverTimer);

      /* tablet: switch the rail selection. mobile: drill into the sub-screen.
         Neither has a hover, so the tap has to be the panel's opener and the
         head's own page is out of reach here — NOTES § 29.3. */
      if (mode() !== 'desktop') { e.preventDefault(); setPanel(key); return; }

      /* no page: the head is the toggle it always was */
      if (!hasPage(ctrl)) {
        e.preventDefault();
        activePanel === key ? clearPanel() : setPanel(key);
        return;
      }

      /* Desktop width on a touch screen — an iPad Pro in landscape. A finger
         cannot hover, so the first tap opens the panel and a second tap on
         the head that is already open follows the link. */
      if (from === 'touch' && activePanel !== key) { e.preventDefault(); setPanel(key); return; }

      /* mouse, pen or keyboard on a head with a page: the browser takes it.
         No preventDefault, so Cmd/Ctrl-click and middle-click still open a
         new tab. */
    });

    /* Enter on an <a> is navigation now, so the keyboard needs its own way
       into the panel: ArrowDown (the menubar convention) or Space (what the
       head answered to as a <button>) opens it and moves focus to its first
       link. Escape, further down, closes it and hands focus back. */
    ctrl.addEventListener('keydown', function (e) {
      press = '';
      if (e.key !== 'ArrowDown' && e.key !== ' ' && e.key !== 'Spacebar') return;
      if (mode() !== 'desktop' && !drawerOpen) return;   /* a head tabbed into
                                          inside the closed drawer stays inert */
      e.preventDefault();              /* Space would scroll the page */
      clearTimeout(hoverTimer);
      setPanel(key);
      if (mode() === 'desktop') focusInto(key);
    });
  });

  /* ---------- hovering off the heads ----------
     Landing anywhere in the bar that is NOT a panel head is a decision to
     leave the mega-menu, so the open panel has to go with it. Both paths below
     share hoverTimer with the open path, so a pointer merely PASSING over one
     on its way to the next head cancels the close — the surface only collapses
     if it actually comes to rest. HOVER_OUT, not HOVER_IN: this is the same
     grace period the shell's own mouseleave already closes on. */
  function hoverClose() {
    if (mode() !== 'desktop') return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(clearPanel, HOVER_OUT);
  }

  /* A head that owns no panel — Pricing. `items` is filtered to
     [data-nav-panel], so these never got a hover binding at all. */
  all(hook('item') + ':not([data-nav-panel])', nav).forEach(function (li) {
    li.addEventListener('mouseenter', hoverClose);
  });

  /* Everything in the bar pill — the logo, Login, Book a Demo, the Menu
     button, the dead space between them. The heads live in .nv-body; desktop
     only LIFTS them into the bar's row visually, so nothing under .nv-bar is
     ever a panel head and this needs no exclusion. mouseover rather than
     mouseenter, so it fires again on every crossing INSIDE the bar and not
     just on the one entry into it. */
  if (bar) bar.addEventListener('mouseover', hoverClose);

  /* Leaving the mega-menu altogether. Bound to the shell, NOT the root: the
     root is the fixed full-width strip (left:0; right:0) and the shell is the
     container-capped box the pill and the panel surface actually fill. A
     pointer exiting the panel sideways lands in the root's gutter and never
     leaves the root — only an exit below it did — so the panel stayed open
     on a horizontal exit. The shell's box is the panel's box, in both axes. */
  shell.addEventListener('mouseleave', function () {
    if (mode() !== 'desktop') return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(clearPanel, HOVER_OUT);
  });

  /* The keyboard's way of leaving: Tab off the panel's last link onto the
     page. Only a move to a real element counts — relatedTarget is null when
     the window blurs or a non-focusable spot is clicked, and neither should
     close a panel a mouse is still resting on (the document click below
     handles the second case on its own). */
  shell.addEventListener('focusout', function (e) {
    if (mode() !== 'desktop' || !activePanel) return;
    if (e.relatedTarget && !shell.contains(e.relatedTarget)) clearPanel();
  });

  if (scrim) scrim.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (drawerOpen) {
      if (mode() === 'mobile' && activePanel) { setPanel(null); return; }
      closeDrawer();
      if (menuBtn) menuBtn.focus();
    } else if (activePanel) {
      /* Focus that was inside the panel goes back to the head that opened it
         rather than dropping to <body> when the panel hides. */
      var head   = heads[activePanel];
      var inside = nav.contains(document.activeElement);
      clearPanel();
      if (inside && head) head.focus();
    }
  });

  body.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var a = e.target.closest('a[href]');
    if (!a || !drawerOpen) return;
    /* A panel head is an <a> too — href="#" or, since v1.10.0, a real page.
       Below desktop a tap on one drills into its panel (its click handler
       prevents the navigation), so it must not also close the drawer. The
       compound selector matches only an item that owns a panel, so Pricing
       (an item with no panel) and every in-panel link still close. */
    if (a.closest(hook('item') + '[data-nav-panel]')) return;
    closeDrawer();
  });

  document.addEventListener('click', function (e) {
    if (mode() === 'desktop' && activePanel && !nav.contains(e.target)) clearPanel();
  });

  /* ---------- breakpoint / resize ---------- */
  var lastMode = mode();
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var m = mode();
      if (m !== lastMode) {
        lastMode = m;
        drawerOpen = false;
        shell.classList.remove(CLS.open);
        if (scrim) { scrim.classList.remove(CLS.open); scrim.hidden = true; }
        unlockScroll();
        trapFocus(false);
        setPanel(null, true);          /* instant: the swap is about to be
                                          restyled out from under itself */
      } else {
        applyHeight();                 /* content or viewport reflowed */
      }
      revealAt = revealHyst = null;    /* --nv-reveal-at is a vh */
      syncReveal();
      syncButton();
    }, RESIZE_MS);
  });

  /* keeps the drawer honest when the mobile URL bar slides away */
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      if (drawerOpen || activePanel) applyHeight();
    });
  }

  /* ---------- mobile reveal ----------
     Below 768 the bar lives at the BOTTOM of the viewport, and nav.css parks it
     off-screen (section 7). It slides in once the page has been scrolled past
     --nv-reveal-at, and slides back out above it.

     No breakpoint check here on purpose. The class is toggled at every width
     and only the mobile block styles it, so crossing 768 in either direction
     cannot strand the bar in a state the new tier disagrees with, and there is
     no extra listener to keep in sync.

     The drawer is a hard override. lockScroll() pins <body> and window.scrollY
     reads 0 for as long as the menu is open, so without that guard opening the
     drawer would compute "top of page" and slide the bar — and the drawer
     hanging off it — straight back off the screen. */
  var revealed   = false;
  var revealAt   = null;   /* px; resolved lazily, cleared on resize because */
  var revealHyst = null;   /* --nv-reveal-at is a vh and the viewport moves   */

  function setRevealed(on) {
    if (on === revealed) return;
    revealed = on;
    nav.classList.toggle(CLS.revealed, on);
  }

  function syncReveal() {
    if (drawerOpen) { setRevealed(true); return; }
    if (revealAt   === null) revealAt   = cssPx('--nv-reveal-at', window.innerHeight / 2);
    if (revealHyst === null) revealHyst = cssPx('--nv-reveal-hyst', 40);
    /* Hysteresis: once it is up, the bar does not leave until the page is
       --nv-reveal-hyst further back up than the point that summoned it, so a
       scroll that stops dead on the line cannot flutter it in and out. Both
       numbers are cached — this runs inside the scroll rAF, and reading a
       custom property there would force a style resolve every frame. */
    setRevealed((window.scrollY || 0) >= (revealed ? revealAt - revealHyst : revealAt));
  }

  /* ---------- scrolled-state hook ---------- */
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      nav.classList.toggle(CLS.scrolled, (window.scrollY || 0) > 8);
      syncReveal();
      ticking = false;
    });
  }, { passive: true });

  /* ---------- boot ----------
     Hide every panel from the script rather than trusting the markup, so a
     Webflow build does not have to carry a `hidden` attribute on each one. */
  panels.forEach(function (p) { p.hidden = true; });
  syncButton();

  /* The first reveal state without the slide. A refresh can restore a mid-page
     scroll position, and the bar climbing into view on every reload reads as a
     glitch rather than as an arrival. */
  (function () {
    var prev = nav.style.transition;
    nav.style.transition = 'none';
    syncReveal();
    void nav.offsetWidth;              /* commit it before the transition is
                                          handed back, or it animates anyway */
    nav.style.transition = prev;
  })();

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(applyHeight);
});
