# What the historical sources support

Use the method ID in [the catalog](../src/catalog.ts) to identify the calculation. Two names can describe the same arithmetic, and the same name can describe different arithmetic. The clearest example is Square of Nine. At a price of 100 and unit scale, one root step gives **121**. A full turn gives **144**.

Of the 53 market methods, the catalog classifies **1 as primary, 26 as modern Gann-derived, 21 as mathematical and 5 as house rules**. The symbolic tool is separate. This review compares the code with the [edition notes](atlas-research.md), [plate records](sourcebook.md), [source index](../src/atlas-sources.ts) and [Atelier v18.2 replay](migration-ledger.md).

The external scans and transcriptions were unavailable for a fresh inspection. The links below preserve the earlier readers’ locators. A chart documents a drawing, a passage documents the example it describes, and a contents entry establishes only a topic. A software archive establishes how an earlier program calculated a result.

## The seven chart controls

| Control | What can be attributed | What CYPHR calculates |
| --- | --- | --- |
| 01 Golden Node | CYPHR house rule. Atelier opening ladder. | Applies signed offsets of 1.2%, 2% and 4% to the period open, with timeframe and spacing factors. The factors belong to CYPHR. |
| 02 Vibration | Modern root rotation. The archive has a different lower boundary. | For price `P`, quote unit `q` and multiplier `m`, use `r = √(P/q) + mθ/180` and `L = q × r²`. A negative intermediate root is outside the modern domain. |
| 03 Reversal | Calendar arithmetic and presets inherited from Atelier. The name alone supplies no historical authority for the list. | Counts from an anchor date. The chart counts UTC days, while month and year offsets clamp at month end. An elapsed date has no implied price direction. |
| 04 Square of 9 | Modern root steps. Integer cell numbering is a separate drawing convention. | Adds signed integer `k` to the normalized root. At the same anchor and quote unit, `k = 1` and a 180° rotation at multiplier 1 produce one calculation. |
| 05 Gann Angles | A compiled lesson gives a price increment per time interval. | Uses signed price per observed bar times the ratio and bar count. Automatic pivot selection and scale estimation are CYPHR rules. The archive also has a price-only table. |
| 06 Fan Box | A compiled example supports a midpoint. Arbitrary equal divisions are mathematical extensions. | Takes boundary `i` of `N` at `low + (high − low) × i/N`. The diagonal guides do not supply a price-per-bar scale. |
| 07 Numerology (`numerology`) | Restored Atelier feature, separate from the market register. | [Letter maps](../src/symbols.ts) and the stopping values 11, 22 and 33 are implementation choices. The results carry no price, direction or evidence weight. |

See [chart calculations](../src/seven.ts), [decimal engine](../src/core.ts) and [worked lesson](core-seven.md). In particular, the chart’s Vibration control uses the modern domain even though the archive’s Vibration table clamps.

## Methods with a related historical reading

The [source index](../src/atlas-sources.ts) connects 17 methods to at least one historical reading. Only the period high–low record carries the catalog’s primary label. The middle column limits the historical claim. The code defines the behavior in the last column.

| Method ID | Recorded observation and locator | Implementation decision |
| --- | --- | --- |
| `period-range-chart` | W. D. Gann, *Truth of the Stock Tape* (1923), [Studebaker weekly, chart 2, p. 77](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA77) and [U.S. Rubber monthly, chart 3, p. 84](https://archive.org/details/in.ernet.dli.2015.166248/page/n104/mode/1up). [GA-2](#compiled-lessons) gives the weekly mean point and half-week groups. | Group observed highs and lows by local date, keep earliest ties and report missing coverage. Monday–Wednesday and Thursday–Saturday are historical groups. Sunday exclusions and session checks are explicit. |
| `swing`, `ohlc-swing` | *Truth*, [New York Central, chart 5, printed p. 96](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA98), joins selected dated extremes. The scan image is PA98. | Strict two-sided close pivots and counts of opposite directional bars are separate reconstructions. The live anchor additionally handles runs of equal closes. |
| `three-point-chart` | *Truth*, [p. 104](https://archive.org/details/in.ernet.dli.2015.166248/page/n124/mode/1up) and [U.S. Steel, chart 7, p. 105](https://archive.org/details/in.ernet.dli.2015.166248/page/n125/mode/1up), movements of three points or more. | Ordered closes, running extrema, inclusive threshold, configurable distance and a provisional final leg. Three price points and three bars are different tests. |
| `prior-extreme-retests` | *Truth*, [ch. XXII, pp. 121–122](https://archive.org/details/in.ernet.dli.2015.166248/page/n141/mode/2up), compares old highs and lows. | Strict neighboring highs or lows, confirmation delay, departure, tolerance and first later overlap within a horizon. A gap can cross a level without touching it. |
| `count` | *Wall Street Stock Selector* (1930), [ch. IV, pp. 44–47](https://archive.org/details/in.ernet.dli.2015.166248/page/n256/mode/1up), compares chart timescales. [May rye](#compiled-lessons) distinguishes market and calendar days. | Anchor is count zero. Select civil days, sessions, months or years. Calendar coverage, session rolls and month-end policy affect the result. |
| `relative-strength` | *Selector*, [ch. IV, pp. 49–50](https://archive.org/details/in.ernet.dli.2015.166248/page/n260/mode/1up), compares motor stocks. | Rebase both series to 100 at the first matched observation. The difference is in percentage points. |
| `volume-range` | *Selector*, [ch. V, pp. 77–78](https://archive.org/details/in.ernet.dli.2015.166248/page/n288/mode/1up), relates U.S. Steel movements to volume. | Divide current range and volume by their respective means over preceding bars. Missing volume and zero baselines have separate outcomes. |
| `close-balance` | *Selector*, [ch. V, pp. 67–73](https://archive.org/details/in.ernet.dli.2015.166248/page/n283/mode/1up), tracks consecutive closing credits and debits. | Equal closes reset a run. The first threshold crossing and continued changes are distinguished. |
| `campaign-comparison`, `overbalance` | *Selector*, [pp. 23–24 and 77–78](research-tape.md), and [May rye](#compiled-lessons) compare reaction size and duration. | Campaign volume excludes the starting bar. Overbalance divides current amplitude and duration by separate prior maxima in the same direction. |
| `half`, `extremes` | [May soybeans](#compiled-lessons) gives a midpoint. *45 Years in Wall Street* (1949), [ch. IV table as recorded here](atlas-research.md#percentage-base), illustrates an increase from a low. | Eighths, fractions of a selected endpoint and interpolation within a range are distinct. At 40.56, a quarter is 10.14 while a 25% increase gives 50.70. |
| `fan`, `scale-lens`, `square-grid` | [Monthly grain example](#compiled-lessons) specifies one cent per month for a rising 45° ray on that scale. | A calibrated fan, conversion to bar counts and a configurable price/time lattice extend that principle. Changing screen aspect ratio changes the apparent angle. |
| `seasonal-extremes` | [Record of High and Low Dates](#compiled-lessons) describes keeping dates by commodity option. The [Health Research contents](https://books.google.com/books?id=sUKR5EC_BBMC) list a wheat study on p. 93. | Earliest tied extreme per local year, month coverage and an optional twelve-month denominator are local rules. A contract roll can change the result. The contents give no frequencies. |

### Compiled lessons

The lesson numbers refer to these compilations. Their pagination and transcription may differ from the original sheets.

* *Master Stock Market Course*, [The Basis of My Forecasting Method, GA-2, compilation p. 119, PDF p. 122](https://www.ganngrids.com/__static/cad49e14ae74c1e3f140c1a941a1e0d3/w-d-gannmasterstockmarketcourse.pdf#page=122). See the [period chart notes](research-price.md).
* *Master Commodities Course*, Wheels in the Sky transcription. [May rye, GrM-22, compilation p. 61](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=64), [May soybeans, p. 65](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=68), [Record of High and Low Dates, p. 84](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=87) and [chart 8 discussion, p. 122](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=125). Each PDF page is three higher than the compilation folio.

## Methods with software or mathematical provenance

The available historical records do not establish these exact formulas. **Modern** identifies a Gann-inspired convention. **Math** identifies an arithmetic construction. **House** identifies a CYPHR choice.

| Method IDs | Kind | Distinguishing convention |
| --- | --- | --- |
| `rotation`, `vibration`, `sq9` | Modern | Continuous root shift, clamped archive table and seven positive integer steps respectively. |
| `compare`, `doctrine` | Modern | Compare two anchors under one formula or two formulas at one anchor. |
| `hex`, `sq12`, `sq5`, `grid` | Modern | Divide steps by √6, √12 or √5. The mixed grid combines root, hexagon and rotation rows. Replay policies differ for negative roots. |
| `angles` | Modern | Archival direct and reciprocal multipliers. At price 100 the direct row labeled 1×8 gives 800, with no elapsed bars. |
| `pts`, `bt` | Modern | Pair dates with fractions of a 360-count range. The projection ledger adds elapsed-only rows. It does not score outcomes. |
| `pst`, `tpe`, `sq144` | Modern | Linear offsets by count and scale. Lower results are floored or suppressed according to the selected table. The 144 price and time sets are independent. |
| `oct`, `sqr`, `range` | Math | Powers of two, root multiples and reciprocals, and extensions of the high–low span. |
| `fanbox`, `wheel` | Math | Map a division or fraction of a turn to a linear price interval. |
| `reversal`, `perm`, `cyc`, `fibtime` | Math | Archive presets, mixed long counts and anniversaries, calendar year offsets, and Fibonacci multiples. |
| `qt`, `em`, `year-fractions` | Math | Quarter-cycle counts, fractions of 360 counts and fractions of an actual anniversary span. A leap year can affect the last of these. |
| `mass`, `dz`, `sync` | Math | Rank dates by contributing sets, draw ±3-count windows or match two projected dates within three civil days. |
| `lm` | Math | Absolute deviations of supplied level/extreme pairs. Any projected spread depends on the selected pairs. |
| `golden`, `alert`, `backtest` | House | Opening ladder, proximity to an observation and one-range overlap across six non-anchor levels. |
| `conf`, `heat` | House | Search near a target or group prices by bounded span. Duplicate formulas can produce multiple rows. Family counts do not establish statistical independence. |

Check [prices](../src/catalog-prices.ts), [time](../src/catalog-time.ts), [combined methods](../src/catalog-combined.ts) and [structure](../src/catalog-structure.ts) for defaults and legacy policies. For a contemporary comparison, [ASJR’s study notes, §3](https://github.com/raghunathbhandari/ASJR/blob/4ee09ab97b390b9ba56149fc95209f3c21fb37b6/Gann%20Ideas/GANN_STUDY_NOTES.md) also use two root units per turn. They specify a positive lower root. CYPHR accepts zero as a boundary. This comparison documents modern usage only.

## Extensions and unresolved names

* The [closing price surface](../src/close-field.ts) is a CYPHR visualization. It smooths the observed closes through the selected cutoff. A point inside the window can reflect closes on both sides. Its height cannot establish an earlier trading signal, a wick touch, or volume.
* Square of 4, 52 and 90 still need a dated source, orientation, numbering, units and worked coordinates. A named Murrey frame also needs an explicit selection rule. The [configurable grid](sourcebook.md) can represent a hypothesis while attribution remains open.

## Three checks before citing a result

1. **Reproduce the printed arithmetic.** The compiled soybean midpoint is `(436.75 + 201.50) / 2 = 319.125` cents per bushel. Halving only the high gives 218.375. Preserve the endpoints and price unit.
2. **Record when the observation became usable.** For closes 10, 11, 14, 12, 11, 13, 12, the strict high at index 2 is confirmed at 4. The first eligible forward bar is 5, using zero-based indices. The historical swing drawing alone cannot determine this delay.
3. **Keep outcome evidence separate.** The [paired synthetic replay](evidence.md) records 8 of 24 method touches and 9 of 24 control touches. It is a teaching example. A claim about unseen prices needs a frozen rule, matched eligible windows, a comparator, exclusions and uncertainty.
