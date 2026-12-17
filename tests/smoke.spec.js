const { test, expect } = require("@playwright/test");

const SITE = "/";

/* The opening sequence plays once per tab session. Tests about something else
   mark it as seen, so they start on a settled page; the first test below
   deliberately does not, so a first visit is covered too. */
const skipIntro = (page) =>
  page.addInitScript(() => {
    try {
      sessionStorage.setItem("intro-seen", "1");
    } catch {}
  });

/* Replaces fetch before any page script runs. Routing the real request instead
   would drag in a CORS preflight, since a cross-origin JSON POST is not a
   simple request - that makes the test fail for reasons unrelated to the site. */
const stubFetch = (page, { ok = true } = {}) =>
  page.addInitScript((succeed) => {
    window.__fetchCalls = 0;
    window.fetch = async () => {
      window.__fetchCalls += 1;
      return new Response("{}", { status: succeed ? 200 : 500 });
    };
  }, ok);

test("loads with no console errors and runs script.js to completion", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(SITE);

  // script.js is one flat top-level sequence, so a throw anywhere aborts every
  // later feature. These two assertions sit near its start and its very end.
  await expect(page.locator("#typed")).not.toBeEmpty();
  await expect(page.locator("#year")).toHaveText(String(new Date().getFullYear()));
  // The opening sequence finishes and hands over to the page.
  await expect(page.locator(".intro")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator("html")).not.toHaveClass(/intro-pending/);
  // lab.js ran too: both accuracies are filled in.
  await expect(page.locator("#lab-acc-raw")).toHaveText(/^\d+$/);
  await expect(page.locator("#lab-acc-std")).toHaveText(/^\d+$/);
  expect(errors).toEqual([]);
});

test("theme toggle flips the theme and remembers it", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const html = page.locator("html");

  const before = await html.getAttribute("data-theme");
  const after = before === "dark" ? "light" : "dark";
  await page.click("#theme-toggle");
  // Applied inside a view transition, a frame after the click — so wait for it.
  await expect(html).toHaveAttribute("data-theme", after);

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", after);
});

/* The Work section: a curve of project cards, each opening into the viewer. */
const pad2 = (n) => String(n).padStart(2, "0");

test("the project curve turns with its buttons, the keyboard and a drag", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const works = page.locator("#works");
  const now = page.locator("#works-now");
  const current = page.locator(".work.is-current");
  await works.scrollIntoViewIfNeeded();
  await expect(works).toHaveClass(/is-on/);
  const total = await page.locator("#projects-grid > .work").count();
  await expect(page.locator("#works-total")).toHaveText(pad2(total));
  await expect(now).toHaveText("01");

  await page.click("#works-next");
  await expect(now).toHaveText("02");
  await expect(current).toHaveId("work-edawam");
  await page.click("#works-prev");
  await page.click("#works-prev");
  // It goes round: before the first card comes the last.
  await expect(now).toHaveText(pad2(total));

  // The card in front is the curve's one stop in the tab order; the arrows turn it.
  await page.locator(".work.is-current .work-open").focus();
  await page.keyboard.press("Home");
  await expect(now).toHaveText("01");
  await page.keyboard.press("ArrowRight");
  await expect(now).toHaveText("02");
  await expect(page.locator(".work.is-current .work-open")).toBeFocused();

  // Dragged leftwards by about a card, then let go after a pause: the next one.
  await page.locator("#works-stage").evaluate((stage) => stage.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(500); // the turn above settles
  const box = await page.locator("#works-stage").boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.75, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(box.x + box.width * (0.75 - i * 0.035), y);
  }
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(now).toHaveText("03");
  await expect(page.locator("#viewer")).toBeHidden(); // a drag is not a click
});

test("a project opens in the viewer, steps to the next, and Back closes it", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const viewer = page.locator("#viewer");
  const title = page.locator("#viewer-title");
  const thumbs = page.locator("#viewer-thumbs .viewer-thumb");
  await page.locator("#works").scrollIntoViewIfNeeded();

  await page.locator("#work-nashrati .work-open").click();
  await expect(viewer).toBeVisible();
  await expect(viewer).not.toHaveClass(/is-animating/);
  await expect(page).toHaveURL(/#work-nashrati$/);
  await expect(title).toContainText("Nashrati");
  await expect(title).toBeFocused();
  // The card's cover, then each of the project's pictures.
  const pictures = await page.locator("#work-nashrati .work-shots figure").count();
  await expect(thumbs).toHaveCount(pictures + 1);
  await thumbs.nth(2).click();
  await expect(page.locator("#viewer-shot-num")).toHaveText(`03 / ${pad2(pictures + 1)}`);
  await expect(thumbs.nth(2)).toHaveAttribute("aria-current", "true");

  await page.click("#viewer-next");
  await expect(page).toHaveURL(/#work-edawam$/);
  await expect(title).toHaveText("eDawam");
  await expect(page.locator("#viewer-now")).toHaveText("02");

  // Back closes it, with the card it came from in front and focused, and the
  // case study back inside that card.
  await page.goBack();
  await expect(viewer).toBeHidden();
  await expect(page).not.toHaveURL(/#work-/);
  await expect(page.locator(".work.is-current")).toHaveId("work-edawam");
  await expect(page.locator("#work-edawam .work-open")).toBeFocused();
  await expect(page.locator("#work-edawam .work-detail > .work-info")).toHaveCount(1);
  // Forward opens the project it was showing.
  await page.goForward();
  await expect(viewer).toBeVisible();
  await expect(title).toHaveText("eDawam");
});

test("a #work- address opens its project, and Escape closes it", async ({ page }) => {
  await skipIntro(page);
  await page.goto(`${SITE}#work-gaza-aid`);
  const viewer = page.locator("#viewer");
  await expect(viewer).toBeVisible();
  await expect(page.locator("#viewer-title")).toContainText("Gaza Aid");
  await expect(page.locator("#viewer-title")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(page.locator(".work.is-current")).toHaveId("work-gaza-aid");
  await expect(page).not.toHaveURL(/#work-/);
});

test("every project picture is on the server, in both languages, with alt text", async ({ page, request }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const covers = page.locator(".work-cover");
  await expect(covers).toHaveCount(await page.locator("#projects-grid > .work").count());
  for (const alt of await covers.evaluateAll((imgs) => imgs.map((img) => img.alt))) {
    expect(alt.length).toBeGreaterThan(20);
  }
  const sources = await page.evaluate(() => {
    const list = new Set();
    document.querySelectorAll(".works img").forEach((img) => {
      list.add(img.getAttribute("src"));
      const pair = (img.dataset.i18nAttr || "")
        .split(",")
        .map((entry) => entry.split(":").map((part) => part.trim()))
        .find(([attr]) => attr === "src");
      if (pair) list.add(window.I18N.ar[pair[1]]);
    });
    return [...list];
  });
  expect(sources.length).toBeGreaterThan(15);
  for (const src of sources) {
    const response = await request.get(src);
    expect(response.status(), src).toBe(200);
  }
});

test("empty submit shows every field error and sends nothing", async ({ page }) => {
  await skipIntro(page);
  await stubFetch(page);
  await page.goto(SITE);

  await page.click("#cf-submit");

  // Exact text, because the bounds are derived from minlength/maxlength - if the
  // markup and the messages ever drift apart, these assertions catch it.
  await expect(page.locator("#cf-name-error")).toHaveText(
    "Please enter a name between 2 and 80 characters."
  );
  await expect(page.locator("#cf-email-error")).toHaveText("Please enter a valid email address.");
  await expect(page.locator("#cf-message-error")).toHaveText(
    "Please write a message between 10 and 2,000 characters."
  );
  expect(await page.evaluate(() => window.__fetchCalls)).toBe(0);
});

test("valid submit reports success and posts exactly once", async ({ page }) => {
  await skipIntro(page);
  await stubFetch(page);
  await page.goto(SITE);

  await page.fill("#cf-name", "Test Person");
  await page.fill("#cf-email", "test@example.com");
  await page.fill("#cf-message", "A message comfortably past the ten character minimum.");
  await page.click("#cf-submit");

  await expect(page.locator("#form-status")).toContainText("on its way");
  expect(await page.evaluate(() => window.__fetchCalls)).toBe(1);
});

/* Deliberately does NOT stub fetch. The real cross-origin request runs so the
   CSP connect-src check actually happens in the renderer; only the network
   response is faked. Guards against a policy that would break form delivery. */
test("CSP permits the real Formspree connection", async ({ page }) => {
  await skipIntro(page);
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__cspViolations.push(`${e.violatedDirective} blocked ${e.blockedURI}`);
    });
  });
  await page.route("https://formspree.io/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
      body: "{}",
    })
  );

  await page.goto(SITE);
  await page.fill("#cf-name", "Test Person");
  await page.fill("#cf-email", "test@example.com");
  await page.fill("#cf-message", "A message comfortably past the ten character minimum.");
  await page.click("#cf-submit");

  await expect(page.locator("#form-status")).toContainText("on its way");
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});

test("a closed certificate group opens", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  // Pinned by position: a `:not([open])` locator would move on to the next
  // closed group the moment this one opens.
  const index = await page.locator(".cert-group").evaluateAll((groups) => groups.findIndex((g) => !g.open));
  expect(index).toBeGreaterThan(-1);
  const group = page.locator(".cert-group").nth(index);

  await group.locator("summary").click();
  await expect(group).toHaveAttribute("open", "");
  await expect(group.locator(".cert-row").first()).toBeVisible();
});

test("a certificate opens in the viewer with its verify link, and Escape closes it", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const row = page.locator(".cert-group[open] .cert-row").first();
  const verify = await row.locator(".cert-link").getAttribute("href");

  await row.locator(".cert-view").click();
  const viewer = page.locator("#lightbox");
  await expect(viewer).toBeVisible();
  await expect(page.locator("#lightbox-verify")).toHaveAttribute("href", verify);
  await expect(page.locator("#lightbox-img")).toHaveJSProperty("complete", true);

  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
});

const ARABIC = /[؀-ۿ]/;

test("the language switch turns the whole site Arabic and back", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await skipIntro(page);
  await page.goto(SITE);
  const html = page.locator("html");
  // The app screens in the case studies (not the language-free pictures).
  const shots = page.locator('.work-shots img[data-i18n-attr*="src:"]');
  const aboutTitle = page.locator("#about .section-title");
  const toggle = page.locator("#lang-toggle");

  await expect(html).toHaveAttribute("lang", "en");
  await expect(toggle).toHaveText("العربية");
  expect(await shots.count()).toBeGreaterThanOrEqual(5);

  await toggle.click();
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(aboutTitle).toHaveText(ARABIC);
  await expect(toggle).toHaveText("English");
  await expect(page).toHaveURL(/\?lang=ar/);
  expect(await page.title()).toMatch(ARABIC);
  // The app screens follow the site's language.
  await expect(shots.first()).toHaveAttribute("src", /\/ar\//);
  for (const src of await shots.evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")))) {
    expect(src).toMatch(/\/ar\/|-ar\.webp$/);
  }
  // Messages the script writes are translated too.
  await page.click("#cf-submit");
  await expect(page.locator("#cf-email-error")).toHaveText(ARABIC);

  // Remembered across a reload.
  await page.goto(SITE);
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(aboutTitle).toHaveText(ARABIC);

  await page.locator("#lang-toggle").click();
  await expect(html).toHaveAttribute("lang", "en");
  await expect(html).toHaveAttribute("dir", "ltr");
  await expect(aboutTitle).toHaveText(/Built under pressure/);
  await expect(shots.last()).toHaveAttribute("src", /\/en\/|-en\.webp$/);
  await expect(page).not.toHaveURL(/lang=/);
  expect(errors).toEqual([]);
});

test("a ?lang=ar link opens in Arabic, with every marked string translated", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await skipIntro(page);
  await page.goto(`${SITE}?lang=ar`);

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).not.toHaveClass(/i18n-pending/);
  const missing = await page.evaluate(() => {
    const keys = new Set();
    document.querySelectorAll("[data-i18n]").forEach((el) => keys.add(el.dataset.i18n));
    document.querySelectorAll("[data-i18n-attr]").forEach((el) =>
      el.dataset.i18nAttr.split(",").forEach((pair) => keys.add(pair.split(":")[1].trim()))
    );
    return [...keys].filter((key) => window.I18N.ar[key] === undefined);
  });
  expect(missing).toEqual([]);
  // The Lab speaks Arabic as well.
  await expect(page.locator("#lab-status")).toHaveText(ARABIC, { timeout: 5000 });
  expect(errors).toEqual([]);
});

test("the Lab rescores when the features are standardized", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  const raw = page.locator('.lab-readout [data-mode="raw"]');
  const std = page.locator('.lab-readout [data-mode="std"]');
  await expect(raw).toHaveClass(/is-active/);

  await page.locator('#lab-controls label:has(input[value="std"])').click();
  await expect(std).toHaveClass(/is-active/);
  await expect(raw).not.toHaveClass(/is-active/);
  // The point of the demo: on the default sample, scaling helps.
  const [r, s2] = await Promise.all([
    page.locator("#lab-acc-raw").textContent(),
    page.locator("#lab-acc-std").textContent(),
  ]);
  expect(Number(s2)).toBeGreaterThan(Number(r));
});

test("Home, the logo and Back to top all return to the very top", async ({ page }) => {
  await skipIntro(page);
  await page.goto(SITE);
  // The cover is pinned, so to the browser #home is always on screen: a plain
  // jump to it barely moves. Each of these links must still reach the top.
  for (const link of ['.nav-links a[href="#home"]', ".nav-logo", ".footer-top"]) {
    await page.evaluate(() => {
      const work = document.getElementById("projects").getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: work + 400, behavior: "instant" });
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
    await page.locator(link).scrollIntoViewIfNeeded();
    await page.locator(link).click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBe(0);
  }
  await expect(page.locator('.nav-links a[href="#home"]')).toHaveClass(/is-active/);
});
