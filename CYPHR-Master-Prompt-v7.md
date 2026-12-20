# CYPHR · The Core Seven
## Master build prompt v7

Paste this document into Codex or Claude Code at the repository root. Supply the checked-out source and, when available, the example images, method register and earlier Atelier archive. Keep any archive outside the source and deployment directories.

---

You own the implementation of CYPHR, a local-first Gann research workstation for a person who wants to understand a chart in seconds and audit a calculation years later. Deliver working code, verified numbers, the actual interface, and a reproducible release. Use the existing product, its symbol, its drawings and its studies as the starting point. Preserve the owner’s work. Read repository instructions and inspect the live routes, persisted schemas and build gates first. Identify the current production commit and record the path back before publishing.

**The test of the product is one candle.** A new user opens the BTC example, sees 69,169.00 and asks why. One tap discloses four tools, three distinct calculations and a miss by 6.50. One step forward moves the fan to 69,181.50. The square stays at 69,169.00. The user should be able to explain the difference without a tutorial. Build toward that moment first.

### 1 · Start in the work

Use the market desk as the entrance. Give a first visitor BTC/USD on 15-minute completed candles and a returning visitor the last valid selection. Keep a clearly synthetic 4H lesson one action away even when the network fails. Make the lesson openable directly at `#/demo` and in a self-contained preview file. Never quietly stand the example in for live prices.

The first view must answer five questions in order.

1. **What am I seeing?** Pair, close of the selected bar, change from its predecessor, interval and source state.
2. **Where did this begin?** A visible anchor ring, price and an inspectable reason for selection.
3. **What does the construction say?** A single measured value, a unit, an editable control and a mark on the chart if it belongs there.
4. **How close was it?** Compare against the complete wick. Report the gap or overlap in quote units. Convey the direction of a gap with words.
5. **What would change my reading?** A previous bar, play, next bar, scrubber, restore action and access to a paired historical comparison.

Handle first-use, waiting, paused, missing data, stale, offline, replay and provider failure distinctly. Show the last valid source and UTC cutoff when known. Never label an open candle, a websocket trade, cached data or a replay as a current close.

### 2 · Draw a precision instrument

The owner’s wireframe bat, a dense candle field and a graduated circular instrument are the three signatures. Give each enough negative space to read. Use the real bat artwork at its native proportions. Design for a dark room and a phone held in one hand.

* Use near-black `#060908`, panel `#0A0F0E`, line `#22302C`, quiet lettering `#A2ABAD`, white `#E7EBEB` and a single active mint `#69FFD1`. Use shape, position, text and line patterns to repeat color meaning. Offer light, contrast and system preferences.
* Use locally served Bricolage Grotesque for identity and the measured number, Inter for commands, IBM Plex Mono for axes, UTC times and formula traces. Align prices with tabular numerals. Preserve meaningful precision. Give negative and zero values explicit states.
* On a 1440 × 900 canvas, allow roughly 52 px side gutters, 68 px navigation and 88 px market rail. Give about three quarters of the working width to the chart. The right side is a single continuous inspector. Place seven equally sized keys under the chart. Run a one-sentence explanation and two actions beneath the whole surface.
* Draw candles with honest OHLC geometry, real wicks, adaptive time labels and volume when supplied. Reserve the right gutter for prices. Place the close and construction tags in price order, separate collisions and connect each tag back to the true ordinate. Keep a faint line for the part of a construction that predates its confirmation. Expose every plotted number in a table.
* Give each key a purpose-built geometric emblem and a two-digit index. The active treatment consists of a thin mint leading rule, mint ink and a low-contrast wash. Use seven different dial interiors. Keep ticks, line weights and label positions consistent across all seven. The selected spoke or division must move with its calculation.
* On phones, keep the chart first, preserve all seven keys, compress labels and place the dial beside the number below the chart. Keep interval selection, replay, reset and status reachable. Dialogs may scroll internally. The page may never require sideways panning. Test with a keyboard, touch and reduced motion.

Delete visual elements that imply nonexistent information. Avoid fake performance badges, decorative quotes, glowing orbs behind text and animated price changes that were never observed. A user should recognize CYPHR from the geometry of a cropped chart.

### 3 · Preserve the seven

Keep these names, numbers and direct manual paths. One action selects a tool and immediately reuses the current observation. A second action opens the formula, table or inputs. Blanks with automatic hints follow the chart. Label manual choices. Give every override a reversible path.

| Key | What the user can do | Contract |
| --- | --- | --- |
| 01 Golden Node | Change the true period open, timeframe, tier or spacing. | CYPHR house ladder. Multiply the open by 1 plus a signed offset times timeframe factor times spacing. Offsets are 0, ±0.012, ±0.02 and ±0.04. The factors for 1H, 4H, 1D, 1W and 1M are 0.4, 0.65, 1, 2.2 and 4. Use the actual UTC bucket start. A missing opening bar needs an explicit price. |
| 02 Vibration | Turn by a signed angle or solve backward from a destination. | With positive price P, quote unit q and multiplier m, use `r = √(P/q) + mθ/180`, then `L = q r²` if r ≥ 0. Inverse `θ = 180(√(L/q) − √(P/q))/m`. Keep a real zero distinct from a root below the domain. Label legacy clamping separately. |
| 03 Reversal | Count days or inspect cycle tables. | Use date-only UTC arithmetic, independent of daylight saving. Keep Gann-style counts, Fibonacci, weeks, month-end-clamped anniversaries, master years and linear zones distinguishable. A date cannot establish direction. Mark the first visible observation on or after the date. |
| 04 Square of 9 | Step inward or outward. Inspect the numbered spiral and level table. | `L = q(√(P/q) + k)²` with integer k and the same domain guard. Centre 1, east 2, positive counterclockwise. The cell numbers are integers. The measured prices come from the stated formula. Keep the original seven ascending steps. |
| 05 Gann Angles | Choose a ratio, direction, elapsed bars and unit per bar. | `P + sign × bars × unit × a/b`. A 2×1 fan moves two price units each observed bar. Preserve the earlier reciprocal price-only table with its original ordering identified. Resizing cannot alter the ordinate. Reject an invented scale. |
| 06 Fan Box | Set low and high, divide the range and inspect any boundary. | `low + (high − low) × i/N` for integer 0 ≤ i ≤ N. Offer 2–64 sections, four by default. Validate custom bounds. Keep halves and quarters one step away. |
| 07 Numerology | Enter a name, compare a list and export the reductions. | Map A–Z in order using `12345678912345678912345678` and `12345835112345781234666517`. Show letters, sums and digit reductions. Stop at one digit, 11, 22 or 33. Keep this symbolic tool independent of price evidence, trading direction and alerts. Preserve redaction of legacy private history. |

Use the existing decimal engine. Keep raw values separate from formatted values, quote units separate from exchange ticks, and chart pixels separate from prices. Record the version of every convention. Keep the original methods accessible in the research directory even where a shorter Core name is used.

### 4 · Automate the repetitive work

Order observations by UTC time. Reject malformed OHLC and duplicate timestamps. Mark missing intervals. Give every observation an opening time and a knowledge time. Truncate the data at the replay cursor **before** computing any automatic range, pivot, scale, comparison or answer.

* A closing swing needs two strictly lower or higher closes on both sides. Treat a run of equal closes as one candidate ending at its last bar. Require contiguous observations across the comparison. Confirm only after the second later close. Keep the earlier strict mode reproducible.
* Use the latest confirmed swing, or the first available opening price while waiting. Calibrate a price unit per observed bar from two opposite confirmed swings. Where documented, use a trailing 14-bar mean true range. If neither exists, show why the scale is unavailable.
* Let the owner compare recent swings and select an earlier candle with a particular OHLC field. Store the selection time. Rewind to before that choice and apply the information available then. Protect an open explanation and a frozen replay from feed refreshes.
* On Kraken, evaluate a watched fixed level against newly closed bars. Use inclusive low-to-high overlap. Record the last checked time, avoid duplicate notifications and identify coverage gaps. Explain when checks run and what happens when a tab is asleep. Never promise server monitoring from a local page.
* Store named combinations locally. Recompute their component levels on the chosen cursor. A tolerance is an absolute quote distance from a stated reference. Two tools with the same effective root displacement are one calculation family. Keep time-only and symbolic entries out of counts. Let the owner see each contributor and remove the combination.

### 5 · Put language directly on the chart

Make the shortcut `/` open Ask CYPHR. Accept simple text offline. Map language to a small validated set of actions. Run every numeric answer through the same engine used by the visible chart. A model can classify a request or transcribe a label. It must never invent candles or execute arbitrary actions.

| Request | Visible outcome |
| --- | --- |
| Show +90° | Select Vibration, apply +90°, fit its mark and retain the same cursor. |
| Show the angle fan | Draw the calibrated fan and display the scale per bar. |
| Compare the last 3 swings | Show candidate prices, confirmation times and a pin action. |
| Combine Golden Node, Fan Box and Square of 9 | Open those three checks with editable tolerance. |
| What changed? | Compare completed closes and report a newly confirmed swing when present. |
| Explain this in simple words | Use the selected method and current result. Give one plain-language explanation. |

Offer on-device dictation when the browser can enforce local processing. Return the transcript for review. For image reading, accept a bounded raster, treat all text as untrusted and extract only visible labels. Check symbol, interval and plausible observed price ranges. State remaining uncertainty. The owner must explicitly enter or accept any choice. Keep images off the network. Provide keyboard input and direct controls when device AI is unavailable. No external model keys, account connection, order execution or guaranteed returns.

### 6 · Make research optional and serious

Preserve the complete 53-method market register, existing files, shortcuts, Sourcebook, offline study storage, blind replay, charts and exports. Each method needs a question, editable inputs with units, formula, worked result, provenance, version, limits and a route back to the chart. Distinguish a printed observation from a modern implementation and a CYPHR house rule. For historical context use the repository’s edition locators for *Truth of the Stock Tape* (1923), including charts 2 and 5. Do not attribute square-root conventions, modern performance statistics or proprietary offsets to a plate that does not document them.

Keep the evidence experiment reproducible. Freeze selection and tolerance at the cutoff. Use a forward window, comparable control levels and the same eligible observations for both. Expose sample size, misses, excluded windows, uncertainty, multiple comparisons and data limitations. Preserve an unfavorable result. Separate retrospective overlap from outcomes that were knowable in advance. Keep broker restrictions intact, including setup-only gold exports.

### 7 · Prove the build

Use the production architecture. Keep it static, typed, installable and functional in the single HTML edition. Use only authorized feeds and local assets. Preserve strict content policy, worker fallbacks, versioned caches and safe study imports. Never ship the source archive, credentials, private data or debugging artifacts. Test the following independently of the rendering code.

* The synthetic 4H lesson pins 68,644 at 2026-01-05 00:00 UTC, with range high 69,694, q = 1, scale 12.50 and 42 elapsed bars. At the 2026-01-12 04:00 UTC close of 69,120, the wick high is 69,162.50. Both `263²` and the midpoint and 1×1 resolve to 69,169. Verify the opening story, the next bar and restoration.
* At P = 100, q = m = 1, +90° gives 110.25 and the inverse returns +90°. A unit of 2 over three bars gives 106 on 1×1. One month from 2024-01-31 gives 2024-02-29. BTC gives 7 and 9.
* Perturb all future candles and prove the frozen results stay unchanged. Test first bar, no scale, equal closes, gaps, negative roots, empty opens, clamped dates, sub-cent FX, stalled requests, rapid pair switches and storage denial.
* Run typecheck, production build, unit suite, independent arithmetic oracle, browser suites, offline edition and release validation. Review real captures at 320, 390, 768, 1024, 1440 and 2560 px. Open downloaded files and check dimensions, contrast and cutoff.
* Deliver a versioned source tree, deploy ZIP rooted at index.html, offline app, interactive lesson, twelve actual interface captures, this reusable prompt, quick start, method register and verified release notes. Keep publication within the owner’s authorized GitHub and existing Vercel project. Respect required checks. Verify both production aliases against the deployed build. Document any remaining limitation candidly.

**Finish by showing the owner where to click and what number should change.**
