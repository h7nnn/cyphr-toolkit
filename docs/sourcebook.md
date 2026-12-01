# Sourcebook

The Sourcebook searches the local method registry by name, historical alias, formula, source artifact or page. Each method carries its convention version, origin, implementation author, and empirical evidence status. Worked examples call the same registered calculation as the Workspace and use the displayed defaults. Examples that accept OHLC receive a deterministic 64-bar series with a 23,450-point anchor. External edition links open when selected. The records, inputs, formulas, and example rows are available offline.

## Inspected historical plates

W. D. Gann’s *Truth of the Stock Tape* appeared under the Financial Guardian Publishing Company imprint in 1923. The Google Books copy was digitized from the University of Georgia Libraries. The printed folio and section heading were read from each page image. [Edition record](https://books.google.com/books/about/Truth_of_the_Stock_Tape.html?id=DddbfyuHAuwC)

| Record | Printed locator | Observation |
| --- | --- | --- |
| Studebaker weekly high–low | Chart 2, p. 77 | The caption spans 4 September 1920 through 6 January 1923. The drawing uses dated weekly high–low marks on a price grid. The adjoining text considers weekly ranges in autumn 1920. [Plate](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA77) · [Adjoining text, p. 76](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA76) |
| New York Central swing chart | Chart 5, p. 96 | A line joins selected extremes dated from 1896 through 1922. Printed p. 95 refers the reader to Chart 5. The digitization assigns image identifiers PA98 and PA97 to these two printed pages. [Plate](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA98) · [Adjoining text, p. 95](https://books.google.com/books?id=DddbfyuHAuwC&pg=PA97) |

The source label **Gann primary** applies to the two identified historical drawings. Range divisions, strict confirmed pivots, and continuous root rotation each have a separate executable convention. Empirical status belongs to a specific dataset, experiment, and event ledger.

## Doctrine Diff

At a synthetic anchor of 100 points, one positive integer root step produces `(10 + 1)² = 121.00` points. In the continuous rotation convention, the root advances by one unit per 180° at multiplier 1. A 360° turn therefore produces `(10 + 2)² = 144.00` points. The two constructions differ by 23.00 points. The table is computed with `calculate('doctrine', { price: '100' })`. The archived source locator is `ATELIER v18.2 · index.html · calcSq9`.

Square of 4, Square of 52, Square of 90, and named Murrey variants have a **Source pending** planning record. It lists the orientation, numbering or frame-selection evidence needed for each proposed name. The configurable square grid already exposes its coordinate mapping and inputs.

