# Live market tape

Atlas 2.4.0 runs as a static HTTPS application. The Live screen requests the selected market directly from Kraken for crypto and FX, and from Deriv for XAU/USD. The public endpoints require no account, API key or paid data subscription. Access and delivery depend on the venue, the network and the browser. Hosting charges, if any, depend on the chosen host.

## Gold and simultaneous timeframes

Select **Open gold** or **Gold · XAU/USD**. The price is a Deriv OTC broker quote in US dollars per troy ounce. The read-only public WebSocket supplies live quotes, native candles and XAG/USD for relative strength on shared timestamps. It requires no account or API key. The quote carries its own venue timestamp. New trades on Kraken and new broker quotes on Deriv update independently of closed-candle analysis. [Deriv market data](https://developers.deriv.com/docs/data/ticks-history/) · [Deriv ticks](https://developers.deriv.com/docs/data/ticks/)

The timeframe map checks 1 minute, 5 minutes, 15 minutes, 1 hour, 4 hours and 1 day for every instrument. Each row computes the same pivot, measured fan and historical check as its detail view using its own native bars. Open a row to inspect the anchor, confirmation time, price levels and methods. Gold uses up to 720 interval slots within a 360-day window. Only UTC-aligned completed quote bars count. Missing sessions remain gaps, the fan advances per observed bar, and any trial adjacent to a gap is ineligible. The feed supplies no traded volume.

**Replay gold** accepts a UTC cutoff or steps back by an observed candle. All six intervals close at or before the cutoff. **Save setup JSON** stores the instrument, rule version, timeframe and UTC cutoff. Reopen it using the import dialog, or use **Copy setup link** from replay. A replay requests the same interval windows again and depends on the broker's retained history. **Export setup card** creates a PNG or printable PDF with the rule diagram and cutoff. Broker candles, quote values and derived readings stay in tab memory. A licensed local OHLC file can be imported separately for durable research. [Deriv API terms](https://deriv.com/terms-and-conditions/api-users)

## Anchor controls and research views

The live desk starts with automatic closing swings. Choose **Choose anchor**, select a loaded closed candle, then select its open, high, low or close and a rising or falling fan. The picker covers the full history and accepts chart taps and keyboard input. **Restore Auto** clears the override for that instrument and interval. An unavailable candle or a replay before the user's selection cutoff uses Auto and displays the reason. The six-timeframe table and direction scores show the automatic rule. Kraken cards and studies carry the selected origin. A gold file carries the candle timestamp, price field, direction and observation cutoff.

**Since the last close** reports new automatic pivots, changes in the close relative to the fan and the next higher timeframe when it is current. Click the reading to inspect the associated candle. **Anchor history** records the swing and its confirmation time. The calendar compares observed-bar counts and UTC calendar days. Future FX and gold sessions use observed counts. A calendar fan price awaits an actual bar count. **Scale comparison** places swing, ATR and custom slopes on one price axis. **Price-zone map** lists the exact contributing levels within the greater of one tick or one-quarter of ATR 14.

**Blind replay** freezes the dataset, hides later candles and locks a touch level and horizon before revealing the outcome. A gap can leave an untouched level indeterminate. Kraken review files reopen locally with their observed window and verified outcome. Gold review files save two UTC cutoffs and reopen the exercise with broker history.

## Markets and cadence

| Market group | Kraken spot symbols |
| --- | --- |
| Crypto | BTC/USD, ETH/USD, SOL/USD |
| Foreign exchange | EUR/USD, GBP/USD, USD/JPY, USD/CAD, USD/CHF, AUD/USD, EUR/GBP |

FX prices and base-currency volume represent Kraken trades. EUR/GBP is a cross. Kraken's public asset-pair directory does not list NZD/USD. Intervals are 1, 5 and 15 minutes, 1 and 4 hours, and 1 day. The desk remembers the last selection and pause setting on this device.

The visible Live screen subscribes to trades and checks candles roughly every 45 seconds or shortly after the UTC boundary. The comparative market is requested separately. The app backs off after errors. Closing the tab, pausing, hiding it, going offline or leaving Live suspends the feed. A stale or saved snapshot retains its cutoff. A stream outage can leave the candle feed working. [Kraken OHLC](https://docs.kraken.com/api/docs/rest-api/get-ohlc-data/) · [Trade stream](https://docs.kraken.com/api/docs/websocket-v2/trade/) · [Venue rate limits](https://support.kraken.com/articles/206548367-what-are-the-api-rate-limits-)

## From trades to a study

For Kraken, the quote shows either a timestamped venue trade or the closing value of the forming candle with its bucket-open time. Kraken includes the forming candle as the last REST row. Atlas excludes it from calculations even when the feed is delayed. Historical results use up to 720 completed candles. A gap resets the working history to the consecutive segment following that gap. The desk counts zero-volume candles in the segment.

Auto groups an equal closing-price run into one candidate at its last candle. Two lower or higher closes before the run and two after must belong to one uninterrupted interval window. Gold setups and Kraken studies from 2.3 and earlier retain their original strict-pivot rule. Its price and candle are recorded separately from the close at which the second right-hand bar confirms it. Before confirmation, the first observed open is the fallback. The fan uses the absolute change in price between the latest confirmed pivot and the previous opposite pivot, divided by elapsed bars. Its slope rises from a low and falls from a high. The arithmetic 14-bar mean true range supplies a fallback when the swing scale is unavailable.

Square of Nine uses one dollar for gold and the USD crypto pairs and one FX pip for the FX pairs. Its multiplier is one. Quote tick sizes are independent of the root scale. The house ladder uses the observed UTC opening candle of its selected house period. Relative strength uses ETH/USD for BTC/USD, BTC/USD for ETH/USD and SOL/USD, GBP/USD for EUR/USD, and EUR/USD for other FX pairs. It requires matching cutoff candles and at least two shared timestamps. The ledger shows insufficient observations on the affected methods.

The directional check uses the latest 240 possible origins. A close above its then-known 1×1 predicts an up close for the next bar and a close below predicts down. The comparator repeats the preceding close direction. Both use the same eligible trials. Flat next moves, flat preceding moves, exact touches, opening fallbacks and unavailable scales are omitted. The desk reports counts, cutoff, hit rate and comparator. This is a historical direction check. It measures neither net returns nor future accuracy.

The **Test a Square of Nine level** button on gold runs a separate held-out price-touch experiment. Each confirmed low supplies a +90° level. The experiment counts touches in four forward candles against a fixed-seed comparison level on the same instrument, with a ±0.1% band and a cadence check. The result includes excluded windows, per-fold counts, available block-bootstrap intervals and the engine's evidence classification.

## Replay and export

On Kraken, Replay tape opens the selected history and calibrated conventions in Intelligence. Choosing a computed method opens that study in Workspace. The primary dataset and method inputs are frozen at the displayed cutoff. A live report JSON contains the primary and available benchmark observations, checksums, calibration, method inputs, row previews and eligible trial counts. For an importable single-method study, use the Workspace or Plate JSON export. Reopening a portable study checks the dataset, anchor and numerical result. A local checksum can detect a change in a record. It cannot authenticate a publisher.

The deployment contains static assets only. Publication does not require a server secret or provider credential.

When a valid gold history request returns an empty interval window, Atlas asks the same broker for the preceding session, bounds the search and validates each candle against the original UTC cutoff. The quote panel identifies an earlier session. Use **Inspect a candle** or select a candle on the chart for its UTC opening time and OHLC. On a narrow screen, **Show times and scores** expands all six timeframe rows. Gold method, evidence, export and replay views can be reopened from their links. Saving a gold setup continues to store settings only.
