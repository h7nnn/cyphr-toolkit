# Core Seven · design, automation and research

The [export guide](export-cards.md) describes how the camera carries the cutoff, method values and chart to paper or screen. The [Meridian instruments](meridian.md) are available separately in Settings.

## Follow the same number through the product

The chart, dial, formula trace, table, local question and 4K image all reference one reading. That reading has a market, an interval, a closed candle, an anchor, an optional scale and an explicit set of controls. On the example, the owner can choose method 04 and open Explain to see each contributor to the price.

| Measurement | Substitution | Result |
| --- | --- | --- |
| Golden Node U1 | 69,085.20 × (1 + 0.012 × 0.65) | 69,624.06456 |
| Vibration +180° | (√68,644 + 180 / 180)² | 69,169 |
| Reversal | 5 January 2026 + 7 calendar days | 12 January 2026 UTC |
| Square of 9 +1 | (262 + 1)² | 69,169 |
| Gann Angles 1×1 | 68,644 + 42 × 12.50 | 69,169 |
| Fan Box | 68,644 + (69,694 − 68,644) × 2/4 | 69,169 |
| Numerology, BTC | Pythagorean 2 + 2 + 3 and Chaldean 2 + 4 + 3 | 7 and 9 |

The wick runs from 69,038.70 to 69,162.50. The nearest edge is 6.50 below 69,169. The close is 49.00 below the level. A close-to-level difference would give the wrong answer to “did the candle reach it?” The next bar moves the fan by 12.50. The input price for both root constructions stays fixed.

The fixture uses 96 deliberately generated four-hour bars. Index 74 is the starting observation. Both extremes and the fixed 12.50 scale are available by index 32 when the lesson pin appears. Changing to Auto lets the same data drive the closing-swing selector. The circular arrow restores the teaching pin.

## Interpret the drawing

* On Candles, an open ring identifies the anchor. A chartreuse rule leads to the selected calculation. The pale tag marks the close. A dashed comparison identifies an alternative. Narrow gaps between price tags are expanded for readability. Read the exact horizontal level where it meets the plotted series.
* The 1×1 ray describes price per observed bar. Its screen angle varies with zoom. A fan ratio of 2×1 moves twice that unit. The reciprocal Atelier price table answers a different question. It is included in the angle table with its ordering labelled.
* The Fan Box overlays a grid on the current viewport with horizontal lines at equal price fractions. The diagonal guides visualize the box. Use Gann Angles to measure price per bar. Use a fixed period when comparing different viewports.
* A date counts elapsed UTC days. A projected day on a weekend may correspond to a later observed session. Anniversary tables clamp the original day to the end of a shorter month. Linear zones assume one calendar day per degree, a house convention. Day counts cannot identify the direction of price.
* The symbolic paths trace letter values from 1 to 9. The two reductions stop at 11, 22 and 33. Names are A–Z after normalization. Paste a batch from Table. A name entered in a named study is saved with that study in this browser.

## Deliberate visual choices

The [close-density surface](close-field.md) places a silver wireframe against black. The chartreuse section follows one analytical price when available. The candle plot uses the same accent for the selected measure. The OHLC rail and candle table preserve direction without color. The seven tool keys and the method directory share a set of geometric SVG marks.

The selector keys remain in the same order across devices. The dial changes construction for each tool. Drag horizontally in increments or focus it and use the arrow keys. A click opens values. On screens 880 px and narrower the inspector moves below the chart. Under 701 px the market rail breaks into two rows. At narrow widths the seven short labels mean Golden Node, Vibration, Reversal, Square of 9, Gann Angles, Fan Box and Numerology in that order. Screen readers receive the full names.

## What the automation can know

1. **Automatic anchor.** A candidate closing swing needs two closes on each side and uninterrupted timestamps. Equal closes form a single run. Confirmation arrives two observations after the run ends. A manual choice has a separate selection time. Before that time the view uses only the previous automatic rule or the example pin.
2. **Calibration.** Use the absolute price change per observed bar between confirmed opposite swings. Fall back to the 14-bar mean true range when available. The opening price is a temporary anchor while the first swing is pending. Enter a manual value to study a different unit. A manual price or bar count can detach the fan from the visible candle.
3. **Custom inputs.** An explicit hypothetical value persists while scrubbing until it is cleared. It is an assumption made by the user. It does not enter the automated history test. A price-only combination in Combine recalculates at the cursor and uses a separate absolute tolerance. The headline uses exact agreement. Its family count collapses equivalent signed root shifts. Correlation can still exist across different families.
4. **Questions.** A fixed command parser works with no model. Unknown phrasing can use an already available browser LanguageModel to classify the request into permitted actions. Any numbers come from the engine. Image transcription is tentative. Symbol, interval and range are checked against visible history. It never changes prices. Local-only speech returns words for editing. None of these features sends user content to a remote AI endpoint.
5. **Watches.** An in-page timer selects one of at most twelve rules every 15 seconds. One fresh response can check all matching rules. Data comes from the public Kraken candle endpoint. Stored times advance on completed observations. If the earliest retained bar is later than the next expected bar, the result warns of partial history. A watch can miss periods outside provider history. It has no background or push guarantee.
6. **Portability.** Named combinations and watch choices use local browser storage. The separate research archive uses IndexedDB. Browser profiles or different origins do not share those records. Use the supported research exports and keep backups. Gold follows the provider-specific limits in the market guide.

## How to verify a claim

Open **Evidence**, freeze an observation and compare the construction with the paired control. Look at the number of eligible events and the control result before judging any difference. Inspect the first event candle by candle. Revisit a missed level and look for any selection that used a later bar. A visible overlap is an observation. Measuring predictive usefulness needs genuinely unseen data, time-aware selection, realistic costs and a declared test.

For printed evidence see [Sourcebook](sourcebook.md) and [research notes](atlas-research.md). For the mechanics see [price constructions](research-price.md), [market feeds](live-markets.md), [tape studies](research-tape.md) and the [paired evidence protocol](evidence.md). The published *Truth of the Stock Tape* chart references support period and swing observations. The exact rotations used here are modern mathematical conventions. Golden Node is a CYPHR house rule. Numerology is a restored Atelier feature with no weight in market research.

## Implementation map

| Area | Owner in the source tree |
| --- | --- |
| Shared decimal contracts, cursor and groups | `src/core.ts` and `src/seven.ts` |
| Swing history, manual field selection and scale | `src/live-anchor.ts` and `src/anchor-choice.ts` |
| Surface, section and camera | `src/close-field.ts`, `src/field-renderer.ts` and `src/field-view.ts` |
| Local study and candle coordinates | `src/chart-tape.ts` and `src/seven-coordinates.ts` |
| Drawings, instrument and export | `src/seven-art.ts` and `src/seven-print.ts` |
| Mounted chart, input controls and dialogs | `src/seven-view.ts` and `src/seven.css` |
| Command classification and watches | `src/seven-ask.ts` and `src/seven-watch.ts` |
| Symbolic calculations | `src/symbols.ts` |
| Local acceptance checks | `tests/seven.test.ts`, `scripts/oracle.py` and `scripts/seven-browser.mjs` |

The versioned test script takes seven study captures, a trace, an Ask screen, a combination, a phone view and the native 4K plate. Run `npm run reference` to generate the 53-entry research companion from the actual registry and default calculations.
