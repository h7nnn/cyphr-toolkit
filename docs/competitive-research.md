# Comparing Gann research workflows

**Can another analyst reproduce a mark and tell when it became usable?** Compare a chart, a calculation and a replay of the same observations. A shared tool name is a poor test. A public Optuma script uses a volatility proxy for a three-point move. CYPHR can take three literal price units. Those thresholds can identify different turns on the same tape.

## Evidence and limits

Review date 21 December 2026. The research environment blocked the eight vendor sites with HTTP 403. The review used accessible source materials and did not test commercial installations. Current editions, entitlements, prices and absent features remain unverified.

**Vendor** denotes material published in the vendor’s repository. **Community** denotes a separately authored study or transcription. **Open** marks a question for evaluation. Product links are unverified starting points. The evidence column links the material actually read. A custom study establishes only that author’s approach.

## Comparison matrix

| Product and reference to check | Workflow | Evidence reviewed | CYPHR comparison and test |
| --- | --- | --- | --- |
| [Optuma](https://www.optuma.com/kb/tools/swings/gann-swing-chart-overlay/) | Swing overlays and rule definitions | **Community.** [Gann3PtMove](https://github.com/monch1962/optuma-custom-code/blob/2b3d65a58d185141903be91105de6e3594191177/Gann3PtMove.script) uses the highest 60-bar average true range over 500 bars as a proxy. Built-in swing defaults remain open. | [Three-point chart](research-price.md) uses a price threshold. Hold it at 3, then change prior volatility without changing the final leg. Inspect the threshold and confirmation bar in both workflows. |
| [Gannzilla](https://gannzilla.com/) | Square of Nine orientation and pricing | **Open.** Verify the center, first cell, direction, origin of degrees and whether readings select integer cells or interpolate prices. | Check the first nine cells and the root arithmetic separately. Record what a 180° move from 100 means, including any quote normalization. |
| [GannAnalyst](https://www.gannanalyst.com/) | Historical swing and angle drawings | **Open.** Establish the product version, which field sets the pivot, how equal extremes are handled and how slope is stored. | Compare [strict close pivots](../src/catalog-structure.ts) with [live equal-close runs](../src/live-anchor.ts). Repeat the test after resizing the drawing. |
| [Wave59](https://www.wave59.com/) | Combining time and price studies | **Open.** Check whether contributor formulas, source anchors and tolerances are available alongside an overlap. | In the [BTC lesson](core-seven.md), inspect four aligned tools, the three distinct calculations and the untouched wick. Look for duplicate formulas before counting agreement. |
| [Timing Solution](https://www.timingsolution.com/) | Cycle selection and forward evaluation | **Open.** Record the date where selection stops, which candidates were considered and what data can influence any fitted cycle. | Test date arithmetic separately from performance. Freeze a calendar and observation cutoff, then replace the future bars. CYPHR’s [paired experiment](evidence.md) evaluates a particular price rotation. Its score cannot validate a calendar cycle. |
| [TradingView](https://www.tradingview.com/support/solutions/43000518151-gann-fan-drawing-tool/) | Fan calibration, swing overlays and saved charts | **Vendor.** [Advanced Charts storage example](https://github.com/tradingview/saveload_backend/blob/2330b0a8c738dfca21ce8c57b137a44d6f56150d/README.md) handles chart layouts and templates. **Community.** A [Pine swing overlay](https://github.com/raghunathbhandari/ASJR/blob/4ee09ab97b390b9ba56149fc95209f3c21fb37b6/ASJR-Gann-Swing/README.md) marks confirmation separately from the earlier extreme. Neither source specifies the hosted fan’s current settings. | Save and reopen the same fan at a different aspect ratio. Check its numerical value, unit per bar, observation date and confirmation date independently. |
| [MotiveWave](https://www.motivewave.com/sdk/) | Custom studies and chart annotations | **Community.** A [Java SDK study](https://github.com/RauchenwaldC/motivewave-candlestick-pattern-study/blob/a80831b4f932af3dd59626f7096960ce8ff0e923/src/CandlestickPatterns.java#L414-L416) places a marker at a time/price coordinate and adds a pattern tooltip. It supplies no evidence of a particular built-in Gann rule. | Follow a mark to its inputs, units and first eligible bar. Try keyboard focus, touch and an exported table without relying on hover. |
| [Sierra Chart](https://www.sierrachart.com/index.php?page=doc/ACSIL_Members_Functions.html) | Custom study timing and replay | **Community transcription.** The [ACSIL reference](https://github.com/power-shift/sierrachart-acsil-docs/blob/fdfa176a14a1a99df3ccac044b7e841fb406675c/ACSIL_Members_Functions.md) describes bar closure, replay and angle functions. A [daily replay study](https://github.com/marcinm-dev/SierraChart/blob/7c2e5760f78704ca5c887f08b1f5a22ceec8f803/D1BarReplay/README.md) reconstructs partial higher periods from intraday data. | Replay through a partly observed week. Record which intervals contributed and which were complete. Change every future bar and compare the earlier values. |

## A common test tape

Record the product build, study author, native or add-on status, data source, timezone, session calendar, tick size, adjustment policy and every override. Use the same series and cutoff. If a product uses different data or definitions, describe the difference and leave numerical parity open. The numbers below are CYPHR reference results only.

| Test | Inputs | CYPHR reference |
| --- | --- | --- |
| Square and root | Price 100, quote unit 1, multiplier 1 | Center 1, east 2, next 3 to the northeast. +90° gives 110.25, +180° gives 121 and +360° gives 144. The first positive integer step also gives 121. |
| Lower boundary | −180° from 1, then from 0.25 | Modern rotation returns zero, then outside domain. The archived Vibration table returns zero in both cases. |
| Fan calibration | Start 100, rising, 2 points per bar, three observed bars | 1×1 gives 106 and 2×1 gives 112. Keep the anchors and scale fixed while resizing. |
| Fixed distance | Closes 100, 104, 102, 101, threshold 3 | A two-point retreat leaves the high open. The close at 101 confirms 104. |
| Equal closes | Closes 10, 11, 14, 14, 12, 11, 13 at uninterrupted intervals | Strict pivots reject the tied high. Live uses zero-based index 3, known at 5, first eligible at 6. |
| Session basis | Start 17 April 2025, advance one, use CYPHR’s synthetic closure on 18 April | Civil days reach 18 April. The next listed session is 21 April. This is a fixture calendar. |
| Replay | [Synthetic BTC lesson](../src/seven.ts), index 74, then 75 | The wick ends 6.50 short of 69,169. On the next observation the 1×1 moves to 69,181.50 and the square stays at 69,169. |

## Product priorities and remaining gaps

1. **Explain a disagreement on the chart.** Show the chosen rule, unit, raw coordinate and alternate convention side by side. Existing [root comparisons](sourcebook.md) cover a full turn versus a step. A useful extension would compare fixed and volatility-based reversal distances over the same bars, with a visible baseline window and unavailable state.
2. **Make a replay auditable.** Preserve the occurrence, confirmation and first eligible bars for each event. A replay passes when edits beyond the cutoff leave its readings unchanged. A missing interval in a required five-bar pivot must exclude both arms of a fixed-cadence experiment. [Eligibility tests](../tests/evidence-pivots.test.ts)
3. **Keep the surface traceable to observations.** [CYPHR's surface](../src/close-field.ts) smooths trailing closing prices. Verify that moving the camera leaves time, price and the score unchanged. A single close contributes 1 at its center and about 0.60653 one smoothing width away. Inspect the original high and low for any claimed touch. [Surface tests](../tests/surface.test.ts)
4. **Make a claim portable.** Restore a saved local experiment and compare inputs, exclusions, both denominators and results. A changed observation must fail verification. A setup-only gold export still needs its original provider data. [Export constraints](live-markets.md)

Before publishing a competitive ranking, attach a versioned manual section or dated capture to each claimed feature, retain the test inputs and record failed or unsupported comparisons. The [provenance register](method-provenance.md) identifies the historical claim each CYPHR method can support.
