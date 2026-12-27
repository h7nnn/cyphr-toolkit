# Export a study

In **Chart**, select the method and replay cutoff, then use the camera. In **Workspace**, open **Exports** and select the large preview. **Live** offers a report card for Kraken and a setup card for gold.

| Format | PNG size | Pages |
| --- | --- | --- |
| Landscape | 3840 × 2160 | Up to 9 rows |
| Square | 2160 × 2160 | Up to 7 rows |
| Portrait | 2160 × 2700 | Up to 9 rows |

**Atelier** uses warm paper and copper ink. **Noir** uses silver lines and a lime reading. The wire engraving beside the title is a fixed design for the method. Only the table or the separately labelled chart encodes measurements. The optional signature is drawn as text for this preview only.

**Table** opens at the page containing the selected row. Paging keeps the headline fixed and the row numbers continuous. Each image contains the visible page. The range above the table identifies the rows shown. Wider studies show up to four columns and state how many are included. The Workspace CSV and print report retain the full construction, including the raw trace when available. **Save PNG** on the Exports page uses the default landscape composition. Open the preview to change it.

**Chart** draws the method on a fresh analytical viewport. The chart camera uses closed bars through the chosen cutoff. Contours uses trailing means. The Live report shows up to 50 candles. Its fan begins once the scale and anchor are both known. The Gold setup schematic illustrates the pivot rule without broker prices. Gold data cannot be exported through the chart camera.

**Copy PNG** requires a browser that permits writing PNG images to the clipboard. Use **Save PNG** if permission is denied. For a single page select **Print / PDF** in the preview. The separate print command on **Exports** prints the full study.

## Reading the numbers

- The card uses the study's price precision. A rounded construction can differ from the nearest tradable tick. The Square of Nine card in the sample Workspace shows 23,603.38 and 23,603.40 respectively. Raw values are available in the study.
- The Core Seven ledger uses the decimal engine. Very long price labels use scientific notation with ≈ for shortened significant figures. An unavailable input or out-of-domain root is labelled. An empty ledger has no highlighted row.
- On the synthetic BTC/USD lesson the Golden Node opening is 69,085.20. Upper 1 adds 0.78%, giving 69,624.06456, displayed as 69,624.06. The Square of 9 example starts at 68,644 = 262². One root step gives 263² = 69,169. Neither calculation implies a future price.
- Calendar counts use UTC. Letter reductions are symbol studies. The source, replay time and method context travel with the reading. The proof always uses the browser's local fonts and canvas. No server receives the signature or study.

Run `npm run build`, `npm test`, `npm run test:oracle` and `npm run test:cards`. The browser script saves actual downloads, print files and responsive screenshots in `proof/exports/`. Its synthetic examples are suitable for sharing. Rendering times depend on the browser and available CPU.
