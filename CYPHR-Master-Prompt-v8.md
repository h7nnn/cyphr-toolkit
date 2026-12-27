# CYPHR Meridian · The Core Seven
## Master build prompt v8

Paste this document into Codex or Claude Code at the repository root. Supply the checked-out source and, when available, the example images, method register and earlier Atelier archive. Keep any archive outside the source and deployment directories.

---

You own the implementation of CYPHR, a local-first Gann research workstation for a person who wants to understand a chart in seconds and audit a calculation years later. Deliver working code, verified numbers, the actual interface, and a reproducible release. Use the existing product, its symbol, its drawings and its studies as the starting point. Preserve the owner’s work. Read repository instructions and inspect the live routes, persisted schemas and build gates first. Identify the current production commit and record the path back before publishing.

**The test of the product is one candle.** A new user opens the BTC example, sees 69,169.00 and asks why. One tap discloses four tools, three distinct calculations and a miss by 6.50. One step forward moves the fan to 69,181.50. The square stays at 69,169.00. The user should be able to explain the difference without a tutorial. Build toward that moment first.

### 1 · Start in the work

Use the market desk as the entrance. Give a first visitor BTC/USD on 15-minute completed candles and a returning visitor the last valid selection. Keep a clearly synthetic 4H lesson one action away even when the network fails. Make the lesson openable directly at `#/demo` and in a self-contained preview file. Never quietly stand the example in for live prices.

Relief, Instrument and Candles must answer five questions in order.

1. **What am I seeing?** Pair, close of the selected bar, change from its predecessor, interval and source state.
2. **Where did this begin?** A visible anchor ring, price and an inspectable reason for selection.
3. **What does the construction say?** A single measured value, a unit, an editable control and a mark on the chart if it belongs there.
4. **How close was it?** Compare against the complete wick. Report the gap or overlap in quote units. Convey the direction of a gap with words.
5. **What would change my reading?** A previous bar, play, next bar, scrubber, restore action and access to a paired historical comparison.

Handle first-use, waiting, paused, missing data, stale, offline, replay and provider failure distinctly. Show the last valid source and UTC cutoff when known. Never label an open candle, a websocket trade, cached data or a replay as a current close.

### 2 · Turn one close into a landscape

Begin on **Relief**. A white thread through black space records how the market closed. A single mint rule cuts across it at the calculated price. Put the actual close and its percentage change in the quiet space above, with the market at its left and the tool name and adjustment at its right. Place the result directly on its rule. Touch it to answer “How did we get this number?” Keep the first interaction available while rendering settles.

**Stage the composition.** At 1440 × 900 give the masthead about 72 px, the tools a narrow 218 px left margin, and the remaining width to one connected drawing. Let the foreground folds run under the foot of the margin. Let peaks fall away under the typography. Keep a horizontal transport close to the time axis. Give each of the seven tools a drawing derived from its construction. The spiral, dial graduations and division marks must agree from icon to chart to exported plate. Remove any line, light or motion without a job.

**Define the price plane before the sculpture.** Select a prefix ending at the effective close. Use at most the most recent 156 observed candles on a wide screen or 60 on a phone. Scale from their high and low with room for the last tick and for a flat tape. One function maps price to screen height. One maps observation index to horizontal position. Reuse them for the close trace, pointer, ticks, selected value and hit tests. Break the trace at missing intervals. The close trace is a separate, sharp SVG. Draw it last over a narrow dark keyline. A tilted camera must never shift a price. Keep arithmetic in decimal precision until display.

**Shape the landscape.** Take several progressively smoother copies of those closes. Interpolate a surface through the unfiltered section at depth zero. Change sampling offset, curvature, fold width and damping with distance. Place shallow ridges in the distance, a deep valley across the middle and a diagonal sweep near the viewer. Keep their silhouettes independent. Reflect only in the unlabeled margins. Work in real depth with occlusion. Use screen derivatives to antialias the contour lines and angle-dependent lighting to concentrate silver on a few crests. Let other areas sink into black. A static screenshot must still show where the slopes turn. Inspect both a volatile tape and a flat one.

**Make the distinction visible.** Every ridge beyond the white trace is an artistic transformation. Never count a ridge as evidence or imply additional observations, liquidity, a probability or a price forecast. The Relief control explains this. Indicate an off-scale measurement with an arrow. Give dates a vertical marker at the first eligible observation. Show letter values in words with no price line. The exact candle view remains one action away.

**Use type to separate the three jobs.** Set the quote and identity in locally bundled Tomorrow, using the lighter weight for large numerals. Use the existing text face for short commands. Use IBM Plex Mono for formulae, timestamp, units and tabular values. Give leading digits and decimal marks careful optical spacing. Use black #030505, off-white #F1F6F4 and electric mint #62FFD4. Reserve mint for computed marks, selection and controls that change the reading. A falling candle remains legible without a red warning. Keep light and high-contrast reading modes and verify printed output on white paper.

**Choreograph a measurement.** On a capable device settle the depth once at entry. Move the pointer to read the OHLC and UTC time of an observed bar. Only the shallow viewpoint and reflection respond. Select that bar to rewind. Scrub through the same history in each view. Keep the active method, interval, anchor settings, drawing, explanation, selected time and export in agreement. Render on demand, coalesce fast input and release GPU resources on navigation. Hide work outside the viewport. Honor reduced motion, software graphics and loss of WebGL. Keep a canvas projection and a keyboard-operable chart available. Never hijack the scroll wheel.

**Inspect the construction.** Instrument opens a real machined dial. Revolve a profile into a brushed metal case, engraved face and calibrated scale. Keep the pointer separate. Its shadow comes from its bearing. One control lifts the hand, scale and plate out of the case, then seats them again without changing an input. Reuse the graduation drawing in 3D, the plan view and the print plate. Let a horizontal drag or an arrow key change the setting. Zero degrees is east and positive rotation turns counterclockwise. A root increment advances 180° per step. Count days clockwise from noon. Place the Fan Box low at the bottom and high at the top. A spiral cell is an integer reference. Preserve master numbers on the letter paths.

**Check the original candle.** In Candles, keep the seven keys in order as a sticky index. Show actual wicks, gaps and volume when supplied. Separate colliding labels and connect them to their true ordinates. Differentiate the unconfirmed portion of the ray. Offer Contours as a separate study of the close and trailing simple means of 2 to 48 observed bars. Begin each line at its first full window. These related means provide context and never count as independent confirming tools.

**Compose for a thumb.** On a 390 × 844 screen give the quote a full-width row, put OHLC and the interval below it, and keep the tool and its setting together. Leave the center open for the landscape. Place all seven keys in a single bottom row. Preserve their accessible names when the visible captions shorten. Keep vertical scrolling native. Test long negative and fractional measurements, touch, arrow keys, focus return and open sheets down to 320 px.

**Reject an attractive failure.** Compare the rendered page with and without the mesh. The same close, cutoff, level, source state and explanation must survive. Check crest aliasing, accidental label collisions, misleading trend extrapolation, lost focus, loading states and narrow screens. Time a replay step before and after optimization. Measure main-thread time and frame completion separately. Record renderer, viewport and limitations. Check that the idle chart actually stops drawing.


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
* Run typecheck, production build, unit suite, independent arithmetic oracle, browser suites, offline edition and release validation. Review real captures at 320, 360, 390, 768, 1024, 1440, 1920 and 2560 px. Open downloaded files and check dimensions, contrast and cutoff.
* Deliver a versioned source tree, deploy ZIP rooted at index.html, offline app, interactive lesson, twelve actual interface captures, this reusable prompt, quick start, method register and verified release notes. Keep publication within the owner’s authorized GitHub and existing Vercel project. Respect required checks. Verify both production aliases against the deployed build. Document any remaining limitation candidly.

**Finish by showing the owner where to click and what number should change.**
