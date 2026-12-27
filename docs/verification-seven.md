# Checking the seven chart calculations

Run these commands at the checkout root after installing the locked npm packages. The additional check uses the Python 3.10+ standard library and the project's existing Node and tsx tools. It requires no network or running server.

```sh
python3 scripts/verify-seven.py
node --import tsx --test tests/seven-verification.test.ts tests/seven.test.ts tests/core.test.ts
python3 scripts/oracle.py
```

## What the check establishes

**Arithmetic.** The [Python reference](../scripts/verify-seven.py) computes expectations from [version 1 inputs](../tests/fixtures/seven-v1.json). A [Node adapter](../scripts/seven-bridge.mjs) calls the actual chart functions on those inputs. A disagreement exits with a failing case. The check never rewrites the fixtures. The existing [engine vectors](../tests/fixtures/engine-v1.json) provide a separate check of the decimal primitives and spiral orientation.

**Attribution.** The local specifications are [the seven contracts, section 3](../CYPHR-Master-Prompt-v7.md#3--preserve-the-seven), [the lesson and anchor rules](core-seven.md) and [the market conventions](live-markets.md#from-trades-to-a-study). Golden Node is a house rule. The signed root conventions are modern constructions. This arithmetic comparison cannot establish historical authorship. The [source notes](research-price.md) identify what the recorded plates and lesson sheets support.

**Empirical value.** The inputs are synthetic. Agreement between calculations gives no estimate of forecasting skill, trading performance or statistical independence. A subsequent-outcome question needs a separate [paired evidence protocol](evidence.md).

## Worked examples

| Construction | Independent result |
| --- | --- |
| Signed rotation | At price 100 and quote unit 1, a 90° turn at multiplier 1 gives `(10 + 1/2)² = 110.25`. Solving back gives `180 × (10.5 − 10) = 90°`. |
| Square of 9 | At price 100 and quote unit 4, the scaled root is 5. An inward step gives `4 × (5 − 1)² = 64`. A −90° turn at multiplier 2 has the same displacement. The two readings count as one calculation family. |
| Price domain | At unit 1, a −1 step from 1 gives a root of zero and a valid price of zero. From 0.25 it gives a negative root and an unavailable price. |
| Quote scale and tick | At price 1 and quote unit 9, a −30° turn gives `9 × (1/3 − 1/6)² = 0.25`. With tick 0.50, the two tick indices are 0 and 1. Half-even selects index 0. One-place display independently gives 0.2. |
| Calibrated fan | From 100, three observed bars at 2 per bar on a falling 2×1 give `100 − 3 × 2 × 2 = 88`. A missing scale leaves the fan unavailable. |
| Replay | Two equal closing highs at indices 2 and 3 form a single high at 3. It becomes known at close 5. Low 98 at 6 becomes known at close 8. The measured unit then equals `(105 − 98) / (6 − 3) = 7/3` per observed bar. |

## Coverage and precision

The **cyphr-core-seven/1** dataset contains ten hand-checked root pairs, ten inverse inputs, six configured studies and a 19-close tape. A deterministic grid adds nine price, quote-unit and tick combinations crossed with three multipliers and 15 signed angle and step pairs. The run checks **415 pairs** in all. The grid includes sub-cent prices, FX quotes, dollar-to-cent conversion, the seven positive steps, negative steps and both sides of a zero-root boundary.

- All monetary inputs remain decimal strings. Python uses exact fractions for rational square roots and compares squared rational values to decide the domain. Irrational roots use 140 significant decimal digits. The TypeScript engine uses 220 guard digits in root calculations. Compare raw outputs and traces after half-even rounding to 50 significant digits, with exact string equality. Compare two-place engine displays and tick strings independently against the unrounded reference. The chart can show additional digits for finer exchange ticks.
- The inverse control returns a JavaScript number. Accept an absolute angular difference no greater than `2 × 10⁻¹⁶ × |reference angle|` in degrees, with exact equality at zero. If rounding crosses the lower root boundary, select the adjacent representable angle toward zero. Check that every inverse remains in the forward domain. Near zero, an angle expressed as a JavaScript number can only approximate some destination prices. The tolerance applies to the angle. Other checks use exact equality.
- The six studies cover all five opening periods, all seven fan slopes, direction, zero elapsed bars, 2–64 range sections at selected counts, UTC days, month and year clamping, linear zones and both letter maps. Symbol checks include the alphabet and stopping sums 11, 22 and 33. Symbol values contribute no price level.
- The tape begins at 23:00 UTC on 28 February 2024. Each open follows the preceding close after the initial 100. The wicks extend one unit beyond each end of the candle body. One hourly observation is missing before index 11. No candidate crossing that gap can confirm. The expected swing ledger is written by hand. The test compares each close with a physically truncated copy, including the attached source, then checks the event ledger, anchor, 18-significant-digit swing scale, fan, midpoint, wick distance, opening ladder and cutoff. A daily ladder requires the midnight open. This constructed tape tests observed bars without fetching or reconstructing a venue feed.

## Corrections covered by regression tests

[Focused tests](../tests/seven-verification.test.ts) reproduce half-tick and display ties that previously rounded upward, inverse angles lost to an eight-decimal cutoff, a spacing just beyond 4 accepted after binary conversion, an equal one-sided custom range, and premature rounding in ladder, box and zone arithmetic. The returned replay source now ends at the selected close and omits a manual choice made later. The numerical studies already used that prefix. Existing evidence manifests retain their engine identifier so their stored checksums remain reproducible.
