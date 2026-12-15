// Checks the page in real browser engines, driven by Playwright.
// Run: npm install && npx playwright install && npm run test:browser
// Choose engines with ENGINES=chromium,firefox,webkit (default: all three).
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as playwright from "playwright";

const PAGE_PATH = fileURLToPath(new URL("../index.html", import.meta.url));
const ENGINES = (process.env.ENGINES || "chromium,firefox,webkit").split(",");
const FILE_URL = pathToFileURL(PAGE_PATH).href;

// A small local web server that serves only the page, and remembers every request.
const serverRequests = [];
const server = http.createServer((request, response) => {
  serverRequests.push(request.url);
  if (request.url === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(readFileSync(PAGE_PATH));
  } else {
    response.writeHead(404);
    response.end();
  }
});
let HTTP_URL;
before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  HTTP_URL = `http://127.0.0.1:${server.address().port}/`;
});
after(() => server.close());

// Runs before the page's own script: records policy violations, and can remove what
// iPhone Lockdown Mode turns off.
function initScript({ lockdown }) {
  window.__problems = [];
  document.addEventListener("securitypolicyviolation", (e) => {
    if (!e.blockedURI.endsWith("/favicon.ico")) window.__problems.push(`policy: ${e.violatedDirective} ${e.blockedURI}`);
  });
  if (lockdown) {
    for (const name of ["WebAssembly", "WebGLRenderingContext", "WebGL2RenderingContext", "AudioContext", "webkitAudioContext", "FontFace"]) {
      delete window[name];
    }
  }
}

async function openPage(browser, { url = FILE_URL, width = 390, height = 844, lockdown = false, colorScheme = "light" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme });
  const page = await context.newPage();
  await page.addInitScript(initScript, { lockdown });
  const problems = [];
  const requests = [];
  const faviconBlocked = (text) => text.includes("FaviconLoader") && text.includes("/favicon.ico");
  page.on("console", (m) => { if (m.type() === "error" && !faviconBlocked(m.text())) problems.push("console: " + m.text()); });
  page.on("pageerror", (e) => problems.push("error: " + e.message));
  page.on("dialog", (d) => { problems.push("dialog: " + d.message()); d.dismiss(); });
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById("result").textContent !== "");
  const finish = async () => {
    problems.push(...(await page.evaluate(() => window.__problems)));
    await context.close();
    return { problems, requests };
  };
  return { page, finish };
}

const state = (page) => page.evaluate(() => ({
  result: document.getElementById("result").textContent,
  message: document.getElementById("message").textContent,
  stale: document.getElementById("output").classList.contains("stale"),
  steps: [...document.querySelectorAll("#steps li")].map((li) => li.textContent),
  invalid: [...document.querySelectorAll('[aria-invalid="true"]')].map((e) => e.id),
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));

for (const engine of ENGINES) {
  describe(engine, () => {
    let browser;
    before(async () => { browser = await playwright[engine].launch(); });
    after(async () => { await browser?.close(); });

    test("opens with the default room worked out, all 10 steps shown, and nothing fetched", async () => {
      const { page, finish } = await openPage(browser);
      const s = await state(page);
      assert.equal(s.result, "About 46 h 23 min until carbon dioxide reaches its danger limit.");
      assert.equal(s.steps.length, 10);
      assert.match(s.steps[8], /2783 min: carbon dioxide reaches its limit first/);
      assert.equal(s.message, "");
      assert.ok(s.overflow <= 0, `page is ${s.overflow}px too wide for a phone`);
      const { problems, requests } = await finish();
      assert.deepEqual(problems, []);
      // Firefox reports no request event for a file:// page, so check only that nothing else was asked for.
      assert.deepEqual(requests.filter((u) => u !== FILE_URL), []);
    });

    test("over http, the server sees only the page itself", async () => {
      const before = serverRequests.length;
      const { finish } = await openPage(browser, { url: HTTP_URL, colorScheme: "dark" });
      const { problems } = await finish();
      assert.deepEqual(problems, []);
      assert.deepEqual(serverRequests.slice(before).filter((u) => u !== "/favicon.ico"), ["/"]);
    });

    test("every number updates as the inputs change", async () => {
      const { page, finish } = await openPage(browser);
      await page.fill("#people", "4");
      let s = await state(page);
      assert.match(s.steps[4], /× 4 people/);
      assert.equal(s.result, "About 23 h 5 min until carbon dioxide reaches its danger limit."); // a little under half: the extra bodies take room
      await page.fill("#co2limit", "100");
      s = await state(page);
      assert.match(s.result, /until oxygen reaches/);
      assert.deepEqual((await finish()).problems, []);
    });

    test("bad input shows a message, marks the box, and keeps the last good result greyed out", async () => {
      const { page, finish } = await openPage(browser);
      const good = (await state(page)).result;
      await page.fill("#people", "2.5");
      let s = await state(page);
      assert.equal(s.message, "Number of people must be a whole number from 1 to 100000.");
      assert.deepEqual(s.invalid, ["people"]);
      assert.equal(s.result, good);
      assert.ok(s.stale);
      await page.fill("#people", "");
      assert.match((await state(page)).message, /Number of people/);
      await page.fill("#furniture", "90");
      await page.fill("#people", "100000");
      s = await state(page);
      assert.equal(s.message, "The furniture and the people fill the whole room.");
      await page.fill("#people", "2");
      await page.fill("#furniture", "0");
      s = await state(page);
      assert.equal(s.message, "");
      assert.equal(s.result, good);
      assert.ok(!s.stale);
      assert.deepEqual((await finish()).problems, []);
    });

    test("switching to feet converts the lengths, so the answer stays the same", async () => {
      const { page, finish } = await openPage(browser);
      const good = (await state(page)).result;
      await page.selectOption("#unit", "ft");
      assert.equal(await page.inputValue("#length"), "13.1234");
      const s = await state(page);
      assert.equal(s.result, good);
      assert.match(s.steps[0], /ft³ = 30 m³/);
      await page.fill("#height", "0.2");
      assert.equal((await state(page)).message, "Height must be from 0.3281 to 3281 ft.");
      assert.deepEqual((await finish()).problems, []);
    });

    test("works with what iPhone Lockdown Mode turns off removed", async () => {
      const { page, finish } = await openPage(browser, { lockdown: true });
      assert.match((await state(page)).result, /^About 46 h 23 min/);
      assert.deepEqual((await finish()).problems, []);
    });
  });
}
