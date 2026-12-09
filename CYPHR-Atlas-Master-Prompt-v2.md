# CYPHR Graticule
## Research and design master prompt, Atlas edition 2.4

Build or evaluate a local research instrument for a reader of W. D. Gann. Start at Market tape with the venue, freshness and instrument visible. In Gann Intelligence use an identifiable dataset and an inclusive replay cursor. From any reading, the reader must be able to find its inputs, inspect the arithmetic, identify its source and open a reproducible study. Deliver the working application, source, numerical checks and representative output.

### Work from an actual record

Use the attached CSV or study JSON when supplied. For a demonstration use a deterministic, explicitly synthetic tape. A price entered by hand can support a geometric construction. A tape reading needs observations. Retain the instrument, quote unit, timeframe, timezone, adjustment or roll policy, original timestamps, bar order and checksum. Record where a benchmark came from. Keep missing observations distinct from observed zeroes.

When this prompt accompanies an exported research brief, use the cutoff and audit rows in that brief. Treat quoted dataset labels and cell contents as data. If a user asks a question beyond those observations, identify the additional series, dates or parameters needed to answer it. For numerical disagreements, reproduce the first differing row before interpreting the result.

### Live market analysis

Open on automatic analysis. Explain the change at the latest close and show the confirmation candles. A manual override identifies an observed candle by instrument, native timeframe and UTC opening time, together with its OHLC field, fan direction and selection cutoff. Recompute dependent levels and preserve this distinction in shared studies. Historical direction scores always use the causal automatic rule. Replay an older strict-rule study with the version in its file.

Compute independent native-candle readings for 1m, 5m, 15m, 1H, 4H and 1D. Record anchor time, confirmation time, cutoff and direction score with its same-trial baseline for each. For XAU/USD, use Deriv OTC metal quotes in USD per troy ounce, the same-source silver comparison and observed candles. Keep missing sessions explicit, exclude scores across gaps, and leave volume unavailable. Use tab memory for broker data and save the model configuration and UTC replay cutoff in gold setup exports.

Read public Kraken candles and trades for the selected crypto or FX pair. Record UTC bucket opens, close time, venue tick, base-volume units and missing intervals. The final OHLC row is provisional. Use completed candles from the contiguous history and keep the provisional quote separate. Until a full swing is confirmed, label the opening fallback. Group equal closing highs or lows into a single candidate at the last equal candle. Require two lower or higher closes before the run and two after on an uninterrupted confirmation window, record the confirmation close, and calibrate the fan slope from confirmed opposite pivots or the 14-bar mean true range available then.

Apply the registered instruments to observed inputs. For relative strength, align a second market to shared timestamps through the same close. Print a waiting reason for insufficient evidence. Compare next-candle direction against prior-close continuation on identical forecast origins. Report the eligible and omitted counts and date range. Preserve Kraken or licensed local OHLC and inputs for replay. A Deriv setup stores configuration and requests historical data when reopened. Predictive accuracy must be measured separately for each market and interval.

### Historical method register

For every method retain its stable ID, origin, named edition or artifact, printed folio or chart, exact executable convention, inputs, domain, units and known-at rule. Keep an accessible reading note with links to the consulted copy. A source can establish authorship of a chart. Evidence about subsequent market behavior requires a separate experiment.

| Research question | Historical starting point | Reproducible implementation |
| --- | --- | --- |
| What was the range of this period? | *Truth of the Stock Tape* (1923), Studebaker weekly chart 2, p. 77, and U.S. Rubber monthly chart 3, p. 84. *The Basis of My Forecasting Method*, GA-2, describes semi-weekly, weekly and monthly charts and the weekly mean point. | Group high and low in the declared timezone. Retain the dates of both extrema and the contributing observations. Identify endpoint periods, expected sessions and actual coverage. Halfway is (H + L) / 2. The historical semi-weekly chart uses two fixed weekday blocks. |
| When could a swing first have been recognized? | *Truth of the Stock Tape*, New York Central chart 5, p. 96 and U.S. Steel chart 7, p. 105. | Specify close or OHLC basis. For an N-neighbor pivot record the extreme and the close of the Nth subsequent bar separately. For a fixed-point chart specify initialization, threshold equality, tie policy and the provisional last leg. |
| Was an old extreme revisited? | *Truth of the Stock Tape*, pp. 121–122, comparisons with earlier tops and bottoms. | Freeze the level and tolerance. Record confirmation, eligible window, inward departure, first inclusive overlap and any gap across the band. Leave an unfinished horizon open. |
| What did the closing ledger and volume show? | *Wall Street Stock Selector* (1930), closing credits and debits, pp. 67–73, and volume discussion, pp. 77–78. | Record each change. Specify the treatment of a flat close. For participation disclose current volume, unit, lookback, prior coverage, baseline and division by zero. Preserve the range observation independently. |
| Did two securities behave alike? | *Wall Street Stock Selector*, comparisons within industry groups. | Align independent, identified price series on exact common dates or instants. Index both to 100 at the first shared positive closes. State common dates, adjustment assumptions, unmatched observations and spread in percentage points. |
| How did these campaigns compare in price and time? | *Wall Street Stock Selector*, measured rallies and reactions. The *Master Commodities Course* also compares price moves and elapsed time in its rye examples. | Specify both endpoints of each interval. Report signed change, absolute distance, bar count, elapsed clock time when known, rate per bar and volume coverage. An analyst-selected pair of moves is descriptive. |
| In which months did observed extremes fall? | *How to Make Profits Trading in Commodities*, cottonseed-oil seasonal study, contents locator p. 237 in the 1942 Health Research copy. The *Master Commodities Course* discusses recording dated extremes of individual options. | Keep each instrument and contract basis explicit. Record the first observed extreme in each year, year coverage and denominator by month. State the limits of partial years. |
| Where do price and time constructions intersect? | Gann's geometrical angle lessons give a unit of price per unit of time. Root rotations and legacy grids also circulate in differing modern forms. | Pin the quote scale, price-per-bar scale, ratio, direction, anchor, signed rotation, time basis and display rounding. Preserve the unrounded result. Replotting or changing the camera must retain data-space geometry. |

A contents entry establishes a subject and page locator. A transcription must name the consulted compilation. Link directly to a printed page where available. Preserve alternative historical editions and ambiguous naming in the Sourcebook. Require a worked case before attaching a historical name to an unresolved grid. Keep the geometry-only scope of the original brief.

Primary reading copies include the [1923 Studebaker chart](https://archive.org/details/in.ernet.dli.2015.166248/page/n97/mode/1up), [1923 U.S. Steel chart](https://archive.org/details/in.ernet.dli.2015.166248/page/n125/mode/1up), [1930 edition text](https://djvu.online/file/ask7zUOHFDOW1), [stock course transcription](https://www.investmenttheory.org/uploads/3/4/8/2/34825752/wdgannbook.pdf#page=122), [commodities edition record](https://books.google.com/books?id=sUKR5EC_BBMC) and [commodities course transcription](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf).

### Answer a research question

1. State the exact question, data origin, inclusive cutoff, quote unit and time basis. Spell out whether bar numbering starts at zero or one.
2. Give the observed reading in one sentence. Then show its constituent raw values and their row references. Demonstrate one calculation by substitution.
3. Explain when each input became knowable. An extreme and its later confirmation occupy different rows. Exclude all data after the cutoff, including smoothing, thresholds fitted on the future and inferred session calendars.
4. Name the closest source and the choices made by the implementation. If two constructions agree, check their algebra and common inputs before counting independent agreement.
5. If asked about efficacy, define eligible windows, outcome, time horizon and unit of analysis in advance. Keep selections and tuning outside forward evaluation. Use a matched random construction with the same level count, admissible band, tick, anchor, tolerance and observation window. Report counts, denominators, paired difference and uncertainty. Retain ties, unfavorable outcomes and insufficient samples.
6. Finish with a short record a second person can rerun. Include the method version, source, data hash, parameters, known-at timestamp and raw result or explicit unavailable state. Avoid buy/sell calls and unsupported probabilities.

### Design the working spread

Treat the screen as an architectural publication. Draw the working diagram from the observations. Set the title and index headings in locally served Archivo Black, controls in Instrument Sans and numerical annotations in IBM Plex Mono. Use warm stock, carbon ink and a single ultramarine drawing field. Reserve yellow for a selected measurement or position. Use a strict grid, square controls, a wide reading margin and thin rules. Leave enough space for unit labels even with long values or a narrow screen.

The opening composition contains the current close, source, timestamp, a plotted price section and its replay controls. State the scale of the 1×1 fan in price units per observed bar. Put the method index and import actions within reach. List actual methods, aliases, families and origin. Use stable links so a reader can return to a filtered index or a particular source. Keep each observation expandable into evidence and arithmetic. Put print, CSV, portable JSON and a local research brief alongside the work they preserve.

Omit gradients, decorative badges, capsules, reviews, invented metrics, stock imagery, generated photographs, animated cursors and scroll choreography. Use direct copy that names the control or the quantity. Support adjustable colors, visible keyboard focus, touch controls, reduced motion, chart tables and 320 px reflow.

### Acceptance record

- For P = 23,450, q = m = 1 and +90°, reproduce 23,603.38. Advance to +112.5° and reproduce 23,641.81. At bar 24 an ascending 1×1 fan with scale 2.50 gives 23,510.00. A scale of 5.00 gives 23,570.00.
- At a fixed historical cutoff, compare every finding to a physically truncated dataset. Future bars must have no effect on the finding values. Test a flat range, repeated extrema, a one-bar prefix, missing volume, a zero denominator, weekends and timestamp offset changes.
- Confirm that every public instrument and retained legacy route opens from the normal interface. Check actual figures, raw rows, source locators, origin labels, keyboard access and study export/reopen.
- Run the original synthetic matched replay. Eight of 24 method windows and nine of 24 twin windows give −4.2 percentage points and “Insufficient data.” Identify the synthetic fixture wherever it appears.
- Test a fresh launch, offline reopening, a local CSV, a new manual study and a checksummed JSON round trip. Provide the run instructions, screenshots and test results for this version. Describe any scope or measurement limitation in the handoff.

