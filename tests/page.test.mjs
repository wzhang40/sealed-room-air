// Checks index.html's safety rules, and that the README and TUTORIAL still match the code. No browser needed.
// Run from the project folder: npm test  (or: node --test tests/page.test.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { checkPage } from "./page-check.mjs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const html = read("index.html");
const readme = read("README.md");
const tutorial = read("TUTORIAL.md");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

test("the page passes every page-check rule, with nothing allowed as an exception", () => {
  const failed = checkPage(html, []).filter((r) => !r.ok);
  assert.deepEqual(failed, []);
});

test("the page is plain ASCII", () => {
  assert.match(html, /^[\x00-\x7f]*$/);
});

test("the script asks the browser for nothing: no storage, clipboard, location or permissions", () => {
  const found = script.match(/localStorage|sessionStorage|indexedDB|document\.cookie|clipboard|geolocation|Notification|getUserMedia|innerHTML|outerHTML/g);
  assert.equal(found, null);
});

test("every input box has a range in LIMITS, and every range has a box", () => {
  const sandbox = {};
  vm.runInNewContext(script.split("// ---- The page ----")[0] + "\nthis.out = { LIMITS, NAMES };", sandbox);
  const { LIMITS, NAMES } = sandbox.out;
  const boxes = [...html.matchAll(/<input id="(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(boxes, Object.keys(LIMITS).sort());
  assert.deepEqual(Object.keys(NAMES).sort(), Object.keys(LIMITS).sort());
});

test("the README states each input range the code enforces", () => {
  const sandbox = {};
  vm.runInNewContext(script.split("// ---- The page ----")[0] + "\nthis.out = LIMITS;", sandbox);
  const L = sandbox.out;
  const expected = [
    `length, width and height: ${L.length[0]} to ${L.length[1]} m`,
    `furniture and objects: ${L.furniture[0]} to ${L.furniture[1]}% of the room`,
    `number of people: a whole number from ${L.people[0]} to ${L.people[1]}`,
    `body mass: ${L.mass[0]} to ${L.mass[1]} kg`,
    `activity: ${L.met[0]} to ${L.met[1]} MET`,
    `air temperature: ${L.temp[0]} to ${L.temp[1]} degrees C`,
    `air pressure: ${L.pressure[0]} to ${L.pressure[1]} kPa`,
    `oxygen at start: ${L.o2start[0]} to ${L.o2start[1]}%; carbon dioxide at start: ${L.co2start[0]} to ${L.co2start[1]}%`,
    `respiratory quotient: ${L.rq[0]} to ${L.rq[1]}`,
    `oxygen limit: ${L.o2limit[0]} to ${L.o2limit[1]}%; carbon dioxide limit: ${L.co2limit[0]} to ${L.co2limit[1]}%`,
  ];
  for (const line of expected) assert.ok(readme.includes(line), `README should say "${line}"`);
  assert.equal(L.length.join(), L.width.join());
  assert.equal(L.length.join(), L.height.join());
});

test("the README and the page give the same default limits and constants", () => {
  const value = (id) => html.match(new RegExp(`<input id="${id}"[^>]*value="([^"]+)"`))[1];
  assert.ok(readme.includes(`| Carbon dioxide | above ${value("co2limit")}% |`));
  assert.ok(readme.includes(`| Oxygen | below ${value("o2limit")}% |`));
  assert.ok(readme.includes(`${value("rq")} times as much carbon dioxide`));
  const met = script.match(/const ML_O2_PER_MET = ([\d.]+);/)[1];
  assert.ok(readme.includes(`${met} mL per kg of body mass per minute`));
});

test("every code excerpt in TUTORIAL.md matches the lines of index.html it names", () => {
  // "..." alone on a line stands for any number of lines; inside a line, for anything on that line.
  const lines = html.split("\n");
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = /\*\*Lines (\d+)-(\d+)[^\n]*\*\*\n\n```\w*\n([\s\S]*?)\n```/g;
  let excerpts = 0;
  for (const [, from, to, code] of tutorial.matchAll(pattern)) {
    excerpts++;
    const actual = lines.slice(from - 1, to).join("\n");
    const expected = new RegExp("^" + code.split("\n").map((line) =>
      line === "..." ? "(?:[^\\n]*\\n)*?[^\\n]*" : line.split("...").map(escape).join("[^\\n]*")).join("\\n") + "$");
    assert.match(actual, expected, `TUTORIAL.md excerpt for lines ${from}-${to}`);
  }
  assert.ok(excerpts >= 10, `only ${excerpts} excerpts found`);
  // Line numbers named in the text, such as "(line 246)", point at what they say.
  assert.match(lines[246], /^function readInputs\(\)/);
  assert.match(lines[119], /^const LIMITS = \{/);
  assert.match(lines[156], /c\.o2PerPerson = /);
});
