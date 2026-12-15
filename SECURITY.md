# Security

Sealed Room Air Time reads numbers, does arithmetic, and shows the result. It does nothing else.

## What it protects against

- **Input running as code.** The inputs are numbers, read with `.value` and turned into numbers with `Number()`. Results are shown with `.textContent` only, never as HTML. As a second lock, the Content Security Policy in line 5 of `index.html` lets only the page's own script and styles run, matched by SHA-256 fingerprint, and `require-trusted-types-for 'script'` makes Chrome and Edge refuse to turn text into HTML.
- **Data leaving the device.** The policy's `default-src 'none'` blocks every request and `form-action 'none'` blocks form submission. The browser tests check that the only request is for the page itself. The links in "Sources" go elsewhere only when clicked.
- **Data left behind.** Nothing is saved: no storage, no cookies, no downloads, no clipboard.
- **Bad numbers.** Every input is checked against its allowed range before any calculation. Bad input gives a message and leaves the last good result on screen. The tests check every range edge for finite results.
- **Changed dependencies.** The page has none. The test tool (Playwright) is pinned to an exact version with an integrity hash in `package-lock.json`, and the GitHub workflow pins its actions to commit SHAs, with read-only permissions.

## What it can't protect against

- **Wrong decisions from a wrong model.** The biggest risk is someone trusting the number in a real emergency. The page and README say plainly that it is an estimate for a perfectly sealed room, and list what it leaves out.
- **The browser and everything with power over it:** extensions, a compromised computer.
- **A changed copy.** Someone could host a modified `index.html` with different numbers. Compare the file's SHA-256 fingerprint with the one in this repository.
- **Framing.** A web page can't forbid other sites from showing it inside a frame without a server header (`frame-ancestors`), which GitHub Pages doesn't send. The page has no actions worth tricking someone into.

## Reporting a problem

Please report security problems privately. On GitHub, open this repository's **Security** tab and choose **Report a vulnerability**. If that option isn't there, open an issue asking for a private contact, and leave out the details of the problem.
