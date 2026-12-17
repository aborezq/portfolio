// Renders the designed pictures of the Work carousel from the HTML in
// _src/covers/, in the site's own fonts. Each source names what it makes:
//
//   <meta name="output" content="assets/covers/bank-churn.webp">
//   <meta name="output" content="assets/edawam/cover-{lang}.webp" data-langs="en ar">
//
// and is drawn at 1280 × 800 (<meta name="size" content="1280x800"> changes it),
// once for each language with ?lang=xx (lang.js), then saved as WebP by the
// browser itself (<meta name="quality" content="0.82">), so nothing but
// Playwright is needed:
//
//   npm install                      (once; then CHROMIUM_PATH=/path/to/chromium,
//                                     or npx playwright install chromium)
//   node _src/covers.js [name …]     (no names: every source)
//
// A source may also show live pictures of the site, taken first:
// <img data-capture="lab-raw"> is the Lab's chart in raw units, "lab-std" the
// same chart standardized. The site is served over HTTP for those, as its
// Content-Security-Policy expects, and so are the sources (fonts load by URL).
// A source that lays itself out in script can set window.coverReady to a
// promise; the picture is taken once it settles.
// The folder starts with "_", so GitHub Pages does not publish it.
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("@playwright/test");

const root = path.resolve(__dirname, "..");
const sourceDir = path.join(__dirname, "covers");
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif",
  ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json",
};

const serve = () =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      const file = path.join(root, path.normalize(rel === "/" ? "/index.html" : rel));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });

// The Lab's chart as it opens (its first sample is seeded, so every build deals
// the same customers), in the dark theme, without the hover hint.
const labChart = async (browser, site, mode) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark", reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("intro-seen", "1");
      localStorage.setItem("preferred-theme", "dark");
      localStorage.setItem("preferred-lang", "en");
    } catch { /* storage unavailable */ }
  });
  await page.goto(site + "index.html#lab", { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  if (mode === "std") await page.locator('#lab-controls label:has(input[value="std"])').click();
  // (The page's Content-Security-Policy refuses an injected stylesheet.)
  await page.evaluate(() => ["lab-hint", "back-to-top"].forEach((id) => { document.getElementById(id).style.display = "none"; }));
  const canvas = page.locator("#lab-canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const png = await canvas.screenshot();
  await context.close();
  return "data:image/png;base64," + png.toString("base64");
};
const capturers = {
  "lab-raw": (browser, site) => labChart(browser, site, "raw"),
  "lab-std": (browser, site) => labChart(browser, site, "std"),
};

// PNG in, WebP out, encoded by the browser's own canvas.
const toWebp = async (encoder, png, quality) => {
  const dataUrl = await encoder.evaluate(async ([src, q]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return canvas.toDataURL("image/webp", q);
  }, ["data:image/png;base64," + png.toString("base64"), quality]);
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
};

(async () => {
  const wanted = process.argv.slice(2).map((name) => name.replace(/\.html$/, ""));
  const sources = fs.readdirSync(sourceDir)
    .filter((file) => file.endsWith(".html"))
    .filter((file) => !wanted.length || wanted.includes(path.basename(file, ".html")))
    .sort();
  if (!sources.length) throw new Error(`no source matches ${wanted.join(", ")}`);

  const server = await serve();
  const site = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const encoder = await browser.newPage();
  const captured = new Map(); // each live picture is taken once per build

  for (const file of sources) {
    const url = `${site}_src/covers/${file}`;
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "load" });
    const spec = await page.evaluate(() => ({
      outputs: [...document.querySelectorAll('meta[name="output"]')].map((meta) => ({
        path: meta.content,
        langs: (meta.dataset.langs || "").split(/\s+/).filter(Boolean),
      })),
      size: document.querySelector('meta[name="size"]')?.content || "1280x800",
      quality: Number(document.querySelector('meta[name="quality"]')?.content) || 0.82,
      captures: [...new Set([...document.querySelectorAll("img[data-capture]")].map((img) => img.dataset.capture))],
    }));
    if (!spec.outputs.length) {
      console.log(`${file}: no <meta name="output">, skipped`);
      await page.close();
      continue;
    }
    for (const name of spec.captures) {
      if (!capturers[name]) throw new Error(`${file}: unknown capture "${name}"`);
      if (!captured.has(name)) captured.set(name, await capturers[name](browser, site));
    }
    const shots = Object.fromEntries(spec.captures.map((name) => [name, captured.get(name)]));
    const [width, height] = spec.size.split(/[x×]/).map(Number);
    await page.setViewportSize({ width, height });

    for (const output of spec.outputs) {
      for (const lang of output.langs.length ? output.langs : [null]) {
        await page.goto(lang ? `${url}?lang=${lang}` : url, { waitUntil: "load" });
        await page.evaluate((pictures) => Promise.all(
          [...document.querySelectorAll("img[data-capture]")].map((img) => {
            img.src = pictures[img.dataset.capture];
            return img.decode();
          })
        ), shots);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => null))));
        await page.evaluate(() => window.coverReady);
        const webp = await toWebp(encoder, await page.screenshot(), spec.quality);
        const target = path.join(root, lang ? output.path.replace("{lang}", lang) : output.path);
        if (!target.startsWith(path.join(root, "assets") + path.sep)) throw new Error(`${file}: output must be in assets/, not ${output.path}`);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, webp);
        console.log(`${path.relative(root, target)}  ${(webp.length / 1024).toFixed(1)} KB`);
      }
    }
    await page.close();
  }

  await browser.close();
  server.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
