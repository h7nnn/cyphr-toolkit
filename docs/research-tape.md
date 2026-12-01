# Reading Gann’s tape

Four Atlas instruments draw on W. D. Gann’s *Wall Street Stock Selector*, published by Financial Guardian in New York in 1930. The locators below use the printed folios visible in the digitized text. The volume examples and the price comparisons come from Gann. Window lengths, normalizations, missing-value policies and sample records belong to Atlas. The included demonstration prices are synthetic. [Edition record](https://openlibrary.org/books/OL6744369M/Wall_street_stock_selector) · [Primary text](https://djvu.online/file/ask7zUOHFDOW1)

| Instrument | Printed passage | What the instrument measures |
| --- | --- | --- |
| Volume and range | Chapter V, p. 62 and pp. 77–78. Gann compares the typical spans of individual stocks and relates changes in U.S. Steel’s trading activity to specific price moves. | Current high minus low and current volume, each divided by its own mean over the same set of preceding bars. [Price spans](https://djvu.online/file/ask7zUOHFDOW1#:~:text=NORMAL%20OR%20AVERAGE%20MOVES) · [U.S. Steel](https://djvu.online/file/ask7zUOHFDOW1#:~:text=U.%20S.%20STEEL%20VOLUME) |
| Closing balance ledger | Chapter V, p. 67 and pp. 72–73. Gann keeps a daily gain and loss ledger and counts three successive changes in the same direction. | Signed changes between successive closes, with separate credit and debit columns and a running count. [Ledger](https://djvu.online/file/ask7zUOHFDOW1#:~:text=HOW%20TO%20BALANCE%20A%20STOCK) · [Worked passage](https://djvu.online/file/ask7zUOHFDOW1#:~:text=HOW%20TO%20BALANCE%20U.%20S.%20STEEL) |
| Campaign comparison | Chapter II, pp. 23–24 and chapter V, pp. 77–78. Gann measures preceding reactions in price and time. His U.S. Steel example compares days, price moves and cumulative shares across several intervals. | Two close-to-close moves on one tape, with elapsed observations, elapsed clock hours, price per bar and volume coverage. [Reactions](https://djvu.online/file/ask7zUOHFDOW1#:~:text=WHEN%20TO%20PYRAMID) · [Measured intervals](https://djvu.online/file/ask7zUOHFDOW1#:~:text=1%2C121%2C800%20shares) |
| Relative strength comparison | Chapter IV, pp. 49–50 and chapter VII, pp. 150–152. Gann compares General Motors with other motor companies over the same historical periods and describes their diverging paths. | Two independently supplied closing series, each rebased to 100 on their first common observation. The difference between indices measures price performance in percentage points. [Motor stocks](https://djvu.online/file/ask7zUOHFDOW1#:~:text=Make%20up%20a%20chart%20on%20General%20Motors) |

## Reproduce the volume calculation

Set the prior window to three. Suppose the three preceding high-low spans were 2, 4 and 6 points. Their mean is 4. A current span of 10 points is 2.5 times that mean. Previous volumes of 10, 20 and 30 contracts have a mean of 20. A current 100 contracts therefore gives a multiple of 5. Each number has an input row in the ledger.

The selected bar is excluded from both baselines. Each baseline requires all of its preceding observations. Missing volume leaves the range multiple available. Reported zeros count toward coverage. A zero denominator produces an explicit status. Volume units follow the input source. Shares, contracts and tick counts describe different quantities.

## Reproduce a closing run

Closes of 100, 99, 98, 97, 96, 96 produce consecutive debit counts of 0, 1, 2, 3, 4, 0. The fourth observation is the first to reach the three-change threshold. The next close extends the same run. The unchanged close resets it. Today’s row uses only closes available through today.

The reset convention is explicit because the source discusses prices holding around one level without supplying a universal tie-handling algorithm. The default threshold is three. Other lengths, sparse observations and intraday bars are comparisons chosen by the researcher.

## Reproduce the two campaigns

Use closes of 100, 104, 110, 107, 99 and 95, with volumes of 900, 10, 20, 30, 40 and 50. Set campaign A to bars 1 through 3 and B to bars 3 through 6. A gains 10 points in two intervals, or 5 per bar, on 30 units of volume. B loses 15 points in three intervals, or 5 per bar, on 120 units. For A the starting volume of 900 precedes its first measured change. For B the volume at the shared bar belongs to A.

Campaigns use observed closing prices. Gann also measured moves from chart extremes. Changing the endpoint basis changes the measurement. Entering four zero bar numbers selects two adjacent, equal observation windows ending at the latest bar, with up to ten intervals apiece. Explicit bars are 1-based. Clock hours count all wall time between timestamps with offsets, including market closures. A missing volume leaves the price, duration and coverage available.

## Reproduce the comparison

In the two included example ledgers, A moves from 100 to 108 while B moves from 200 to 200 over their common sample. Their final base-100 indices are 108 and 100. The performance difference is 8 percentage points. January 4 has only an A observation and therefore contributes to the unmatched count.

Civil dates pair with exactly matching dates. Timestamps with explicit offsets pair at the same UTC instant. Each input must be ordered and unique. The earliest common observation within the cutoff supplies the two positive base prices. A small display window keeps that original base. The matched values are price observations. Dividend treatment, adjustments and calendar completeness follow each input.

## Replay and provenance

The bar-based instruments use the attached study when available. Selecting the synthetic example explicitly uses the ten-bar demonstration record. The result carries the actual data origin, unit, endpoint and coverage into the calculation metadata. The comparison accepts two entered ledgers or the attached study as A with a separately supplied B. The displayed notes identify both sources. The formulas describe observed movement. Predictive performance requires a separate dated experiment.

## Seasonal extremes by contract and civil year

The *Master Commodities Course* lesson gives dated historical highs and lows across commodity options, including soybean contracts. The compilation places the passage on page 84, lesson folio 8, PDF page 87. The contents in the Google Books Health Research listing dated 1942 separately index a cotton seed oil seasonal study on p. 237. The course text supplies the procedural evidence for recording dates. The book listing verifies the subject and locator only. [Course, compiled p. 84](https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=87) · [Book contents](https://books.google.com/books?id=sUKR5EC_BBMC)

Atlas groups a single study’s dated OHLC bars by civil year in its declared IANA zone. Each year retains the greatest observed high and least observed low. Equal values retain their earliest timestamp. The annual ledger records the local date and UTC instant of each extreme, first and last local dates, observation count and months represented. Twelve sampled months establish month presence. Exchange session coverage requires a separate source. A continuous futures series also needs a documented contract-roll and adjustment policy when interpreting the results.

The monthly table counts one high and one low per eligible observed year. It displays both the number of eligible years and the number that actually sampled each month. Its denominator can include all observed years or restrict the pool to years with data in all twelve months. The cutoff bar is inclusive. Years wholly outside the observation ledger contribute no events. The synthetic example contains twelve monthly observations in each of 2022 and 2023, followed by four in 2024. June holds one of three observed annual highs with all years included, or one of two when the pool requires all twelve months. These are sample counts.
