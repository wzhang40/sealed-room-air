// Checks the calculation in index.html against independent methods. No browser needed.
// Run from the project folder: npm test  (or: node --test tests/calc.test.mjs)
//
// The page's calculate() solves for the time in one step (a formula). These tests check it with:
//   1. a second, independent method: a minute-by-minute simulation of the gases in the room;
//   2. a hand-worked example, with every number computed separately here;
//   3. a published rule of thumb (FEMA: 10 square feet per person gives about 5 hours of air);
//   4. edge cases and limits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Runs the calculation part of the page's script (everything before "---- The page ----") in a
// sandbox, and takes out calculate(), steps() and LIMITS. The page part needs a browser.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const calcPart = script.split("// ---- The page ----")[0];
const sandbox = {};
vm.runInNewContext(calcPart + "\nthis.out = { calculate, steps, LIMITS, duration };", sandbox);
const { calculate, steps, LIMITS, duration } = sandbox.out;

const BASE = {
  length: 4, width: 3, height: 2.5, furniture: 0, people: 2, mass: 70, met: 1,
  temp: 20, pressure: 101.325, o2start: 20.95, co2start: 0.04, rq: 0.8, o2limit: 16, co2limit: 4,
};
const near = (actual, expected, relative, what) =>
  assert.ok(Math.abs(actual - expected) <= relative * Math.abs(expected), `${what}: ${actual} should be within ${relative * 100}% of ${expected}`);

// Independent method: step through time one second at a time, keeping count of the moles of
// oxygen, carbon dioxide and everything else, and stop when a fraction crosses its limit.
// This uses no formula for x; it just does what the room does.
function simulate(v) {
  const air = v.length * v.width * v.height * (1 - v.furniture / 100) - v.people * v.mass / 1000;
  let total = (v.pressure * 1000) * air / (8.314462618 * (v.temp + 273.15));
  let o2 = total * v.o2start / 100, co2 = total * v.co2start / 100;
  const o2PerSecond = v.people * 3.5 * v.mass * v.met / 1000 / 22.414 / 60;
  const scale = 101.325 / v.pressure;
  const o2Limit = v.o2limit / 100 * scale, co2Limit = v.co2limit / 100 * scale;
  let seconds = 0;
  while (o2 / total > o2Limit && co2 / total < co2Limit) {
    o2 -= o2PerSecond;
    co2 += v.rq * o2PerSecond;
    total += (v.rq - 1) * o2PerSecond;
    seconds++;
    if (seconds > 1e8) throw new Error("simulation ran too long");
  }
  return { minutes: seconds / 60, first: co2 / total >= co2Limit ? "carbon dioxide" : "oxygen" };
}

test("the formula agrees with a second-by-second simulation, for many rooms", () => {
  // A repeatable random number generator (mulberry32), so a failure can be reproduced.
  let seed = 12345;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (a, b) => a + (b - a) * random();
  let checked = 0;
  for (let i = 0; i < 40; i++) {
    const v = {
      ...BASE,
      length: between(1, 5), width: between(1, 5), height: between(2, 3), furniture: between(0, 30),
      people: 1 + Math.floor(between(0, 6)), mass: between(20, 120), met: between(0.9, 6),
      temp: between(0, 35), pressure: between(70, 105), rq: between(0.7, 1), o2limit: between(10, 17), co2limit: between(2, 8),
    };
    const c = calculate(v);
    if (c.error) continue;
    const s = simulate(v);
    // One-second steps: allow two seconds of difference, or 0.01%.
    assert.ok(Math.abs(c.minutes - s.minutes) <= Math.max(2 / 60, c.minutes * 1e-4),
      `room ${i}: formula ${c.minutes} min, simulation ${s.minutes} min`);
    if (Math.abs(c.o2Minutes - c.co2Minutes) > 1) assert.equal(c.first, s.first, `room ${i}`);
    checked++;
  }
  assert.ok(checked >= 30, `only ${checked} rooms checked`);
});

test("a hand-worked example: 4 x 3 x 2.5 m room, 2 resting adults of 70 kg", () => {
  const c = calculate(BASE);
  // Air: 30 m3 minus two bodies of 0.07 m3.
  near(c.airVolume, 29.86, 1e-9, "air volume");
  // n = PV/RT = 101325 x 29.86 / (8.314462618 x 293.15)
  near(c.molesAir, 101325 * 29.86 / (8.314462618 * 293.15), 1e-12, "moles of air");
  near(c.molesAir, 1241.3, 1e-4, "moles of air, rounded");
  // Oxygen: 3.5 x 70 = 245 mL/min each, 490 mL/min = 0.49 / 22.414 mol/min.
  near(c.o2Rate, 0.49 / 22.414, 1e-12, "oxygen rate");
  // CO2 limit: x = (0.04 - 0.0004) / (0.8 + 0.04 x 0.2) = 0.0396 / 0.808
  near(c.co2Used, 0.0396 / 0.808, 1e-12, "x for CO2");
  near(c.co2Minutes, (0.0396 / 0.808) * c.molesAir / c.o2Rate, 1e-12, "CO2 minutes");
  near(c.co2Minutes, 2783, 1e-3, "CO2 minutes, rounded");
  // Oxygen limit: x = (0.2095 - 0.16) / (1 - 0.16 x 0.2) = 0.0495 / 0.968
  near(c.o2Used, 0.0495 / 0.968, 1e-12, "x for oxygen");
  assert.equal(c.first, "carbon dioxide");
  // The check line: at that moment the CO2 is exactly at the limit.
  near(c.co2End, 0.04, 1e-9, "CO2 at the end");
  assert.ok(c.o2End > 0.16);
});

test("FEMA's rule of thumb: 10 square feet per person (8 ft ceiling) lasts about 5 hours at rest", () => {
  // FEMA says this keeps carbon dioxide from building up for up to 5 hours. At 3% CO2 (where
  // NIOSH notes submarine crews were only slightly affected) the formula should give about 5 hours.
  const FOOT = 0.3048;
  const v = { ...BASE, people: 1, length: Math.sqrt(10) * FOOT, width: Math.sqrt(10) * FOOT, height: 8 * FOOT, co2limit: 3 };
  const hours = calculate(v).co2Minutes / 60;
  assert.ok(hours > 4 && hours < 6, `${hours} hours`);
});

test("lower air pressure means the oxygen limit is reached sooner", () => {
  const sea = calculate({ ...BASE, co2limit: 100 });
  const high = calculate({ ...BASE, co2limit: 100, pressure: 80 });
  assert.ok(high.o2Minutes < sea.o2Minutes);
  near(high.o2Limit, 0.16 * 101.325 / 80, 1e-12, "scaled oxygen limit");
  // At 60 kPa a 16% sea-level limit is 27% here, above the 20.95% in the air: no time at all.
  const veryHigh = calculate({ ...BASE, pressure: 60 });
  assert.equal(veryHigh.o2Minutes, 0);
  assert.equal(veryHigh.minutes, 0);
});

test("starting at or past a limit gives zero minutes, not a negative time", () => {
  assert.equal(calculate({ ...BASE, co2start: 5 }).minutes, 0);
  assert.equal(calculate({ ...BASE, o2start: 15 }).minutes, 0);
});

test("more people, more activity or less room each shorten the time, in proportion", () => {
  const one = calculate({ ...BASE, people: 1, mass: 1 }); // bodies of 1 kg take almost no room
  const two = calculate({ ...BASE, people: 2, mass: 1 });
  near(two.o2Rate, 2 * one.o2Rate, 1e-12, "oxygen rate doubles");
  assert.ok(calculate({ ...BASE, met: 2 }).minutes < calculate(BASE).minutes);
  assert.ok(calculate({ ...BASE, furniture: 50 }).minutes < calculate(BASE).minutes);
});

test("a room full of furniture and people is refused with a message", () => {
  assert.match(calculate({ ...BASE, furniture: 90, people: 100, mass: 300 }).error, /fill the whole room/);
  assert.match(calculate({ ...BASE, o2start: 99, co2start: 5 }).error, /more than 100%/);
});

test("each input at its smallest and largest allowed value gives a message or a finite, non-negative time", () => {
  let checked = 0;
  for (const [name, range] of Object.entries(LIMITS)) {
    for (const value of range) {
      const c = calculate({ ...BASE, [name]: value });
      if (c.error) { assert.equal(typeof c.error, "string"); continue; }
      assert.ok(Number.isFinite(c.minutes) && c.minutes >= 0, `${name} = ${value}: ${c.minutes}`);
      for (const [, math] of steps(c, "m")) assert.doesNotMatch(math, /NaN|Infinity|undefined/, `${name} = ${value}`);
      checked++;
    }
  }
  assert.ok(checked >= 24, `only ${checked} checked`);
});

test("the steps shown use the same numbers as the result", () => {
  const c = calculate(BASE);
  const text = steps(c, "m").map(([a, b]) => a + " " + b).join("\n");
  assert.equal(steps(c, "m").length, 10);
  for (const shown of ["29.86 m³", "1241 mol", "2783 min", "2904 min", "carbon dioxide reaches its limit first"]) {
    assert.ok(text.includes(shown), `steps should include "${shown}"`);
  }
  const feet = steps(calculate({ ...BASE, length: 3.048, width: 3.048, height: 3.048 }), "ft")[0][1];
  assert.match(feet, /^10 ft × 10 ft × 10 ft = 1000 ft³ = 28\.32 m³$/);
});

test("durations read naturally", () => {
  assert.equal(duration(0.5), "30 seconds");
  assert.equal(duration(59.6), "1 h 0 min");
  assert.equal(duration(125), "2 h 5 min");
  assert.equal(duration(4320), "72 h 0 min (3 days)");
});
