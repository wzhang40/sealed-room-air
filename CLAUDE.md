# Notes for Claude

This project follows https://github.com/wzhang40/workbench/blob/main/PRINCIPLES.md (the `safe-dev-principles` skill). In order of priority: safety, the core function, simplicity, portability. MIT licence. Discuss proposed directions briefly before building, and record decisions in DECISIONS.md and lessons in LESSONS.md.

## This project

- **What it is:** a one-file web page that estimates how long the air in a sealed room stays below danger limits for oxygen and carbon dioxide, showing every step. Live at https://wzhang40.github.io/sealed-room-air/
- **Files:**
  - `index.html`: the whole tool. `calculate()` is the model, `steps()` the text of the steps.
  - `TUTORIAL.md`: how it works, with excerpts by line number
  - `tests/calc.test.mjs`: the calculation against a simulation, a hand-worked example, FEMA's rule of thumb and edge cases (Node only)
  - `tests/page.test.mjs`: safety rules, README limits and tutorial excerpts (Node only)
  - `tests/browser.test.mjs`: live updates, bad input, units and safety in real browsers (Playwright)
  - `tests/page-check.mjs`: copied from workbench/tools/page-check at commit 062ded3 (15 December 2026)
- **Before every commit:** `npm test` passes, and `npm run test:browser` passes in every engine available. After editing the script or style block, run `node tests/page-check.mjs index.html --fix-fingerprints`. After any edit to `index.html`, update TUTORIAL.md's line numbers and excerpts.
- **Must stay true:**
  - The README's input ranges match `LIMITS` in `index.html` (tested).
  - Every default limit and constant has a source named in the page and the README.
  - The page and README say it is an estimate, not a safety device, and list what the model leaves out.
  - The page loads nothing, sends nothing, saves nothing, and never turns text into HTML.
  - The README's "What has been checked" table matches what has actually been run.
