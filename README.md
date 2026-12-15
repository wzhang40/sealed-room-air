# Sealed Room Air Time

How long can people breathe in a sealed room? Type the room's size, the number of people and how active they are, and the page works out how many minutes until the air becomes dangerous: oxygen too low, or carbon dioxide too high. Every step of the calculation is shown with its numbers, and everything updates as you type. One HTML file that works offline.

Live: https://wzhang40.github.io/sealed-room-air/ (or download `index.html` and open it in a browser).

- **One file, no dependencies.** Plain HTML, CSS and JavaScript, using the device's own font. It uses nothing that iPhone Lockdown Mode turns off.
- **Safe by design.** A Content Security Policy lets only the page's own script and styles run, matched by SHA-256 fingerprint. The page loads nothing, sends nothing, saves nothing, and never turns text into HTML.

**This is an estimate for learning and rough planning, not a safety device.** Don't rely on it where lives depend on it. Use a real oxygen and carbon dioxide monitor.

## How it works, in short

1. Air volume = room volume, minus furniture, minus the people's own bodies.
2. Amount of air (in moles) from the gas law, n = PV / RT.
3. Oxygen used: 3.5 mL per kg of body mass per minute for each MET of activity (1 MET is sitting quietly). The people breathe out 0.8 times as much carbon dioxide (the respiratory quotient).
4. The time for the oxygen to fall to its limit, and the time for the carbon dioxide to rise to its limit, each solved exactly. The shorter one is the answer.

[TUTORIAL.md](TUTORIAL.md) explains every step and line of code.

## The danger limits (defaults)

| Gas | Default limit | Why | Source |
| --- | --- | --- | --- |
| Carbon dioxide | above 4% | NIOSH's "immediately dangerous to life or health" level. At 5% signs of intoxication appear within 30 minutes; at 7-10% unconsciousness within minutes. | [NIOSH](https://www.cdc.gov/niosh/idlh/124389.html) |
| Oxygen | below 16% | Faster pulse and breathing, impaired thinking and coordination. Below 10%: loss of consciousness and death. (OSHA's legal minimum for work is 19.5%.) | [US Chemical Safety Board](https://www.csb.gov/assets/1/20/sb-nitrogen-6-11-03.pdf), [OSHA](https://www.osha.gov/etools/shipyard/ship-repair/confined-spaces/oxygen-deficient) |

Both limits can be changed. They are sea-level percentages; at other air pressures the page scales them by 101.325 / pressure, because the body responds to each gas's share of the pressure.

In ordinary rooms **carbon dioxide reaches its limit first**, before oxygen runs low.

## Limits

- **Allowed inputs** (anything else is refused with a message, and the last good result stays on screen, greyed out):
  - length, width and height: 0.1 to 1000 m (0.3281 to 3281 ft)
  - furniture and objects: 0 to 90% of the room
  - number of people: a whole number from 1 to 100000
  - body mass: 1 to 300 kg
  - activity: 0.5 to 20 MET
  - air temperature: -40 to 60 degrees C
  - air pressure: 30 to 110 kPa
  - oxygen at start: 1 to 100%; carbon dioxide at start: 0 to 20%
  - respiratory quotient: 0.7 to 1
  - oxygen limit: 1 to 100%; carbon dioxide limit: 0.01 to 100%
- **Perfectly sealed room.** No air leaks in or out, and nothing removes carbon dioxide. Real rooms leak, so they usually last longer.
- **Steady breathing.** Everyone uses oxygen at a constant rate. Fear, effort, heat and illness raise it; sleep lowers it slightly (about 0.9 MET). Children use more per kg but less in total.
- **Left out:** water vapour, the room warming up, and how the body slowly adapts or fails. The limits are where symptoms become dangerous, not where death is certain, and people differ.
- **Body volume.** A body is taken to be as dense as water (1000 kg per cubic metre).

## Checked against

- **A second method.** A second-by-second simulation of the gases, written separately in the tests, agrees with the page's formula to within 2 seconds for 40 random rooms.
- **A hand-worked example.** A 4 x 3 x 2.5 m room with two resting 70 kg adults: 1241 mol of air, carbon dioxide reaches 4% after 2783 minutes (46 h 23 min).
- **FEMA's rule of thumb.** FEMA says 10 square feet of floor per person gives enough air for up to 5 hours at rest. With an 8 ft ceiling and a 3% carbon dioxide limit, the page gives 5.1 hours. ([FEMA](https://www.fema.gov/faq/how-long-remain-shelter-place-room))

## What has been checked, and how

| Claim | How it is known |
| --- | --- |
| The calculation matches the simulation, the hand-worked example and FEMA | Tested automatically: `npm test` |
| Every input outside its range is refused, and the edges give finite answers | Tested automatically: `npm test` (all 28 range edges) and the browser tests |
| The page loads nothing, sends nothing, and shows no console errors | Tested automatically in Chromium; Firefox and WebKit on GitHub's computers |
| Works with what Lockdown Mode turns off removed | Simulated in the browser tests; not yet tried on an iPhone |
| Security policy, no HTML from text, no storage | Tested automatically: `npm test` runs page-check |

## How to edit

Everything is in `index.html`. The calculation is the `calculate()` function; the steps shown are in `steps()`. After changing the script or style block, update the fingerprints in the security policy:

```bash
node tests/page-check.mjs index.html --fix-fingerprints
```

## How to test

```bash
npm test                                   # the calculation and the safety rules (Node.js 18 or later only)
npm install && npx playwright install      # once, for the browser tests
npm run test:browser                       # Chromium, Firefox and WebKit
```

## Licence

MIT, copyright wzhang40. See [LICENSE](LICENSE).
