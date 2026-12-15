# Lessons

What this project taught, especially surprises and mistakes. Mark a lesson **(general)** if it applies beyond this project, and copy it to https://github.com/wzhang40/workbench/blob/main/LESSONS.md.

## Correctness

- **A published rule of thumb is a cheap independent check (general).** FEMA's "10 square feet per person for 5 hours" gave 5.1 hours from the page's formula, using a 3% carbon dioxide limit: a check from outside the code that needs no download.
- **Check a physical model with a dumb simulation (general).** A second-by-second count of moles, with no algebra, caught nothing here but would have caught each of four deliberate faults (a dropped term in either formula, 273 instead of 273.15, ignoring the shrinking gas); each made 3 tests fail.
- **Carbon dioxide, not oxygen, is usually the limit in a sealed room.** With default limits (4% CO2, 16% O2) the CO2 limit comes about 4% sooner; many people expect the opposite.

## Tools

- **Some editors write `×` in a file as the character itself.** The page then had non-ASCII characters without anyone typing them; page-check's ASCII note caught it, and a short script turned them back into `\u` escapes and HTML entities.
- **Only Chromium was available on the build computer** (the Playwright download hosts were blocked), so Firefox and WebKit run only on GitHub's computers.
- **Firefox sends no Playwright `request` event for a `file://` page,** while Chromium and WebKit do. A test that expects exactly one request (the page) should instead check that nothing else was requested, and count requests on an http server.
