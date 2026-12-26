# Reading the close-density surface

Open **Chart**. Drag the mesh to change perspective. The bright section stays at one price. A higher ridge means more closing prices nearby in both time and price. It says nothing about the path of the next candle.

Choose **Candles** for a price axis, exact OHLC, comparison anchors and price-per-bar geometry. The two modes share tool inputs and a closed-bar cutoff. **Combine** opens the candle plot so all selected overlays can be seen. The camera export is a 4K candle plate.

## Read one observation

1. Hover to inspect. Tap, click or use the left and right arrows to pin a sample. Home and End select the first and last visible bars. Tap the selected bar again or press Escape to clear the pin.
2. Open the information icon. Check the candle opening time, range, close, price of the section, weighted count, smoothing widths and cutoff. At rest the marker selects the earliest bar with the largest sampled count. The top OHLC strip defaults to the cutoff candle. It follows the marker during inspection.
3. Choose **Replay here** or press Enter on the focused surface. The calculation now ends at that close. Later observations disappear from the reading and the section. Automatic anchors, range and density can change. Explicit inputs remain in effect. The first observation alone opens Candles. The circular reset restores the initial example or the latest available bar and automatic inputs.
4. Open **Explain → Calculation precision** on a price tool to compare the raw level, tick rounding and gap to the wick. A section passing near a ridge does not establish that a wick reached the level. See [Core Seven verification](verification-seven.md).

Shift with left or right changes the camera skew. Up and down change the tilt. The orbit icon restores the camera. Zoom changes the trailing sample. The surface uses up to 18, 36, 75, 144 or 230 closes. These are observed bars, so gaps consume no extra space. When a method has no price or its price lies outside the mesh, the trace follows the cutoff close and is labelled accordingly.

Long price labels switch to scientific notation. The ≈ sign identifies abbreviated significant digits. If a narrow span at a very large price would produce indistinguishable labels, the candle axis shows differences from the close under **Δ close**, with the absolute close printed below. Open the candle table and calculation trace for full decimal values.

## Data and reproduction

A fresh profile opens a labelled 96-bar synthetic BTC lesson at observation 75. The fixture deliberately produces overlapping calculations. Use the Chart import control for a local CSV or open **Live** for the provider desk. There is no automatic substitution for an unavailable live quote.

Local files use normalized candle **opening** times, positive prices below 10¹⁶ and up to 16 decimal places. Use the UTC 1m, 5m, 15m, 1H, 4H or 1D grid. All bars must have closed. Verify the tick size and quote scale before accepting the import. File precision alone cannot specify an exchange tick. The chart uses at most the latest 720 rows. Replay and Studies retain access to the normalized archive. Missing observations are never interpolated. No exchange calendar, adjustment or rollover policy is inferred.

**Save section JSON** records the model, source, cutoff, tick, quote scale, price, widths, observed lows, highs and closes, and the sampled scores in chronological order. A pinned sample includes its UTC opening time. It is a numerical audit of one section. Keep the original study separately to reconstruct the analytical anchor. Deriv broker observations remain in memory and have no section export. Follow the [market data terms and limits](live-markets.md).

## Definition of cyphr/close-field/1

This is a modern CYPHR visualization. Its smoothing choices are descriptive conventions. It makes no claim of historical authorship, statistical confidence or predictive validity.

For a window of n observed closes cᵢ, use zero-based time t in bars and price p in the instrument's quote units. Let L and H denote the smallest low and largest high in the window. Define

    σ = max(1.2, 0.032 n)
    b = max(tick, (H − L)/10)
    S(t,p) = Σᵢ exp(−0.5 [((i − t)/σ)² + ((cᵢ − p)/b)²])

A close contributes one at its center and exp(−½) one width away. S is a weighted count without probability normalization or an edge correction. Each point uses both earlier and later neighbors up to the cutoff. A historical point viewed from a later cutoff contains hindsight. Rewind before asking what was visible at that time.

The grid has 301 time samples spanning [0, n−1] and 161 price samples spanning [max(0, L−2b), H+2b]. Higher prices are farther back. Height is (S / maximum grid S)^1.3. Price differences are normalized in decimal before conversion to binary64. The separable mesh sum omits time tails beyond ten widths with absolute error bounded by 230 exp(−50) < 4.5 × 10⁻²⁰ per sample before rounding. Vertex heights use binary32. The section and JSON scores use the full binary64 sum. The section is drawn through occlusions. Height, the perspective camera and reduced motion tessellation never feed back into a price calculation.

One depth-tested WebGL2 draw uses a static index buffer and an updated height buffer. During successive draws a 100 × 40 grid references the same vertices. Full 300 × 160 tessellation returns after 260 ms of inactivity. A Canvas 2D fallback draws occluding ribbons from the same mesh when WebGL2 is unavailable or lost. Neither renderer needs a continuous animation loop.

Run `npm run build`, `npm run test:surface` and `npm run benchmark:surface`. The browser suite independently checks each of the 75 exported example scores at absolute tolerance 10⁻¹¹. Unit checks compare sampled vertex heights against direct sums to 6 × 10⁻⁸. The benchmark times the engine in Node and frame callbacks in local Chromium. A frame callback is an estimate of interactive cost, with no measurement of physical display latency or GPU utilization.

## Check a downloaded section independently

Use Python 3.10 or later. The checker needs only the standard library and the JSON saved by the information dialog.

```sh
python3 scripts/verify-section.py CYPHR-section.json
```

The [independent checker](../scripts/verify-section.py) rejects invalid windows, off-grid or out-of-order times, invalid ranges, a mismatched opening pin or cutoff, bad smoothing widths and the wrong choice of section. It recomputes the weighted counts in price and bar units with 64-digit decimal exponentials and reports the largest absolute difference. A discrepancy over 10⁻¹¹ fails the check. The time-width field permits a 10⁻¹⁴ absolute difference for binary64 serialization. The price-width string must agree exactly.

This tests numerical consistency given the exported observations and proposed level. It cannot authenticate a vendor feed, establish that the underlying analytical level was derived correctly, or show that the measured pattern has predictive value. Reconstruct the level using the original input study and its calculation trace. The browser suite checks actual downloads and rejects deliberate changes to scores, width, section price and cutoff.
