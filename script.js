/* ==========================================================================
   Mohammed R. Awad — Portfolio
   Vanilla ES6+: DOM APIs, IntersectionObserver, no dependencies.

   Contents
     0. Shared helpers and the two loops     9. Reveal on scroll
     1. Language, theme                     10. Work: the carousel
     2. Opening sequence                    11. Counters and the Gaza clock
     3. Split headings, scrubbed text       12. Work: the project viewer
     4. Scroll-linked chrome and the cover  13. Certificate viewer and preview
     5. Marquees                            14. Contact form
     6. Pointer: ring, depth, light         15. Footer year
     7. Magnetic buttons
     8. Typing effect, menu, active link    16. The language switch

   Everything decorative is an enhancement: it is skipped under
   prefers-reduced-motion and on touch where it needs a pointer, and the page
   reads the same with this file missing (see the .js notes in style.css).
   ========================================================================== */
"use strict";

/* --------------------------------------------------------------------------
   0. Shared helpers and the two loops
   -------------------------------------------------------------------------- */
const rootEl = document.documentElement;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const hasObserver = "IntersectionObserver" in window;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const lerp = (from, to, amount) => from + (to - from) * amount;

/* Frame loop — for things that ease toward a target (the pointer ring, the
   cover's depth, the marquees). A task returns true while it still has work;
   when none does, the loop stops, and wake() starts it again. */
const frameTasks = new Set();
let frameId = 0;
let lastFrame = 0;
const runFrame = (now) => {
  frameId = 0;
  const elapsed = lastFrame ? Math.min(50, now - lastFrame) : 16.7;
  lastFrame = now;
  let busy = false;
  frameTasks.forEach((task) => {
    if (task(elapsed) === true) busy = true;
  });
  if (busy) frameId = requestAnimationFrame(runFrame);
  else lastFrame = 0;
};
const wake = () => {
  if (!frameId) frameId = requestAnimationFrame(runFrame);
};

// Safari before 14 has only the old MediaQueryList.addListener.
const onMediaChange = (query, handler) =>
  typeof query.addEventListener === "function" ? query.addEventListener("change", handler) : query.addListener(handler);

/* Scroll loop — one passive listener, the work deferred to the next frame. */
const scrollTasks = [];
let scrollQueued = false;
const runScroll = () => {
  scrollQueued = false;
  const y = window.scrollY;
  const viewport = window.innerHeight;
  scrollTasks.forEach((task) => task(y, viewport));
};
const queueScroll = () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(runScroll);
};
window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("resize", queueScroll);

/* --------------------------------------------------------------------------
   1. Language — the page is written in English and i18n.js carries the
      Arabic. For an Arabic visitor the <head> script already turned the page
      right-to-left before first paint, and hid it so English never flashes;
      the Arabic goes in here, before anything below splits text into words.
      Each section that renders text of its own adds a hook to langHooks,
      run whenever the language changes (§16).
   -------------------------------------------------------------------------- */
const I18N = window.I18N;
const t = (key, vars) => I18N.t(key, vars);
let lang = rootEl.lang === "ar" ? "ar" : "en";
const langHooks = [];

// The English of everything translatable, read once as it was written.
const i18nNodes = [...document.querySelectorAll("[data-i18n], [data-i18n-attr]")].map((el) => ({
  el,
  key: el.dataset.i18n || null,
  html: el.dataset.i18n ? el.innerHTML : null,
  attrs: (el.dataset.i18nAttr || "").split(",").filter(Boolean).map((pair) => {
    const [name, key] = pair.split(":").map((part) => part.trim());
    return { name, key, en: el.getAttribute(name) };
  }),
}));

const translatePage = (next) => {
  i18nNodes.forEach(({ el, key, html, attrs }) => {
    if (key) {
      const value = next === "ar" ? I18N.ar[key] : html;
      if (value !== undefined) el.innerHTML = value;
    }
    attrs.forEach(({ name, key: attrKey, en }) => {
      const value = next === "ar" ? I18N.ar[attrKey] : en;
      if (value !== undefined && value !== null) el.setAttribute(name, value);
    });
  });
  document.title = t("title");
};

// The switch names the language it leads to, in that language.
const langToggle = document.getElementById("lang-toggle");
const syncLangToggle = () => {
  const other = lang === "ar" ? "en" : "ar";
  langToggle.lang = other;
  langToggle.textContent = other === "ar" ? "العربية" : "English";
};

const setLang = (next) => {
  lang = next;
  rootEl.lang = next;
  rootEl.dir = next === "ar" ? "rtl" : "ltr";
  translatePage(next);
  syncLangToggle();
  langHooks.forEach((hook) => hook(next));
};

if (lang === "ar") translatePage("ar");
syncLangToggle();
rootEl.classList.remove("i18n-pending");

/* --------------------------------------------------------------------------
   1b. Theme toggle — the inline script in <head> already resolved the theme
      before first paint, so this only mirrors it in the UI and handles clicks.
      An explicit click is persisted; merely following the OS setting is not.
   -------------------------------------------------------------------------- */
const themeToggle = document.getElementById("theme-toggle");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const lightMedia = window.matchMedia("(prefers-color-scheme: light)");

let currentTheme = rootEl.dataset.theme === "light" ? "light" : "dark";

// Reflect a theme in the DOM and on the toggle, without writing to storage.
const syncTheme = (theme) => {
  currentTheme = theme;
  rootEl.dataset.theme = theme;
  const toLight = theme === "dark";
  // The label names the action ("Switch to light theme"), so the button carries
  // no pressed state as well: the two together would contradict each other.
  themeToggle.setAttribute("aria-label", t(toLight ? "theme.toLight" : "theme.toDark"));
  // Tint the mobile browser chrome to match. Read --bg back off the root so the
  // palette stays owned by the stylesheet rather than duplicated here.
  themeColorMeta.content = getComputedStyle(rootEl).getPropertyValue("--bg").trim();
};

const applyTheme = (theme) => {
  syncTheme(theme);
  try {
    localStorage.setItem("preferred-theme", theme);
  } catch {
    /* storage unavailable (private mode) — the variable still holds it */
  }
};

const storedTheme = () => {
  try {
    return localStorage.getItem("preferred-theme");
  } catch {
    return null; /* storage unavailable */
  }
};

syncTheme(currentTheme); // label the toggle to match what <head> already painted
langHooks.push(() => syncTheme(currentTheme));

themeToggle.addEventListener("click", () => {
  const next = currentTheme === "dark" ? "light" : "dark";

  // Where the browser can snapshot the page, the new palette opens as a circle
  // from the toggle. Everywhere else it simply changes.
  if (prefersReducedMotion || typeof document.startViewTransition !== "function") {
    applyTheme(next);
    return;
  }
  const box = themeToggle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  // Colour transitions would be caught mid-fade by the snapshot.
  rootEl.classList.add("theme-switching");
  const transition = document.startViewTransition(() => applyTheme(next));
  transition.ready
    .then(() => {
      rootEl.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    })
    .catch(() => { /* transition skipped — the theme is applied either way */ });
  transition.finished.finally(() => rootEl.classList.remove("theme-switching"));
});

// No explicit choice saved? Keep following the OS as the visitor changes it.
onMediaChange(lightMedia, (e) => {
  const saved = storedTheme();
  if (saved !== "light" && saved !== "dark") syncTheme(e.matches ? "light" : "dark");
});

/* --------------------------------------------------------------------------
   2. Opening sequence — once per tab session (the <head> script decided, and
      set .intro-pending before first paint). A counter runs while the portrait
      loads, then the panel wipes away and the cover assembles: dropping
      .intro-pending is what releases every hero animation in style.css.
   -------------------------------------------------------------------------- */
const hero = document.getElementById("home");
const heroStage = document.getElementById("hero-stage");

// PORTFOLIO, one masked letter at a time.
// English only: Arabic letters must stay joined, so the Arabic word rises whole.
const splitHeroLetters = () => {
  document.querySelectorAll(".hero-word-line").forEach((layer) => {
    let index = 0;
    layer.querySelectorAll(".hw").forEach((half) => {
      const letters = [...half.textContent];
      half.textContent = "";
      letters.forEach((letter) => {
        const mask = document.createElement("span");
        mask.className = "ch-w";
        const glyph = document.createElement("span");
        glyph.className = "ch";
        glyph.style.setProperty("--i", index++);
        glyph.textContent = letter;
        mask.append(glyph);
        half.append(mask);
      });
    });
  });
};

if (rootEl.classList.contains("intro-pending")) {
  try {
    sessionStorage.setItem("intro-seen", "1");
  } catch {
    /* storage unavailable — it will simply play again next load */
  }
  if (lang === "en") splitHeroLetters();

  const intro = document.createElement("div");
  intro.className = "intro";
  intro.setAttribute("aria-hidden", "true");
  intro.innerHTML = `
    <div class="intro-top"><span>${t("intro.name")}</span><span>${t("intro.label", { year: new Date().getFullYear() })}</span></div>
    <div class="intro-count"><span>0</span><small>${t("intro.place")}</small></div>
    <div class="intro-bar"><i></i></div>`;
  document.body.append(intro);

  const counter = intro.querySelector(".intro-count span");
  const portrait = document.querySelector(".hero-photo");
  const portraitReady = () => !portrait || (portrait.complete && portrait.naturalWidth > 0);
  const RUN = 1350;      // the count itself
  const PATIENCE = 3200; // how long it will hold at 94 for a slow portrait
  const startedAt = performance.now();

  const count = (now) => {
    const elapsed = now - startedAt;
    let progress = 1 - Math.pow(1 - clamp(elapsed / RUN, 0, 1), 3);
    if (!portraitReady() && elapsed < PATIENCE) progress = Math.min(progress, 0.94);
    counter.textContent = String(Math.round(progress * 100));
    intro.style.setProperty("--p", progress.toFixed(3));
    if (progress < 1) {
      requestAnimationFrame(count);
      return;
    }
    setTimeout(() => {
      intro.classList.add("is-leaving");
      rootEl.classList.remove("intro-pending");
      setTimeout(() => intro.remove(), 1150);
    }, 180);
  };
  requestAnimationFrame(count);
}

/* --------------------------------------------------------------------------
   3. Split headings and scrubbed text
      Words are wrapped where they stand, so nested markup (<em>, <strong>)
      and the spaces between words — which is what a screen reader reads —
      are left exactly as written.
   -------------------------------------------------------------------------- */
const wrapWords = (el, makeWord) => {
  const words = [];
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName !== "BR") walk(child);
        return;
      }
      if (child.nodeType !== Node.TEXT_NODE) return;
      const pieces = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (!part.trim()) {
          pieces.append(" ");
          return;
        }
        const word = makeWord(part, words.length);
        words.push(word.inner);
        pieces.append(word.outer);
      });
      child.replaceWith(pieces);
    });
  };
  walk(el);
  return words;
};

// Section titles: each word rises out of its own mask when the title arrives.
const splitHeadings = [...document.querySelectorAll("[data-split]")];
const splitting = !prefersReducedMotion && hasObserver;
const splitHeading = (heading) =>
  wrapWords(heading, (text, index) => {
    const mask = document.createElement("span");
    mask.className = "w";
    const inner = document.createElement("span");
    inner.className = "wi";
    inner.style.setProperty("--i", index);
    inner.textContent = text;
    mask.append(inner);
    return { outer: mask, inner };
  });
if (splitting) splitHeadings.forEach(splitHeading);

// A new language arrives as plain text: split it again, and let the titles
// on screen rise once more.
langHooks.push(() => {
  if (!splitting) return;
  splitHeadings.forEach((heading) => {
    splitHeading(heading);
    if (!heading.classList.contains("is-visible")) return;
    const box = heading.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) return;
    heading.classList.remove("is-visible");
    void heading.offsetWidth; // restart the transition
    heading.classList.add("is-visible");
  });
});

// The About statement: words light up as the paragraph is scrolled through.
if (!prefersReducedMotion) {
  document.querySelectorAll("[data-scrub]").forEach((paragraph) => {
    let words = [];
    let lit = -1;
    const wrap = () => {
      words = wrapWords(paragraph, (text) => {
        const span = document.createElement("span");
        span.className = "sw";
        span.textContent = text;
        return { outer: span, inner: span };
      });
      lit = -1;
    };
    wrap();
    rootEl.classList.add("scrub-ready");
    langHooks.push(() => {
      wrap();
      queueScroll();
    });
    // A jump to #about (the nav, the cover's arrow, a deep link) can land with
    // the statement low on a short screen, its last line still dim: after a
    // jump, show all of it until it has left the screen. A link to the hash
    // already in the address fires no hashchange, hence the click as well.
    let jump = location.hash === "#about" ? 1 : 0; // 1 on the way, 2 arrived
    window.addEventListener("hashchange", () => {
      if (location.hash === "#about") jump = jump || 1;
      else if (jump === 1) jump = 0; // left for elsewhere before arriving
    });
    document.addEventListener("click", (e) => {
      const link = e.target instanceof Element ? e.target.closest('a[href="#about"]') : null;
      if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      jump = jump || 1;
    });
    scrollTasks.push((y, viewport) => {
      const box = paragraph.getBoundingClientRect();
      if (box.bottom < -200 || box.top > viewport + 200) {
        if (jump === 2) jump = 0;
        return;
      }
      if (jump) jump = 2;
      // Scrolled into view, words light just behind the screen's lower edge,
      // never more than a tenth of the screen behind it.
      const progress = jump ? 1 : clamp((viewport - box.top) / (box.height + viewport * 0.1), 0, 1);
      const count = Math.round(progress * words.length * 1.04);
      if (count === lit) return;
      lit = count;
      words.forEach((word, index) => word.classList.toggle("is-lit", index < count));
    });
  });
}

/* --------------------------------------------------------------------------
   4. Scroll-linked chrome and the cover
   -------------------------------------------------------------------------- */
const nav = document.getElementById("nav");
const mainEl = document.getElementById("main");
const backToTop = document.getElementById("back-to-top");
backToTop.hidden = false; // JS is running, so the button can exist

let menuOpen = false;

scrollTasks.push((y, viewport) => {
  nav.classList.toggle("is-scrolled", y > 24);
  const scrollable = rootEl.scrollHeight - viewport;
  nav.style.setProperty("--scroll", scrollable > 0 ? clamp(y / scrollable, 0, 1).toFixed(4) : "0");

  const showTop = y > viewport * 0.8;
  backToTop.classList.toggle("is-shown", showTop);
  // The class only drives the fade. inert is what actually keeps the faded-out
  // button out of the tab order and out of hit-testing, with no dependence on
  // a transition having finished.
  backToTop.inert = !showTop || menuOpen;
});

const toTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
backToTop.addEventListener("click", () => {
  toTop();
  // The button turns inert once the page is back at the top, which would drop
  // the keyboard's place to <body>; land it on the logo, as the footer link does.
  document.querySelector(".nav-logo").focus({ preventScroll: true });
});

// Every link to #home — the logo, "Home" in the menu, "Back to top" in the
// footer — goes to the very top. The cover is pinned (below), so to the
// browser #home is always already on screen and a plain jump to it barely
// moves. A click meant for a new tab or window is left to the browser.
document.addEventListener("click", (e) => {
  const link = e.target instanceof Element ? e.target.closest('a[href="#home"]') : null;
  if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  toTop();
  if (location.hash !== "#home") history.pushState(null, "", "#home");
  // A followed #home link would also have moved the keyboard's place to the
  // top; preventDefault() cancels that, so do it here for the footer's link.
  if (!link.closest(".nav")) document.querySelector(".nav-logo").focus({ preventScroll: true });
});

/* The cover is sticky: the rest of the page slides up over it while it sinks
   back (--hero-p, 0 → 1). A cover taller than the screen pins only once its
   lower edge has been reached, hence the negative --hero-stick. */
const heroChrome = [hero.querySelector(".hero-meta"), hero.querySelector(".hero-footer")];
let heroHeight = hero.offsetHeight;
const measureHero = () => {
  // What the cover needs besides the portrait; style.css sizes the portrait
  // from it. Neither row depends on the portrait, so this cannot feed back.
  const chrome = heroChrome.reduce((sum, el) => sum + (el ? el.offsetHeight : 0), 0);
  hero.style.setProperty("--hero-chrome", `${chrome}px`);
  heroHeight = hero.offsetHeight;
  hero.style.setProperty("--hero-stick", `${Math.min(0, window.innerHeight - heroHeight)}px`);
  queueScroll();
};
if ("ResizeObserver" in window) new ResizeObserver(measureHero).observe(hero);
window.addEventListener("resize", measureHero);
measureHero();

scrollTasks.push((y) => {
  if (!prefersReducedMotion) {
    hero.style.setProperty("--hero-p", clamp(y / (heroHeight * 0.85), 0, 1).toFixed(3));
  }
  // Fully covered: its loops can rest.
  hero.classList.toggle("is-past", y > heroHeight + 4);
});

// A pinned cover is always "in view" as far as the browser is concerned, even
// with the sheet drawn over it — so Shift+Tab back into it would put focus on
// a button nobody can see. Scroll back until the sheet clears the cover.
hero.addEventListener("focusin", () => {
  const uncovered = Math.max(0, heroHeight - window.innerHeight);
  if (window.scrollY > uncovered + 1) {
    window.scrollTo({ top: uncovered, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }
});

/* --------------------------------------------------------------------------
   5. Marquees — a slow drift that leans into the scroll and turns with it.
      The row is cloned until it can loop without a seam.
   -------------------------------------------------------------------------- */
let scrollVelocity = 0;
let lastScrollY = window.scrollY;
scrollTasks.push((y) => {
  scrollVelocity = y - lastScrollY;
  lastScrollY = y;
  if (scrollVelocity) wake();
});

document.querySelectorAll("[data-marquee]").forEach((marquee) => {
  const track = marquee.querySelector(".marquee-track");
  const originals = [...track.children];
  const pace = parseFloat(marquee.dataset.speed || "1");
  let loopWidth = 0;
  let offset = 0;
  let direction = -1;
  let inView = !hasObserver;

  const build = () => {
    track.querySelectorAll("[data-clone]").forEach((clone) => clone.remove());
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const first = originals[0];
    const last = originals[originals.length - 1];
    loopWidth = last.offsetLeft + last.offsetWidth - first.offsetLeft + gap;
    if (!loopWidth) return;
    const copies = Math.ceil((marquee.clientWidth * 1.5) / loopWidth) + 1;
    for (let n = 0; n < copies; n++) {
      originals.forEach((item) => {
        const clone = item.cloneNode(true);
        clone.dataset.clone = "";
        track.append(clone);
      });
    }
  };
  build();
  // A font arriving changes every width in the row: Anton at first, the
  // Arabic face after a switch to Arabic.
  if (document.fonts?.ready) document.fonts.ready.then(build);
  document.fonts?.addEventListener?.("loadingdone", build);
  window.addEventListener("resize", build);
  langHooks.push(build);

  if (prefersReducedMotion) return; // a full, still row

  if (hasObserver) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
    }).observe(marquee);
  }

  frameTasks.add((elapsed) => {
    if (!inView || !loopWidth) return false;
    if (scrollVelocity > 0.5) direction = -1;
    else if (scrollVelocity < -0.5) direction = 1;
    const step = (0.55 * pace + Math.min(Math.abs(scrollVelocity), 60) * 0.3) * (elapsed / 16.7);
    offset += direction * step;
    if (offset <= -loopWidth) offset += loopWidth;
    if (offset > 0) offset -= loopWidth;
    track.style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0)`;
    return true;
  });
  wake();
});

// The scroll's push on the marquees fades out between scroll events.
frameTasks.add(() => {
  scrollVelocity *= 0.9;
  if (Math.abs(scrollVelocity) < 0.05) scrollVelocity = 0;
  return false;
});

/* --------------------------------------------------------------------------
   6. Pointer: the ring, the cover's depth, and its light
      Mouse and trackpad only. The system cursor is never hidden — the ring
      trails it and grows over things that can be used.
   -------------------------------------------------------------------------- */
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, seen: false };
const pointerEffects = finePointer && !prefersReducedMotion;

if (pointerEffects) {
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.seen = true;
    wake();
  }, { passive: true });

  // The ring.
  const ring = document.createElement("div");
  ring.className = "cursor";
  ring.setAttribute("aria-hidden", "true");
  const ringLabel = document.createElement("span");
  ringLabel.className = "cursor-label";
  ring.append(ringLabel);
  document.body.append(ring);

  const ringAt = { x: pointer.x, y: pointer.y };
  frameTasks.add(() => {
    if (!pointer.seen) return false;
    ringAt.x = lerp(ringAt.x, pointer.x, 0.22);
    ringAt.y = lerp(ringAt.y, pointer.y, 0.22);
    ring.style.setProperty("--x", `${ringAt.x.toFixed(1)}px`);
    ring.style.setProperty("--y", `${ringAt.y.toFixed(1)}px`);
    return Math.abs(ringAt.x - pointer.x) + Math.abs(ringAt.y - pointer.y) > 0.2;
  });

  // data-cursor="Drag" turns the ring into a labelled disc; "none" hides it.
  document.addEventListener("pointerover", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const text = target?.closest("[data-cursor]")?.dataset.cursor || "";
    const labelled = Boolean(text) && text !== "none";
    if (labelled) ringLabel.textContent = text;
    ring.classList.add("is-on");
    ring.classList.toggle("is-hidden", text === "none");
    ring.classList.toggle("is-label", labelled);
    ring.classList.toggle(
      "is-hover",
      !text && Boolean(target?.closest("a, button, summary, label, input, textarea"))
    );
  });
  rootEl.addEventListener("pointerleave", () => ring.classList.remove("is-on"));

  // The cover: the word drifts against the pointer, the portrait with it, and
  // a warm light follows behind.
  const depth = { x: 0, y: 0 };
  const light = { x: 50, y: 36 };
  frameTasks.add(() => {
    if (!pointer.seen || hero.classList.contains("is-past")) return false;
    const aimX = (pointer.x / window.innerWidth) * 2 - 1;
    const aimY = (pointer.y / window.innerHeight) * 2 - 1;
    depth.x = lerp(depth.x, aimX, 0.07);
    depth.y = lerp(depth.y, aimY, 0.07);
    light.x = lerp(light.x, (pointer.x / window.innerWidth) * 100, 0.06);
    light.y = lerp(light.y, (pointer.y / window.innerHeight) * 100, 0.06);
    heroStage.style.setProperty("--px", depth.x.toFixed(3));
    heroStage.style.setProperty("--py", depth.y.toFixed(3));
    hero.style.setProperty("--mx", `${light.x.toFixed(1)}%`);
    hero.style.setProperty("--my", `${light.y.toFixed(1)}%`);
    return Math.abs(depth.x - aimX) + Math.abs(depth.y - aimY) > 0.002;
  });
}

/* --------------------------------------------------------------------------
   7. Magnetic buttons — they lean toward the pointer, and a button's fill
      grows from the point where the pointer came in (or left).
   -------------------------------------------------------------------------- */
if (pointerEffects) {
  document.querySelectorAll("[data-magnetic]").forEach((el) => {
    let box = null;
    el.addEventListener("pointerenter", () => {
      box = el.getBoundingClientRect();
    });
    el.addEventListener("pointermove", (e) => {
      if (!box) return;
      el.style.setProperty("--tx", `${((e.clientX - box.left - box.width / 2) * 0.3).toFixed(1)}px`);
      el.style.setProperty("--ty", `${((e.clientY - box.top - box.height / 2) * 0.4).toFixed(1)}px`);
    });
    el.addEventListener("pointerleave", () => {
      box = null;
      el.style.removeProperty("--tx");
      el.style.removeProperty("--ty");
    });
  });
}

document.querySelectorAll(".btn").forEach((btn) => {
  const aim = (e) => {
    const box = btn.getBoundingClientRect();
    btn.style.setProperty("--bx", `${(e.clientX - box.left).toFixed(0)}px`);
    btn.style.setProperty("--by", `${(e.clientY - box.top).toFixed(0)}px`);
  };
  btn.addEventListener("pointerenter", aim);
  btn.addEventListener("pointerleave", aim);
});

/* --------------------------------------------------------------------------
   8. Typing effect, menu, active link
   -------------------------------------------------------------------------- */

// Typing effect — cycles through roles with type / pause / delete phases.
const typedEl = document.getElementById("typed");
const roles = () => t("hero.roles");

if (prefersReducedMotion) {
  typedEl.textContent = roles()[0];
  langHooks.push(() => { typedEl.textContent = roles()[0]; });
} else {
  let roleIndex = 0;
  let charIndex = 0;
  let deleting = false;
  let timer = 0;

  const tick = () => {
    // Nothing to type for while the curtain or the sheet covers the cover.
    if (hero.classList.contains("is-past") || rootEl.classList.contains("intro-pending")) {
      timer = setTimeout(tick, 600);
      return;
    }
    const list = roles();
    const word = list[roleIndex % list.length];
    charIndex += deleting ? -1 : 1;
    typedEl.textContent = word.slice(0, charIndex);

    let delay = deleting ? 45 : 90;
    if (!deleting && charIndex === word.length) {
      delay = 1800;                 // linger on the full word
      deleting = true;
    } else if (deleting && charIndex === 0) {
      deleting = false;
      roleIndex = (roleIndex + 1) % list.length;
      delay = 350;
    }
    timer = setTimeout(tick, delay);
  };
  tick();

  // A new language starts the roles over, in that language.
  langHooks.push(() => {
    clearTimeout(timer);
    roleIndex = 0;
    charIndex = 0;
    deleting = false;
    typedEl.textContent = "";
    timer = setTimeout(tick, 300);
  });
}

// Menu — a full-screen sheet on narrow screens.
const hamburger = document.getElementById("hamburger");
const navLinksList = document.getElementById("nav-links");
const navLinks = [...document.querySelectorAll(".nav-link")];
navLinks.forEach((link, index) => link.style.setProperty("--i", index));

const setMenu = (open) => {
  menuOpen = open;
  navLinksList.classList.toggle("is-open", open);
  hamburger.classList.toggle("is-open", open);
  hamburger.setAttribute("aria-expanded", String(open));
  hamburger.setAttribute("aria-label", t(open ? "menu.close" : "menu.open"));
  // The page behind is covered, so it must not scroll or take focus either.
  rootEl.classList.toggle("menu-open", open);
  mainEl.inert = open;
  queueScroll();
};

hamburger.addEventListener("click", () => setMenu(!menuOpen));
langHooks.push(() => hamburger.setAttribute("aria-label", t(menuOpen ? "menu.close" : "menu.open")));

// The links come before the button in the DOM, and the page behind is inert,
// so a Tab from the open menu's button would leave the page. Send it into the
// list instead. Shift+Tab and Escape behave as usual, so nothing is trapped.
hamburger.addEventListener("keydown", (e) => {
  if (e.key === "Tab" && !e.shiftKey && menuOpen) {
    e.preventDefault();
    navLinks[0].focus();
  }
});

// Close the menu when a link is chosen, Escape is pressed, or the screen
// grows past the point where the menu exists.
navLinksList.addEventListener("click", (e) => {
  if (e.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menuOpen) {
    setMenu(false);
    hamburger.focus();
  }
});
onMediaChange(window.matchMedia("(min-width: 901px)"), (e) => {
  if (e.matches && menuOpen) setMenu(false);
});

// Active-section highlighting. The cover is sticky — it never leaves the
// viewport — so "Home" is decided by scroll position and the observer only
// answers for the sections that follow it.
const linkFor = (id) => navLinks.find((a) => a.getAttribute("href") === `#${id}`);
let activeId = "home";

const setActive = (id) => {
  if (id === activeId) return;
  activeId = id;
  navLinks.forEach((a) => {
    a.classList.remove("is-active");
    a.removeAttribute("aria-current");
  });
  const activeLink = linkFor(id);
  activeLink?.classList.add("is-active");
  activeLink?.setAttribute("aria-current", "location");
};

const homeEnds = () => heroHeight - window.innerHeight * 0.45;

if (hasObserver) {
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && window.scrollY >= homeEnds()) setActive(entry.target.id);
    });
  }, { rootMargin: "-40% 0px -55% 0px" });

  document.querySelectorAll("main section[id]").forEach((section) => {
    if (section !== hero) sectionObserver.observe(section);
  });
}
scrollTasks.push((y) => {
  if (y < homeEnds()) setActive("home");
});

/* --------------------------------------------------------------------------
   9. Reveal on scroll — items that arrive together arrive in sequence
   -------------------------------------------------------------------------- */
if (hasObserver) {
  rootEl.classList.add("reveal-ready");
  const revealObserver = new IntersectionObserver((entries, observer) => {
    let order = 0;
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      if (order) {
        el.style.setProperty("--d", `${order * 80}ms`);
        // The delay is only for this entrance — not for whatever the element
        // transitions later.
        setTimeout(() => el.style.removeProperty("--d"), 1400);
      }
      order++;
      el.classList.add("is-visible");
      observer.unobserve(el); // reveal once, then stop watching
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });

  document.querySelectorAll(".reveal, [data-split]").forEach((el) => revealObserver.observe(el));
} else {
  splitHeadings.forEach((heading) => heading.classList.add("is-visible"));
}

/* --------------------------------------------------------------------------
   10. Work: the carousel — the projects, a list in the markup, become a
       curve of cards. Drag or swipe it, use the arrow keys or the buttons,
       or click a card at the side to bring it round; the card in front opens
       its project in the viewer (§12). It loops, and right to left it turns
       the other way.
   -------------------------------------------------------------------------- */
const works = document.getElementById("works");
const pad2 = (n) => String(n).padStart(2, "0");
const workItems = works
  ? [...works.querySelectorAll(".work")].map((li, index) => ({
      li,
      index,
      id: li.id,
      link: li.querySelector(".work-open"),
      cover: li.querySelector(".work-cover"),
      win: li.querySelector(".work-window"),
      name: li.querySelector(".work-name"),
      detail: li.querySelector(".work-detail"),
      info: li.querySelector(".work-info"),
      accent: li.dataset.accent || "",
    }))
  : [];
const workCount = workItems.length;
const wrapWork = (i) => ((i % workCount) + workCount) % workCount;
const workIndexOf = (id) => workItems.findIndex((item) => item.id === id);
// Filled in below; the viewer (§12) brings cards round and finds them with it.
const carousel = { jump: () => {}, focus: () => {}, current: () => 0 };
let viewerIsOpen = () => false;

if (works && workCount) {
  const stage = document.getElementById("works-stage");
  const track = document.getElementById("projects-grid");
  const progress = document.getElementById("works-progress");
  const nowEl = document.getElementById("works-now");
  const status = document.getElementById("works-status");
  // Right to left, the next card waits on the left.
  const facing = () => (rootEl.dir === "rtl" ? -1 : 1);

  works.classList.add("is-on");
  document.getElementById("works-total").textContent = pad2(workCount);
  progress.parentElement.style.setProperty("--n", workCount);

  let pos = 0;        // where the curve stands, in cards (fractional mid-turn)
  let target = 0;     // where it is heading
  let front = -1;     // the card in front
  let cardWidth = 300;
  let spacing = 260;  // pixels between the front card's centre and the next
  let drag = null;

  const markFront = (index) => {
    if (index === front) return;
    front = index;
    workItems.forEach((item) => {
      const on = item.index === index;
      item.li.classList.toggle("is-current", on);
      // One stop for Tab; the arrow keys move between the cards.
      item.link.tabIndex = on ? 0 : -1;
      if (on) item.li.dataset.cursor = t("cursor.open");
      else delete item.li.dataset.cursor;
    });
    nowEl.textContent = pad2(index + 1);
  };

  // Each card's place on the curve: in front it faces the reader; to the
  // sides it steps back and turns in, its outer edge nearer, and past the
  // second card it fades out (it is still there for a screen reader).
  const render = () => {
    const side = facing();
    workItems.forEach(({ li, index }) => {
      let offset = wrapWork(index - pos);
      if (offset > workCount / 2) offset -= workCount;
      const away = Math.abs(offset);
      const toward = Math.sign(offset) * side; // -1 left, 1 right
      const x = toward * spacing * (away <= 1 ? away : 1 + (away - 1) * 0.8);
      const z = -Math.min(away, 3) * cardWidth * 0.42;
      const turn = -toward * Math.min(away, 1.35) * 26;
      const opacity = clamp(2.65 - away, 0, 1);
      li.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${turn.toFixed(2)}deg)`;
      li.style.opacity = opacity.toFixed(3);
      li.style.zIndex = String(100 - Math.round(away * 10));
      li.style.pointerEvents = opacity < 0.2 ? "none" : "";
      li.style.setProperty("--shade", (Math.min(away, 1.6) * 0.32).toFixed(3));
    });
    progress.parentElement.style.setProperty("--p", (Math.min(wrapWork(pos), workCount - 1) / (workCount - 1)).toFixed(4));
    markFront(wrapWork(Math.round(pos)));
  };

  // Every card as tall as the tallest, and the stage as tall as they are.
  const measure = () => {
    works.style.removeProperty("--card-h");
    cardWidth = workItems[0].li.offsetWidth || cardWidth;
    spacing = cardWidth * (window.innerWidth <= 700 ? 1 : 1.08);
    const tallest = Math.max(...workItems.map(({ li }) => li.firstElementChild.offsetHeight));
    const top = parseFloat(getComputedStyle(workItems[0].li).top) || 0;
    works.style.setProperty("--card-h", `${tallest}px`);
    works.style.setProperty("--stage-h", `${Math.ceil(tallest + top * 2 + 24)}px`);
    render();
  };

  // The turn eases toward its target, and rests once it is there.
  frameTasks.add((elapsed) => {
    if (drag?.moving) return false; // the pointer is placing it
    const gap = target - pos;
    if (Math.abs(gap) < 0.0005) {
      if (pos !== target) {
        // Settled: fold the count back into one turn of the loop.
        pos = target = wrapWork(Math.round(target));
        render();
      }
      return false;
    }
    pos += gap * (1 - Math.exp(-elapsed / 90));
    render();
    return true;
  });
  const glide = () => {
    if (prefersReducedMotion) {
      pos = target = wrapWork(Math.round(target));
      render();
    } else wake();
  };

  // By a number of cards, or to one (the short way round).
  const go = (step) => {
    target = Math.round(target) + step;
    glide();
  };
  const goTo = (index) => {
    let step = wrapWork(index - Math.round(target));
    if (step > workCount / 2) step -= workCount;
    go(step);
  };
  const announce = () => {
    const index = wrapWork(Math.round(target));
    status.textContent = t("work.status", {
      n: index + 1,
      total: workCount,
      name: workItems[index].name.textContent.replace(/\s+/g, " ").trim(),
    });
  };
  const focusFront = () => {
    const index = wrapWork(Math.round(target));
    markFront(index);
    workItems[index].link.focus({ preventScroll: true });
  };

  Object.assign(carousel, {
    jump(index) {
      pos = target = index;
      render();
    },
    focus(index) {
      markFront(index);
      workItems[index].link.focus({ preventScroll: true });
    },
    current: () => wrapWork(Math.round(target)),
  });

  document.getElementById("works-prev").addEventListener("click", () => { go(-1); announce(); });
  document.getElementById("works-next").addEventListener("click", () => { go(1); announce(); });

  // A card at the side comes round; the one in front opens. From the keyboard
  // or a screen reader (a click without a pointer) any card opens at once.
  workItems.forEach((item) => {
    item.link.setAttribute("aria-haspopup", "dialog");
    item.cover.draggable = false;
    item.link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // a new tab opens it there (§12)
      e.preventDefault();
      if (e.detail === 0 || wrapWork(Math.round(target)) === item.index) {
        if (wrapWork(Math.round(target)) !== item.index) carousel.jump(item.index);
        openViewer(item.index);
      } else goTo(item.index);
    });
  });

  // Arrow keys follow the screen: right is the card on the right.
  track.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") go(e.key === "ArrowRight" ? facing() : -facing());
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(workCount - 1);
    else return;
    e.preventDefault();
    focusFront();
  });
  // The keyboard or a screen reader can land on a card at the side: bring it
  // round. (A click focuses a card too, but the click itself decides.)
  track.addEventListener("focusin", (e) => {
    let fromKeys = true;
    try {
      fromKeys = e.target.matches(":focus-visible");
    } catch { /* no :focus-visible: assume the keyboard */ }
    if (!fromKeys) return;
    const li = e.target.closest(".work");
    const index = li ? workItems.findIndex((item) => item.li === li) : -1;
    if (index >= 0 && index !== wrapWork(Math.round(target))) goTo(index);
  });

  // Dragging, with a fling. Touch scrolls the page up and down as ever
  // (touch-action: pan-y); only a sideways move turns the curve. The cards
  // are links, which a mouse would otherwise pick up and drag away.
  let swallowClick = false;
  stage.addEventListener("dragstart", (e) => e.preventDefault());
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || viewerIsOpen()) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos, lastX: e.clientX, lastTime: e.timeStamp, speed: 0, moving: false };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moving) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) {
        drag = null; // a scroll, not a turn
        return;
      }
      drag.moving = true;
      drag.from = pos;
      drag.x = e.clientX;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("is-dragging");
    }
    pos = target = drag.from - ((e.clientX - drag.x) / spacing) * facing();
    const dt = Math.max(1, e.timeStamp - drag.lastTime);
    drag.speed = lerp(drag.speed, (-(e.clientX - drag.lastX) / spacing) * facing() / dt, 0.4);
    drag.lastX = e.clientX;
    drag.lastTime = e.timeStamp;
    render();
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { moving, speed, lastTime } = drag;
    drag = null;
    if (!moving) return; // a tap: the click that follows does the work
    stage.classList.remove("is-dragging");
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    // A pointer that stopped before letting go throws nothing.
    const thrown = e.type === "pointerup" && !prefersReducedMotion && e.timeStamp - lastTime < 90;
    const fling = thrown ? clamp(speed * 220, -2.4, 2.4) : 0;
    target = Math.round(pos + fling);
    glide();
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  // Only the stage's own capture: a finger is captured to the card it touched
  // at first, and the card losing it to the stage bubbles up here as well.
  stage.addEventListener("lostpointercapture", (e) => {
    if (e.target === stage) release(e);
  });
  // The click at the end of a drag is not a choice.
  stage.addEventListener("click", (e) => {
    if (!swallowClick) return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = false;
  }, true);

  // A sideways swipe on a trackpad turns it too, and settles on a card.
  let wheelRest = 0;
  let wheelSum = 0;
  stage.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? spacing : 1;
    const by = ((e.deltaX * unit) / spacing) * facing();
    clearTimeout(wheelRest);
    if (prefersReducedMotion) {
      // No glide to follow the fingers: half a card's worth of swipe steps
      // one card, once a swipe.
      if (wheelSum !== null) {
        wheelSum += by;
        if (Math.abs(wheelSum) >= 0.5) {
          go(Math.sign(wheelSum));
          wheelSum = null;
        }
      }
      wheelRest = setTimeout(() => { wheelSum = 0; }, 160);
      return;
    }
    target += by;
    glide();
    wheelRest = setTimeout(() => {
      target = Math.round(target);
      glide();
    }, 160);
  }, { passive: false });

  // The pointer ring: "Drag" over the curve, "Open" over the card in front.
  const labelCursor = () => {
    stage.dataset.cursor = t("cursor.drag");
    if (front >= 0) workItems[front].li.dataset.cursor = t("cursor.open");
  };
  labelCursor();
  langHooks.push(() => {
    labelCursor();
    measure(); // the other language's titles wrap differently, and it turns the other way
  });

  // The covers are lazy, but the curve must not show an empty window as a
  // card comes round: fetch them all once the section is near.
  if (hasObserver) {
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      workItems.forEach(({ cover }) => { cover.loading = "eager"; });
    }, { rootMargin: "800px 0px" }).observe(works);
  }

  // Sizes follow the window, and the titles' wrapping follows the fonts.
  let resizeQueued = false;
  window.addEventListener("resize", () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      measure();
    });
  });
  document.fonts?.ready.then(measure);
  measure();
}

/* --------------------------------------------------------------------------
   11. Counters and the Gaza clock
   -------------------------------------------------------------------------- */

// Numbers count up once, as they come into view.
if (!prefersReducedMotion && hasObserver) {
  const numberFormat = new Intl.NumberFormat("en-US");
  const countObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      const el = entry.target;
      const end = Number(el.dataset.count);
      const startedAt = performance.now();
      const run = (now) => {
        const progress = clamp((now - startedAt) / 1500, 0, 1);
        el.textContent = numberFormat.format(Math.round(end * (1 - Math.pow(1 - progress, 4))));
        if (progress < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach((el) => countObserver.observe(el));
}

// Local time in Gaza — useful to anyone planning a call across time zones.
const clocks = [...document.querySelectorAll("[data-clock]")];
if (clocks.length) {
  try {
    const timeFormat = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Gaza",
    });
    // The "GMT+2" label needs timeZoneName: "shortOffset" (Safari 15.4+); without it, the time alone.
    let zoneFormat = null;
    try {
      zoneFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Gaza", timeZoneName: "shortOffset" });
    } catch { /* no offset label */ }
    const showTime = () => {
      const now = new Date();
      const time = timeFormat.format(now);
      const zone = zoneFormat?.formatToParts(now).find((part) => part.type === "timeZoneName")?.value || "";
      clocks.forEach((clock) => {
        clock.textContent = clock.hasAttribute("data-clock-zone") && zone ? `${time} · ${zone}` : time;
        clock.dateTime = now.toISOString();
      });
    };
    showTime();
    setInterval(showTime, 15000);
  } catch {
    // No time-zone data in this browser: say nothing rather than guess.
    clocks.forEach((clock) => {
      const holder = clock.closest(".js-only");
      if (holder) holder.hidden = true;
    });
  }
}

/* --------------------------------------------------------------------------
   12. Work: the project viewer — the card in front opens its project full
       screen. On the way in the project's color washes over the page from
       the card and settles into the viewer's ground, while the card's
       picture flies into the gallery; on the way out it all runs back into
       the card. The case study is moved in from the list and back again, so
       it stays the page's one translated copy; the gallery is the card's
       cover and the pictures under .work-shots. The address follows the
       project (#work-…), so Back closes the viewer and a link opens it.
   -------------------------------------------------------------------------- */
const viewer = document.getElementById("viewer");
let openViewer = () => {};

if (viewer && workCount && typeof viewer.showModal === "function") {
  const byId = (id) => document.getElementById(id);
  const bar = viewer.querySelector(".viewer-bar");
  const body = byId("viewer-body");
  const scroller = byId("viewer-scroll");
  const infoBox = byId("viewer-info");
  const title = byId("viewer-title");
  const frame = byId("viewer-frame");
  const stageImg = byId("viewer-img");
  const shotName = byId("viewer-shot-name");
  const shotNum = byId("viewer-shot-num");
  const caption = byId("viewer-caption");
  const thumbs = byId("viewer-thumbs");
  const nowEl = byId("viewer-now");
  byId("viewer-total").textContent = pad2(workCount);

  const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
  const animated = !prefersReducedMotion && typeof viewer.animate === "function";
  const facing = () => (rootEl.dir === "rtl" ? -1 : 1);
  const plain = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();

  let active = -1;     // the project shown; -1 while closed
  let shots = [];      // its pictures
  let shown = 0;       // the one on the stage
  let busy = false;    // a transition is running
  let closing = false;
  let landing = null; // a place on the page to go to once it has closed
  // Prev and Next change the project without moving focus: say which.
  const viewerStatus = byId("viewer-status");
  const say = (index) => {
    viewerStatus.textContent = t("work.status", {
      n: index + 1,
      total: workCount,
      name: workItems[index].name.textContent.replace(/\s+/g, " ").trim(),
    });
  };
  let pushed = false;  // the viewer added the history entry it is on
  let visit = 0;       // counts openings and closings, to spot a stale step
  viewerIsOpen = () => active >= 0;

  // The project's pictures: the card's cover, then the ones under .work-shots,
  // each as the page shows it now (the language's src and alt).
  const shotsOf = (item) => {
    const list = [{
      src: item.cover.getAttribute("src"),
      alt: item.cover.alt,
      name: item.cover.dataset.caption || "",
      phone: false,
    }];
    item.detail.querySelectorAll(".work-shots figure").forEach((figure) => {
      const img = figure.querySelector("img");
      list.push({
        src: img.getAttribute("src"),
        alt: img.alt,
        name: plain(figure.querySelector("figcaption")),
        phone: figure.closest(".work-shots").dataset.frame === "phone",
      });
    });
    return list;
  };

  const showShot = (index, instant = false) => {
    shown = clamp(index, 0, shots.length - 1);
    const shot = shots[shown];
    shotName.textContent = `${plain(workItems[active].name)} · ${shot.name}`;
    shotNum.textContent = shots.length > 1 ? `${pad2(shown + 1)} / ${pad2(shots.length)}` : "";
    caption.textContent = shot.alt;
    [...thumbs.children].forEach((button, i) => button.setAttribute("aria-current", String(i === shown)));
    const place = () => {
      frame.classList.toggle("is-phone", shot.phone);
      stageImg.alt = shot.alt;
      stageImg.src = shot.src;
      stageImg.classList.remove("is-loading");
    };
    if (instant) {
      place();
      return;
    }
    // The next picture is decoded first, then swapped in under a short fade.
    stageImg.classList.add("is-loading");
    const next = new Image();
    next.src = shot.src;
    const ready = typeof next.decode === "function" ? next.decode().catch(() => {}) : Promise.resolve();
    Promise.all([ready, new Promise((resolve) => setTimeout(resolve, 160))]).then(() => {
      if (shots[shown] === shot) place();
    });
  };

  const buildThumbs = () => {
    thumbs.replaceChildren(...(shots.length > 1 ? shots : []).map((shot, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = shot.phone ? "viewer-thumb is-phone" : "viewer-thumb";
      const img = new Image();
      img.alt = "";
      img.decoding = "async";
      img.src = shot.src;
      const label = document.createElement("span");
      label.textContent = shot.name;
      button.append(img, label);
      button.addEventListener("click", () => {
        showShot(index);
        button.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
      return button;
    }));
  };

  // The case study goes back where it came from, without the viewer's title.
  const putBack = () => {
    if (active < 0) return;
    infoBox.prepend(title);
    workItems[active].detail.prepend(workItems[active].info);
  };

  const fill = (index) => {
    putBack();
    const item = workItems[index];
    active = index;
    title.innerHTML = item.name.innerHTML;
    infoBox.append(item.info);
    const label = item.info.querySelector(".project-label");
    if (label) label.after(title);
    else item.info.prepend(title);
    shots = shotsOf(item);
    buildThumbs();
    showShot(0, true);
    nowEl.textContent = pad2(index + 1);
    viewer.style.setProperty("--wash", item.accent || "var(--accent-strong)");
    scroller.scrollTop = 0;
  };

  const addressOf = (index) => {
    const url = new URL(window.location.href);
    url.hash = index >= 0 ? workItems[index].id : "";
    return url.href.replace(/#$/, "");
  };

  // The layers of a transition, inside the dialog: the veil (the viewer's own
  // ground) under its content; over it a copy of the whole card, standing in
  // for the card while it flies; and over that the rush of lines.
  let standIn = null; // the card the copy stands in for, hidden meanwhile
  const layers = (item) => {
    const fx = document.createElement("div");
    fx.className = "viewer-fx";
    fx.setAttribute("aria-hidden", "true");
    const veil = document.createElement("i");
    veil.className = "viewer-veil";
    fx.append(veil);
    const card = item.li.querySelector(".work-card");
    const box = card.getBoundingClientRect();
    const size = { width: card.offsetWidth, height: card.offsetHeight };
    const copy = card.cloneNode(true);
    copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    copy.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
    copy.style.width = `${size.width}px`;
    copy.style.height = `${size.height}px`;
    copy.style.borderColor = getComputedStyle(card).borderColor;
    const portal = document.createElement("div");
    portal.className = "viewer-portal";
    portal.setAttribute("aria-hidden", "true");
    portal.inert = true;
    portal.append(copy);
    const warp = document.createElement("canvas");
    warp.className = "viewer-warp";
    warp.setAttribute("aria-hidden", "true");
    viewer.prepend(fx);
    viewer.append(portal, warp);
    card.classList.add("is-stand-in");
    standIn = card;
    return { veil, portal, copy, warp, box, size };
  };
  const clearLayers = () => {
    viewer.querySelectorAll(".viewer-fx, .viewer-portal, .viewer-warp").forEach((el) => el.remove());
    standIn?.classList.remove("is-stand-in");
    standIn = null;
  };
  const settle = (animations) => Promise.all(animations.map((a) => a.finished.catch(() => {})));

  // The copy of the card (at the card's own layout size) set down on the
  // card, grown until it fills the screen, and carried on past the camera.
  const onCard = (box, size) =>
    `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px) scale(${(box.width / size.width).toFixed(4)})`;
  const filling = (size, more = 1) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.max(w / size.width, h / size.height) * more;
    return `translate(${((w - size.width * scale) / 2).toFixed(1)}px, ${((h - size.height * scale) / 2).toFixed(1)}px) scale(${scale.toFixed(4)})`;
  };
  const middleOf = (box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

  // The section the camera flies into, zoomed about the card.
  const scene = works.closest("section") || works;
  const sceneOrigin = (box) => {
    const at = scene.getBoundingClientRect();
    const { x, y } = middleOf(box);
    return `${(x - at.left).toFixed(1)}px ${(y - at.top).toFixed(1)}px`;
  };

  // The rush of lines as the camera flies in (or backs out): thin streaks
  // from the point it heads for, longer the farther out they are. They keep
  // time with an animation of their own, so they slow, stop and end with the
  // rest of the transition.
  const rush = (warp, { from, accent, duration, inward = false }) => {
    const ctx = warp.getContext("2d");
    if (!ctx) return null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    warp.width = Math.round(w * dpr);
    warp.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    const count = w < 700 ? 64 : 110;
    const lines = Array.from({ length: count }, (_, i) => ({
      angle: ((i + Math.random() * 0.8) / count) * Math.PI * 2,
      speed: 0.9 + Math.random() * 1.3,
      start: Math.random(),
      width: 0.6 + Math.random() * 1.4,
      alpha: 0.35 + Math.random() * 0.55,
      stretch: 0.5 + Math.random(),
      color: accent && Math.random() < 0.28 ? accent : "#fff",
    }));
    const ramp = (a, b, x) => {
      const t = clamp((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const clock = warp.animate({ opacity: [1, 1] }, { duration, fill: "both" });
    const draw = () => {
      if (!warp.isConnected || clock.playState === "idle") return;
      const p = clamp((clock.currentTime || 0) / duration, 0, 1);
      ctx.clearRect(0, 0, w, h);
      const strength = ramp(0.04, 0.3, p) * (1 - ramp(0.6, 0.95, p));
      if (strength > 0.01) {
        // The point they rush from slides between the card and the middle.
        const k = inward ? 1 - ramp(0.3, 1, p) : ramp(0, 0.58, p);
        const x = from.x + (w / 2 - from.x) * k;
        const y = from.y + (h / 2 - from.y) * k;
        const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
        for (const line of lines) {
          const run = (p * line.speed + line.start) % 1;
          const r = reach * (0.1 + (inward ? 1 - run : run) * 0.95);
          const end = r * (1.18 + 0.55 * strength * line.stretch);
          const dx = Math.cos(line.angle);
          const dy = Math.sin(line.angle);
          ctx.globalAlpha = line.alpha * strength * ramp(0.08, 0.3, r / reach);
          ctx.strokeStyle = line.color;
          ctx.lineWidth = line.width;
          ctx.beginPath();
          ctx.moveTo(x + dx * r, y + dy * r);
          ctx.lineTo(x + dx * end, y + dy * end);
          ctx.stroke();
        }
      }
      if (clock.playState !== "finished") requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    return clock;
  };

  // The way in: the camera flies into the card. The whole card grows until it
  // fills the screen and on past it, the page rushes by, and behind the card
  // is the viewer.
  const enter = async (item) => {
    busy = true;
    const mine = visit;
    viewer.classList.add("is-animating");
    const { veil, portal, copy, warp, box, size } = layers(item);
    const origin = sceneOrigin(box);
    const IN = "cubic-bezier(0.6, 0, 0.15, 1)"; // gathers speed, then fills the screen
    const THROUGH = "cubic-bezier(0.3, 0, 0.6, 1)";
    const run = [
      scene.animate({ transform: ["none", "scale(1.4)"], transformOrigin: [origin, origin], opacity: [1, 0] },
        { duration: 640, easing: "cubic-bezier(0.55, 0, 0.6, 1)", fill: "both" }),
      portal.animate([
        { transform: onCard(box, size), opacity: 1, easing: IN },
        { transform: filling(size), opacity: 1, offset: 0.58, easing: THROUGH },
        { transform: filling(size, 1.35), opacity: 0 },
      ], { duration: 1050, fill: "both" }),
      copy.animate([
        { borderRadius: "20px", easing: IN },
        { borderRadius: "0px", offset: 0.58 },
        { borderRadius: "0px" },
      ], { duration: 1050, fill: "both" }),
      veil.animate({ opacity: [0, 1] }, { duration: 200, delay: 460, fill: "both" }),
      bar.animate({ opacity: [0, 1], transform: ["translateY(-0.6rem)", "none"] },
        { duration: 520, delay: 680, easing: EXPO, fill: "both" }),
      body.animate({ opacity: [0, 1], transform: ["scale(0.95)", "none"], transformOrigin: ["50% 0", "50% 0"] },
        { duration: 760, delay: 600, easing: EXPO, fill: "both" }),
    ];
    const lines = rush(warp, { from: middleOf(box), accent: item.accent, duration: 950 });
    if (lines) run.push(lines);
    await settle(run);
    if (mine !== visit) return; // closed on the way in; "close" tidied up
    clearLayers();
    viewer.classList.remove("is-animating");
    run.forEach((a) => a.cancel());
    busy = false;
  };

  // The way out: the camera backs out through the card, which shrinks back
  // into its place in the curve as the page comes back around it.
  const leave = async (item) => {
    busy = true;
    const { veil, portal, copy, warp, box, size } = layers(item);
    const onScreen = box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
    viewer.classList.add("is-animating");
    const run = [
      bar.animate({ opacity: [1, 0] }, { duration: 180, easing: "ease-in", fill: "both" }),
      body.animate({ opacity: [1, 0], transform: ["none", "scale(0.95)"], transformOrigin: ["50% 0", "50% 0"] },
        { duration: 240, easing: "ease-in", fill: "both" }),
    ];
    if (onScreen) {
      const origin = sceneOrigin(box);
      const BACK = "cubic-bezier(0.2, 0, 0.3, 1)";
      const HOME = "cubic-bezier(0.55, 0, 0.1, 1)"; // leaves the screen fast, settles in the curve
      run.push(
        portal.animate([
          { transform: filling(size, 1.35), opacity: 0, easing: BACK },
          { transform: filling(size), opacity: 1, offset: 0.3, easing: HOME },
          { transform: onCard(box, size), opacity: 1 },
        ], { duration: 880, fill: "both" }),
        copy.animate([
          { borderRadius: "0px" },
          { borderRadius: "0px", offset: 0.3, easing: HOME },
          { borderRadius: "20px" },
        ], { duration: 880, fill: "both" }),
        veil.animate({ opacity: [1, 1, 0, 0], offset: [0, 0.3, 0.34, 1] }, { duration: 880, fill: "both" }),
        scene.animate({ transform: ["scale(1.4)", "none"], transformOrigin: [origin, origin], opacity: [0, 1] },
          { duration: 580, delay: 300, easing: "cubic-bezier(0.2, 0, 0.1, 1)", fill: "both" }),
      );
      const lines = rush(warp, { from: middleOf(box), accent: item.accent, duration: 880, inward: true });
      if (lines) run.push(lines);
    } else {
      // Its card is off the screen: the viewer just fades off the page.
      portal.remove();
      warp.remove();
      run.push(veil.animate({ opacity: [1, 0] }, { duration: 320, delay: 120, easing: "ease-in", fill: "both" }));
    }
    await settle(run);
    busy = false;
  };

  // Next or previous project, without leaving the viewer: the old one slides
  // away, a breath of the new one's color, and it slides in.
  const switchTo = async (index, step) => {
    if (busy || index === active) return;
    busy = true;
    const mine = visit;
    const shift = `${(2.5 * step * facing()).toFixed(2)}rem`;
    const away = animated
      ? body.animate({ opacity: [1, 0], transform: ["none", `translateX(calc(${shift} * -1))`] },
        { duration: 220, easing: "ease-in", fill: "both" })
      : null;
    if (away) await settle([away]);
    if (mine !== visit) return; // closed meanwhile (Back)
    fill(index);
    say(index);
    // Moving the title out and back drops focus that was on it (or in the
    // case study) to <body>: give it to the new title.
    if (!viewer.contains(document.activeElement)) title.focus({ preventScroll: true });
    // Forward, after Back, must reopen this project rather than the first.
    history.replaceState(pushed ? { viewer: workItems[index].id } : history.state, "", addressOf(index));
    if (animated) {
      const fx = document.createElement("div");
      fx.className = "viewer-fx";
      fx.setAttribute("aria-hidden", "true");
      const wash = document.createElement("i");
      wash.className = "viewer-wash";
      fx.append(wash);
      viewer.prepend(fx);
      const run = [
        wash.animate({ opacity: [0, 0.22, 0] }, { duration: 900, easing: "ease-out", fill: "both" }),
        body.animate({ opacity: [0, 1], transform: [`translateX(${shift})`, "none"] }, { duration: 700, easing: EXPO, fill: "both" }),
      ];
      away.cancel(); // the slide in governs from here
      await settle(run);
      if (mine !== visit) return;
      fx.remove();
      run.forEach((a) => a.cancel());
    }
    busy = false;
  };

  openViewer = (index, { push = true, animate = true } = {}) => {
    if (busy || closing || index < 0) return;
    if (active >= 0) {
      switchTo(index, 1);
      return;
    }
    const item = workItems[index];
    const from = item.win.getBoundingClientRect();
    visit += 1;
    fill(index);
    viewer.showModal();
    // The page behind stays put, as under the certificate viewer (§13).
    rootEl.classList.toggle("viewer-gutter", window.innerWidth > rootEl.clientWidth);
    rootEl.classList.add("viewer-open");
    if (push) {
      history.pushState({ viewer: item.id }, "", addressOf(index));
      pushed = true;
    }
    title.focus({ preventScroll: true });
    const onScreen = from.width > 0 && from.bottom > 0 && from.top < window.innerHeight;
    if (animate && animated && onScreen) enter(item);
  };

  // Closing ends in the dialog's "close" event, whatever closed it. Mid-way
  // through a transition only Back closes it, at once: the address has
  // already moved on.
  const closeViewer = async ({ fromHistory = false, then = null, place = null } = {}) => {
    if (active < 0 || closing) return;
    if (busy && !fromHistory) return;
    closing = true;
    landing = place;
    const index = active;
    carousel.jump(index); // the card it came from is in front again
    if (then) {
      // Leaving for a place on the page: this entry becomes that place.
      history.replaceState(null, "", then);
      pushed = false;
    } else if (pushed && !fromHistory) {
      pushed = false;
      history.back();
    } else if (!fromHistory) {
      history.replaceState(null, "", addressOf(-1));
    }
    if (animated && !then && !busy) await leave(workItems[index]);
    viewer.close();
  };

  viewer.addEventListener("close", () => {
    // Whatever was mid-flight, or held at its end, lets go.
    [bar, body, scene].forEach((el) => el.getAnimations?.().forEach((a) => a.cancel()));
    clearLayers();
    viewer.classList.remove("is-animating");
    rootEl.classList.remove("viewer-open", "viewer-gutter");
    visit += 1;
    if (active >= 0) {
      const index = active;
      putBack();
      active = -1;
      shots = [];
      thumbs.replaceChildren();
      stageImg.removeAttribute("src");
      carousel.jump(index);
      if (!landing) carousel.focus(index);
    }
    if (!closing) {
      // The browser closed it on its own (Escape twice while it opened):
      // the address still names the project.
      if (pushed) history.back();
      else if (fromAddress() >= 0) history.replaceState(null, "", addressOf(-1));
    }
    viewerStatus.textContent = "";
    if (landing) {
      // Focus goes where the link pointed, not back to the card.
      const place = landing;
      const spot = place.querySelector("h2") ?? place;
      landing = null;
      if (!spot.hasAttribute("tabindex")) spot.setAttribute("tabindex", "-1");
      spot.focus({ preventScroll: true });
      place.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
    }
    pushed = false;
    closing = false;
    busy = false;
  });

  // Escape runs the way out too (and does nothing mid-transition).
  viewer.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeViewer();
  });
  byId("viewer-close").addEventListener("click", () => closeViewer());
  const step = (by) => switchTo(wrapWork(active + by), by);
  byId("viewer-prev").addEventListener("click", () => step(-1));
  byId("viewer-next").addEventListener("click", () => step(1));

  // Left and right follow the screen: between the pictures when a picture's
  // button has focus, otherwise between the projects.
  viewer.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const by = (e.key === "ArrowRight" ? 1 : -1) * facing();
    const thumb = e.target instanceof Element ? e.target.closest(".viewer-thumb") : null;
    e.preventDefault();
    if (thumb) {
      const index = clamp(shown + by, 0, shots.length - 1);
      showShot(index);
      thumbs.children[index]?.focus();
      thumbs.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else step(by);
  });

  // A link to a place on the page (the Lab) closes the viewer and goes there.
  infoBox.addEventListener("click", (e) => {
    const link = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const place = document.querySelector(link.getAttribute("href"));
    if (!place) return;
    e.preventDefault();
    const url = new URL(window.location.href);
    url.hash = link.getAttribute("href");
    closeViewer({ then: url.href, place });
  });

  // Back closes it; Forward opens it again.
  window.addEventListener("popstate", (e) => {
    const id = e.state?.viewer;
    if (active >= 0 && !id) closeViewer({ fromHistory: true });
    else if (active < 0 && id && workIndexOf(id) >= 0) {
      carousel.jump(workIndexOf(id));
      openViewer(workIndexOf(id), { push: false });
      pushed = true;
    }
  });

  // A link to a project anywhere else on the page (the Skills section) brings
  // its card round and opens it.
  document.addEventListener("click", (e) => {
    const link = e.target instanceof Element ? e.target.closest('a[href^="#work-"]') : null;
    if (!link || link.closest(".works") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const index = workIndexOf(link.getAttribute("href").slice(1));
    if (index < 0) return;
    e.preventDefault();
    works.scrollIntoView({ block: "center", behavior: "instant" });
    carousel.jump(index);
    openViewer(index);
  });

  // An address with a project in it (#work-…) opens that project — once the
  // opening sequence, if it is playing, has made way.
  const fromAddress = () => workIndexOf(decodeURIComponent(window.location.hash.slice(1)));
  const openFromAddress = () => {
    const index = fromAddress();
    if (index < 0 || active >= 0) return;
    carousel.jump(index);
    openViewer(index, { push: false, animate: false });
  };
  window.addEventListener("hashchange", openFromAddress);
  if (fromAddress() >= 0) {
    if (rootEl.classList.contains("intro-pending")) {
      const watch = new MutationObserver(() => {
        if (rootEl.classList.contains("intro-pending")) return;
        watch.disconnect();
        setTimeout(openFromAddress, 700);
      });
      watch.observe(rootEl, { attributes: true, attributeFilter: ["class"] });
    } else if (document.readyState === "complete") openFromAddress();
    else {
      // The browser's own jump to the address's #work-… takes focus away as
      // the page finishes loading, so the viewer opens once that is over.
      window.addEventListener("load", () => requestAnimationFrame(() => requestAnimationFrame(openFromAddress)), { once: true });
    }
  }
}

/* --------------------------------------------------------------------------
   13. Certificate viewer and preview
       Each certificate name is a plain link to its image, which is what a
       visitor without this script gets. Here a click opens it in a <dialog>
       instead, and with a mouse the certificate follows the pointer down the
       list.
   -------------------------------------------------------------------------- */
const lightbox = document.getElementById("lightbox");
const certLinks = [...document.querySelectorAll(".cert-view")];
let hidePreview = () => {};

// The certificate's own title, without its small print ("12 hours").
const certName = (link) => (link.querySelector(".cert-name")?.textContent || link.textContent).replace(/\s+/g, " ").trim();

if (lightbox && typeof lightbox.showModal === "function") {
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxVerify = document.getElementById("lightbox-verify");

  certLinks.forEach((link) => {
    const verifyLink = link.closest(".cert-row").querySelector(".cert-link");
    const name = certName(link);
    link.setAttribute("aria-haspopup", "dialog");
    const labelVerify = () => verifyLink.setAttribute("aria-label", t("cert.verifyAria", { name }));
    labelVerify();
    langHooks.push(labelVerify);

    link.addEventListener("click", (e) => {
      // Leave modified clicks alone: open-in-new-tab should still work.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      // Clear the last certificate first: until the new one arrives the
      // viewer would otherwise show it under this one's title.
      lightboxImg.removeAttribute("src");
      lightboxImg.src = link.href;
      lightboxImg.alt = t("cert.alt", { name });
      lightboxTitle.textContent = name;
      lightboxVerify.href = verifyLink.href;
      hidePreview();
      lightbox.showModal();
      // The page behind stays put (style.css): otherwise a wheel or swipe over
      // the viewer scrolls it, and closing hands focus back to a link that is
      // no longer on screen. Where the scrollbar takes room of its own, the
      // room stays while it is gone, so the page doesn't shift sideways.
      rootEl.classList.toggle("viewer-gutter", window.innerWidth > rootEl.clientWidth);
      rootEl.classList.add("viewer-open");
    });
  });

  // A click on the backdrop (the dialog's own box, outside its contents).
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) lightbox.close();
  });
  // Escape, the close button and a backdrop click all end in "close".
  lightbox.addEventListener("close", () => rootEl.classList.remove("viewer-open", "viewer-gutter"));
}

if (pointerEffects && certLinks.length) {
  const preview = document.createElement("div");
  preview.className = "preview";
  preview.setAttribute("aria-hidden", "true");
  const previewImg = new Image();
  previewImg.alt = "";
  previewImg.decoding = "async";
  preview.append(previewImg);
  document.body.append(preview);

  const at = { x: 0, y: 0 };
  let size = { w: 0, h: 0 };
  let showing = false;

  // Beside the pointer, on whichever side has room, and never off-screen.
  const aim = () => {
    const right = pointer.x + 30;
    const x = right + size.w > window.innerWidth - 12 ? pointer.x - size.w - 30 : right;
    return {
      x: clamp(x, 12, window.innerWidth - size.w - 12),
      y: clamp(pointer.y - size.h * 0.55, 12, window.innerHeight - size.h - 12),
    };
  };

  frameTasks.add(() => {
    if (!showing) return false;
    const target = aim();
    at.x = lerp(at.x, target.x, 0.16);
    at.y = lerp(at.y, target.y, 0.16);
    preview.style.setProperty("--x", `${at.x.toFixed(1)}px`);
    preview.style.setProperty("--y", `${at.y.toFixed(1)}px`);
    // Settled beside a still pointer: rest until it moves again.
    return Math.abs(at.x - target.x) + Math.abs(at.y - target.y) > 0.2;
  });

  hidePreview = () => {
    showing = false;
    preview.classList.remove("is-on");
  };

  // The preview covers the rows around it, so it must be dismissible without
  // moving the pointer (WCAG 1.4.13): Escape puts it away until the next row.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && showing) hidePreview();
  });

  certLinks.forEach((link) => {
    const row = link.closest(".cert-row");
    row.dataset.cursor = "none"; // the certificate takes the ring's place
    row.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      // A new certificate clears the old one first, so it never shows under
      // the wrong row while its own image is still on the way.
      if (previewImg.getAttribute("src") !== link.getAttribute("href")) {
        previewImg.removeAttribute("src");
        previewImg.src = link.getAttribute("href");
      }
      size = { w: preview.offsetWidth, h: preview.offsetHeight };
      if (!showing) Object.assign(at, aim()); // appear where it belongs, not fly in
      showing = true;
      preview.classList.add("is-on");
      wake();
    });
    row.addEventListener("pointerleave", hidePreview);
  });
}

/* --------------------------------------------------------------------------
   14. Contact form validation
   -------------------------------------------------------------------------- */
const form = document.getElementById("contact-form");
const formStatus = document.getElementById("form-status");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTACT_EMAIL = "momoawad2004@gmail.com";
form.noValidate = true; // custom accessible errors once JS is running

/* Use the form's native action as the AJAX destination so the endpoint lives
   in one place and the markup retains a standard HTML submission target. */
const FORM_ENDPOINT = form.getAttribute("action")?.trim() || "";

/* Bounds are read from each field's minlength/maxlength, so the markup stays the
   single source of truth and the limits cannot drift away from the messages. */
const withinLength = (value, el) => {
  const { length } = value.trim();
  return length >= el.minLength && length <= el.maxLength;
};
const count = (n) => n.toLocaleString("en-US");

const validators = {
  "cf-name": (v, el) =>
    withinLength(v, el) ? "" : t("form.name", { min: count(el.minLength), max: count(el.maxLength) }),
  "cf-email": (v, el) =>
    EMAIL_RE.test(v.trim()) && v.trim().length <= el.maxLength ? "" : t("form.email"),
  "cf-message": (v, el) =>
    withinLength(v, el) ? "" : t("form.message", { min: count(el.minLength), max: count(el.maxLength) }),
};

const validateField = (input) => {
  const message = validators[input.id](input.value, input);
  const invalid = Boolean(message);
  input.classList.toggle("is-invalid", invalid);
  // The red outline is only half the signal — aria-invalid is what tells a
  // screen reader the field is wrong when the user tabs back to it, and the
  // aria-describedby in the markup is what reads out this error text.
  input.setAttribute("aria-invalid", String(invalid));
  document.getElementById(`${input.id}-error`).textContent = message;
  return !message;
};

// Validate as the user leaves each field, and re-check live once flagged
Object.keys(validators).forEach((id) => {
  const input = document.getElementById(id);
  input.addEventListener("blur", () => validateField(input));
  input.addEventListener("input", () => {
    if (input.classList.contains("is-invalid")) validateField(input);
  });
  // Errors already on screen are re-said in the new language.
  langHooks.push(() => {
    if (input.classList.contains("is-invalid")) validateField(input);
  });
});

const submitBtn = document.getElementById("cf-submit");
const submitLabel = submitBtn.querySelector("span") || submitBtn;
const honeypot = document.getElementById("cf-company");

// The message on screen is kept as keys, so a language switch can re-say it.
let statusShown = null;
const renderStatus = () => {
  const { key = "", vars = {}, reasonKey = "", state = null } = statusShown || {};
  formStatus.textContent = key ? t(key, reasonKey ? { ...vars, reason: t(reasonKey) } : vars) : "";
  formStatus.classList.toggle("is-ok", state === "ok");
  formStatus.classList.toggle("is-error", state === "error");
};
const setStatus = (key, state = null, vars = {}, reasonKey = "") => {
  statusShown = key ? { key, state, vars, reasonKey } : null;
  renderStatus();
};

const setSending = (sending) => {
  submitBtn.disabled = sending;
  submitLabel.textContent = t(sending ? "form.sending" : "form.send");
};
langHooks.push(() => {
  renderStatus();
  setSending(submitBtn.disabled); // translatePage just reset the label to "Send"
});

// Fallback for when no endpoint is configured: hand the message to the
// visitor's mail client. Unreliable — mailto: does nothing at all when no mail
// client is set up — so it is a stopgap, not the delivery path.
const handOffToMailClient = () => {
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t("form.mailSubject"))}`;
  setStatus("form.mailto", "ok", { email: CONTACT_EMAIL });
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const fields = Object.keys(validators).map((id) => document.getElementById(id));
  const results = fields.map(validateField); // validate all, don't stop at first
  const firstInvalid = fields[results.indexOf(false)];

  if (firstInvalid) {
    firstInvalid.focus();
    setStatus(null);
    return;
  }

  // Honeypot tripped — a person never sees this field. Act successful so the
  // bot has nothing to learn from, but send nothing.
  if (honeypot.value) {
    form.reset();
    setStatus("form.thanksBot", "ok");
    return;
  }

  const [name, email, message] = fields.map((f) => f.value.trim());

  if (!FORM_ENDPOINT) {
    handOffToMailClient();
    return;
  }

  setSending(true);
  setStatus("form.sending");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ name, email, message }),
      signal: controller.signal,
    });

    if (!res.ok) throw new Error(`Form endpoint returned ${res.status}`);

    form.reset();
    fields.forEach((f) => {
      f.classList.remove("is-invalid");
      f.removeAttribute("aria-invalid");
      document.getElementById(`${f.id}-error`).textContent = "";
    });
    setStatus("form.thanks", "ok", { name, email });
  } catch (err) {
    // Network down, endpoint misconfigured, CORS — never drop the message
    // silently; point the visitor at a channel that works.
    console.error("Contact form submit failed:", err);
    setStatus("form.fallback", "error", { email: CONTACT_EMAIL }, err.name === "AbortError" ? "form.timeout" : "form.failed");
  } finally {
    clearTimeout(timeoutId);
    setSending(false);
  }
});

/* --------------------------------------------------------------------------
   15. Footer year
   -------------------------------------------------------------------------- */
document.getElementById("year").textContent = new Date().getFullYear();

/* --------------------------------------------------------------------------
   16. The language switch — English or Arabic for the whole site. The choice
       is remembered, and the address carries it (?lang=ar) so a shared link
       opens in the same language. The reader stays where they were: the same
       section, the same distance into it, though every height has changed.
   -------------------------------------------------------------------------- */
const readingPlace = () => {
  const line = nav.offsetHeight + 8;
  const section = [...document.querySelectorAll("main section[id]")].find((el) => {
    if (el === hero) return false;
    const box = el.getBoundingClientRect();
    return box.top <= line && box.bottom > line;
  });
  if (!section) return null;
  const box = section.getBoundingClientRect();
  return { section, line, ratio: (line - box.top) / box.height };
};
const returnTo = (place) => {
  if (!place) return;
  const box = place.section.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + box.top + place.ratio * box.height - place.line, behavior: "instant" });
};

let langTransition = null; // the cross-fade in progress, if any
langToggle.addEventListener("click", () => {
  const next = lang === "ar" ? "en" : "ar";
  try {
    localStorage.setItem("preferred-lang", next);
  } catch {
    /* storage unavailable — the address still carries it */
  }
  const url = new URL(window.location.href);
  if (next === "ar") url.searchParams.set("lang", "ar");
  else url.searchParams.delete("lang");
  history.replaceState(history.state, "", url);

  const place = readingPlace();
  const swap = () => {
    setLang(next);
    measureHero();
    returnTo(place);
    queueScroll();
  };
  if (prefersReducedMotion || typeof document.startViewTransition !== "function") {
    swap();
    return;
  }
  // A short cross-fade, rather than the page snapping into the other script.
  rootEl.classList.add("lang-switching");
  const transition = document.startViewTransition(swap);
  langTransition = transition;
  transition.ready.catch(() => { /* skipped by a newer switch — the language changes either way */ });
  transition.finished.finally(() => {
    // A skipped switch must not end the cross-fade of the one that replaced it.
    if (langTransition === transition) rootEl.classList.remove("lang-switching");
  });
});

// Everything is wired: settle the scroll-linked state for wherever we are.
queueScroll();
