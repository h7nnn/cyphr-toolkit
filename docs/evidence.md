# Evidence Lab

Open **Evidence** to inspect the paired replay. Each column of the window map represents one anchor. Select a column and expand **Inspect OHLC and level coordinates** to follow both levels through the same four forward bars. Arrow keys select neighboring windows. The experiment record gives the sampling rule, eligible folds and all 16 prespecified ensemble results.

## Worked examples

| Synthetic replay | Construction | Fixed Null Twin | Paired difference | Fixed-pair 95% interval |
|---|---:|---:|---:|---:|
| Matched replay | 8/24 | 9/24 | −4.2 pp | −16.8 to +8.3 pp |
| Tied replay | 8/24 | 8/24 | 0.0 pp | −20.8 to +20.8 pp |

Both examples display **Insufficient data**. The matched replay has three discordant pairs. The tied totals include six discordant pairs, which explains the width of its interval.

Both fixtures start at 23,450 points and use four artificial one-minute bars per anchor. The deterministic OHLC generator uses independent per-window streams with generator seeds 3 and 57. These scenarios were selected for the requested teaching outcomes. OHLC generation uses its own price path and runs independently of null-level generation. Each exported row contains the actual OHLC values. The figures above come from scoring the records.

## Registered experiment

The question concerns the upper +90° modern rotation. The method and comparator use the same positive anchor, quote scale, eligible bars, horizon, percentage tolerance, tick grid and rounding. The observations use explicit UTC instants. The default fixed seed is 1729.

1. Transform the anchor by +45° and +135°. Find the first and last admissible ticks inside that closed band. Compute the +90° level using the shared decimal engine and snap to the nearest tick with half-even rounding. One upper tick is drawn for the comparator.
2. Derive a window stream using FNV-1a on the fixed seed and UTC anchor timestamp. Mulberry32 supplies 32-bit words. Rejection sampling draws a uniform integer tick. The complete experiment manifest records the fixed and ensemble seeds.
3. Compute a tolerance separately at each level as its absolute price times the declared percentage divided by 100. Count the first intersecting bar once per arm per window. Both endpoints of the tolerance band count. A cross from the previous close to the next open with a disjoint bar range enters the gap ledger. When both arms first touch in the same OHLC bar, the ledger marks their intrabar order unresolved.
4. Record the minimum distance between the level and the observed high–low ranges. Mean minimum distance uses every eligible window. Mean first-touch bar uses only windows in which that arm touched.

## Local walk-forward

Attach chronological OHLC in **Overview**, choose **Active dataset** in Evidence, freeze the inputs and select **Run walk-forward**. An optional positive spacing in minutes declares a continuous cadence. A gap on that cadence or an explicitly missing OHLC value excludes the complete pair. With observed-bar counting, each supplied timestamp is one observation. The original adjustment policy and data origin travel with the experiment.

The first forward partition begins at 50% of the data when enough history exists. Three sequential forward folds use expanding training and a preceding validation interval of about 12% of the data. Short data can generate fewer folds. A full horizon separates training, validation and forward scoring at their boundaries. The single fixed construction has no fitted coefficients. Each anchor receives a disjoint future window. Incomplete tails appear as exclusions. A strict two-sided close pivot at bar i becomes known at i + 2 and its earliest scoring bar is i + 3.

The primary unit is one paired anchor window. The 16 comparator seeds are averaged within each window. Percentile 95% intervals use 2,000 seeded draws with both arms aligned. The fixed-pair interval describes the visible twin. The ensemble interval and centered, two-sided bootstrap test support the decision rule. Resampling stays within forward folds. Independent generated windows use a mean block length of one. Local runs use circular stationary blocks with mean length max(2, ceil(cuberoot(N))). The bootstrap seed is 73129. The effective-window diagnostic divides fold size by one plus twice the initial positive sequence of paired-difference autocorrelations and sums across folds. The estimated block count is eligible windows divided by mean block length. [Politis and Romano, stationary bootstrap](https://doi.org/10.1080/01621459.1994.10476870)

The registered family has one construction and uses Holm-adjusted p-values. Local inference requires at least 80 eligible windows, 12 estimated time blocks, three nonempty forward folds and eight discordant fixed-twin pairs. These are explicit product defaults for this protocol. **Difference observed within this study** requires an ensemble interval excluding zero and adjusted p below 0.05. Adequate runs with other results display **Inconclusive within this study**. Synthetic and underpowered runs display **Insufficient data**. The inferential family is confined to the saved manifest. Selecting a result after exploring multiple manifests requires a separately registered joint comparison.

## Reproduction and checks

**Export experiment** downloads self-contained JSON containing normalized OHLC, source identity, engine/build version, SHA-256 checksums, eligibility and fold boundaries, event-level results and retained seed results. **Reopen experiment** rechecks the dataset, regenerates the manifest and its windows, scores the events and compares the complete result with the saved ledger. An altered bar, boundary or reported score produces a specific error. **Event CSV** includes the data origin, denominator context and per-window coordinates.

Run the research suite from the project directory.

```sh
node --import tsx --test tests/evidence.test.ts
```

The suite executes the same worker handler used in the application through a Node worker adapter. It covers both requested fixtures, an exported round trip, modified records, inclusive touches, separated gaps, missing data, zero denominators, chronological folds, pivot confirmation, coarse tick grids, Holm adjustment and superseded work. A 10,000-bar minute series yields 999 eligible pairs across three 333-window folds, with three incomplete tails. On the supplied cloud workstation, one warm Node 24.22.3 process scored this series in about 1.06 seconds. This timing measures the research engine in the lab.

Decision support only.
