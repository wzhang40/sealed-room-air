# How it works

This walks through `index.html` from top to bottom: the physics first, then the code that shows it. Line numbers refer to `index.html`; `npm test` checks that every excerpt below still matches the lines it names.

## The idea in one paragraph

A sealed room holds a fixed amount of air. People breathing take oxygen out and put carbon dioxide in, at a steady rate. So the oxygen share falls and the carbon dioxide share rises, in a straight line over time (almost: see step 5). The page works out how much oxygen must be used before either gas reaches its danger limit, and divides by how fast it is used.

## 1. The safety lock

**Lines 5-5: the Content Security Policy**

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-...'; style-src 'sha256-...'; form-action 'none'; base-uri 'none'; require-trusted-types-for 'script'">
```

This line comes before any script or style. It tells the browser to run only the one script and one style block whose SHA-256 fingerprints match, and to load nothing else. See [SECURITY.md](SECURITY.md) and the [CSP standard](https://www.w3.org/TR/CSP3/).

## 2. The constants

**Lines 112-117: physical constants**

```js
const R = 8.314462618;            // gas constant, J per mol per K (exact in SI since 2019)
const MOLAR_VOLUME = 22.414;      // litres per mol of gas at 0 degrees C and 101.325 kPa ("STPD")
const SEA_LEVEL_KPA = 101.325;    // standard sea-level air pressure
const ML_O2_PER_MET = 3.5;        // 1 MET = 3.5 mL oxygen per kg of body mass per minute
const BODY_DENSITY = 1000;        // kg per cubic metre: a body is about as dense as water
const FOOT = 0.3048;              // metres per foot
```

- **R** is the gas constant, fixed exactly by the 2019 SI definitions ([NIST](https://physics.nist.gov/cgi-bin/cuu/Value?r)).
- **22.414 L per mol** is the volume of one mole of gas at 0 degrees C and sea-level pressure. Breathing rates in physiology are given at these conditions ("STPD"), so dividing by 22.414 turns litres of oxygen into moles, whatever the room's temperature.
- **3.5 mL per kg per minute** is the definition of one MET, the oxygen a resting adult uses ([Jette et al. 1990](https://pubmed.ncbi.nlm.nih.gov/2204507/)). Light activity is about 2 MET, moderate about 4.
- **0.3048 m per foot** is exact, by international agreement.

## 3. Air in the room

**Lines 150-154: the volume of air**

```js
  c.roomVolume = v.length * v.width * v.height;                          // m3
  c.furnitureVolume = c.roomVolume * v.furniture / 100;                  // m3
  c.bodyVolume = v.people * v.mass / BODY_DENSITY;                       // m3
  c.airVolume = c.roomVolume - c.furnitureVolume - c.bodyVolume;         // m3
  if (!(c.airVolume > 0)) return { error: 'The furniture and the people fill the whole room.' };
```

A 70 kg person takes up about 0.07 cubic metres. It matters only in small rooms, but it is real.

**Lines 155-156: the amount of air, from the ideal gas law**

```js
  c.kelvin = v.temp + 273.15;
  c.molesAir = (v.pressure * 1000) * c.airVolume / (R * c.kelvin);       // n = PV / RT, with P in Pa
```

The ideal gas law, PV = nRT, gives the number of moles n. Pressure is in pascals (kPa x 1000), volume in cubic metres and temperature in kelvin. Working in moles means temperature and pressure are handled once, here, and never again.

## 4. Breathing

**Lines 157-159: oxygen in, carbon dioxide out**

```js
  c.o2PerPerson = ML_O2_PER_MET * v.mass * v.met;                        // mL per minute
  c.o2Rate = v.people * c.o2PerPerson / 1000 / MOLAR_VOLUME;             // mol per minute, everyone
  c.co2Rate = v.rq * c.o2Rate;                                           // mol per minute
```

A resting 70 kg adult uses 3.5 x 70 x 1 = 245 mL of oxygen per minute. The **respiratory quotient** (RQ) is how many molecules of carbon dioxide come out for each molecule of oxygen used: about 0.7 burning fat, 1.0 burning sugar, and 0.8 for a mixed diet.

## 5. The limits, and solving for the time

**Lines 162-164: limits scaled for air pressure**

```js
  c.scale = SEA_LEVEL_KPA / v.pressure;
  c.o2Limit = v.o2limit / 100 * c.scale;                                 // fraction
  c.co2Limit = v.co2limit / 100 * c.scale;
```

The limits are measured at sea level. What the body feels is each gas's partial pressure: its share times the total pressure. At 80 kPa, keeping the same partial pressure as 16% at sea level takes 16% x 101.325 / 80 = 20.3%.

**Lines 165-172: the exact formulas**

```js
  const o2 = v.o2start / 100, co2 = v.co2start / 100, shrink = 1 - v.rq;
...
  c.o2Used = o2 > c.o2Limit ? (o2 - c.o2Limit) / (1 - c.o2Limit * shrink) : 0;
  c.co2Used = co2 < c.co2Limit ? (c.co2Limit - co2) / (v.rq + c.co2Limit * shrink) : 0;
```

Call **x** the oxygen used so far, as a share of all the air the room started with. Then, per mole of starting air:

- oxygen left = o2 - x
- carbon dioxide = co2 + RQ x
- all gas = 1 - x + RQ x = 1 - (1 - RQ) x, because RQ x of carbon dioxide replaces x of oxygen

So the oxygen share is (o2 - x) / (1 - (1 - RQ) x). Setting it equal to the limit L and solving:

L (1 - (1 - RQ) x) = o2 - x, so x = (o2 - L) / (1 - L (1 - RQ)).

The same for carbon dioxide gives x = (L - co2) / (RQ + L (1 - RQ)). If a gas is already past its limit, x is 0.

Without the shrinking (RQ = 1) these become the simple x = o2 - L and x = L - co2. With RQ = 0.8 the difference is about 1% (see [DECISIONS.md](DECISIONS.md), D2).

**Lines 173-176: from oxygen used to minutes**

```js
  c.o2Minutes = c.o2Used * c.molesAir / c.o2Rate;
  c.co2Minutes = c.co2Used * c.molesAir / c.o2Rate;   // x is measured in oxygen used, so divide by the oxygen rate
  c.minutes = Math.min(c.o2Minutes, c.co2Minutes);
  c.first = c.co2Minutes <= c.o2Minutes ? 'carbon dioxide' : 'oxygen';
```

x times the moles of air is the moles of oxygen used; divided by the moles used per minute, that is minutes. Whichever gas gets there first sets the answer.

**Lines 178-180: the check line**

```js
  const x = c.minutes * c.o2Rate / c.molesAir;
  c.o2End = (o2 - x) / (1 - shrink * x);
  c.co2End = (co2 + v.rq * x) / (1 - shrink * x);
```

Running the clock forward to the answer and computing both shares again should land exactly on the limit for the first gas. The page shows this as its last step, so a reader can see the algebra worked.

## 6. The page

**Lines 271-284: checking, then showing**

```js
function update() {
...
  const v = readInputs();
  const c = v && calculate(v);
  if (!c || c.error) {
...
    return;
  }
...
  resultLine.textContent = `About ${duration(c.minutes)} until ${c.first} reaches its danger limit.`;
```

`readInputs()` (line 247) checks every box against its range in `LIMITS` (line 120) and marks bad ones. If anything is wrong, the message shows and the last good result stays, greyed out.

**Lines 285-293: the steps, as text only**

```js
  const items = steps(c, unitBox.value).map(([what, math]) => {
    const li = document.createElement('li');
    const line = document.createElement('span');
    line.className = 'math';
    line.textContent = math;
    li.append(what + ':', line);
    return li;
  });
  stepList.replaceChildren(...items);
```

Every step is built from elements and `.textContent`, never from HTML text. The numbers come from the same `c` object as the result, so they can't disagree.

**Lines 307-308: live updates**

```js
for (const id of ids) fields[id].addEventListener('input', update);
update();
```

Every keystroke in any box recalculates everything. The arithmetic takes microseconds.

## How to verify it yourself

1. Take the default room (4 x 3 x 2.5 m, 2 people of 70 kg at rest) and redo each step with a calculator. Step 4 should give 1241 mol, step 8 should give 2783 minutes.
2. Run `npm test`. `tests/calc.test.mjs` compares the formula with a second-by-second simulation that just counts moles, for 40 random rooms.
3. Compare with FEMA's rule of thumb: a room of 10 square feet with an 8 ft ceiling for one person, with a 3% carbon dioxide limit, gives 5.1 hours; FEMA says about 5.

## How to change it

- **A different breathing model:** change `c.o2PerPerson` (line 157). Keep `steps()` in step with it.
- **A new input:** add an `<input>` with an id, add its range to `LIMITS` and a name to `NAMES`, and use `v.yourId` in `calculate()`.
- After editing the script or style, run `node tests/page-check.mjs index.html --fix-fingerprints`, then `npm test`.
