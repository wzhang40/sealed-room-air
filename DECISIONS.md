# Decisions

Major decisions in this project, newest last. Small, obvious choices don't need an entry. Principles: https://github.com/wzhang40/workbench/blob/main/PRINCIPLES.md

## D1. What "survive" means: time to a danger limit (2026-12-15)

- **Context:** The request was "number of minutes people can survive". There is no single, sourced line between surviving and dying; effects grow gradually and differ between people.
- **Options:** (a) time to death, from lethal concentrations: poorly sourced, varies widely, and invites false confidence; (b) time to a recognised danger limit, with the limits editable; (c) several times for several limits: more numbers, more UI.
- **Decision:** (b). Defaults are carbon dioxide above 4% (NIOSH IDLH) and oxygen below 16% (US Chemical Safety Board, citing the Compressed Gas Association: impaired thinking and coordination). A short table of effects on the page helps people choose other limits.
- **Trade-offs:** The answer is shorter than the time to death, which is the safe direction for an estimate. Revisit if a well-sourced lethal threshold is wanted as a second line.

## D2. Exact formula for the gas fractions, not the simple linear one (2026-12-15)

- **Context:** People take in more oxygen than they breathe out as carbon dioxide (respiratory quotient about 0.8), so the total gas slowly shrinks. The simple formula (change in % = volume used / room volume) ignores this.
- **Options:** (a) the linear formula: one line simpler, about 1% off; (b) the exact solution for an ideal gas, one more term in each formula; (c) a time-stepping simulation in the page: more code, and the steps would be harder to show.
- **Decision:** (b) in the page, and (c) in the tests as an independent check.
- **Trade-offs:** The formulas carry a "(1 - RQ)" term that needs explaining. Water vapour and temperature rise are still left out, and listed as limits.

## D3. Oxygen use from body mass and METs (2026-12-15)

- **Context:** Oxygen use per person sets the whole answer.
- **Options:** (a) one input, litres of oxygen per minute: direct, but few people know theirs; (b) body mass and activity in METs, using the standard 1 MET = 3.5 mL O2 per kg per minute (Jette et al. 1990); (c) a fixed list of activities.
- **Decision:** (b), defaulting to a 70 kg adult at 1 MET (0.245 L per minute), with a hint of what 1, 2 and 4 MET mean.
- **Trade-offs:** 3.5 mL/kg/min is an average; real resting use varies by about 20% between people, and is lower per kg for heavier people. Listed in the README.

## D4. Limits scaled by air pressure (2026-12-15)

- **Context:** Published limits are percentages at sea level, but the body responds to partial pressure. At 2000 m altitude, ordinary air already has the oxygen pressure of 16.5% at sea level.
- **Options:** (a) ignore pressure: wrong at altitude; (b) scale each limit by 101.325 / pressure; (c) drop the pressure input: hides the problem.
- **Decision:** (b), shown as its own step.
- **Trade-offs:** People who live at altitude are acclimatised, so the scaled oxygen limit is cautious for them. Their limit can be lowered by hand.
