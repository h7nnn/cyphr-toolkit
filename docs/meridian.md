# CYPHR Meridian 4.0 · From a close to a contour

## What the previous desk got wrong

On the previous desktop, the market heading, replay bar, tool grid, rows of values and plot each claimed a similar share of attention. The reading competed with other quotes. On a phone the drawing that distinguished the selected tool slipped out of view. The research report repeated the market heading without making its change of purpose clear. The controls made a beginner learn the workspace before answering a simple question. Did this candle touch the level?

The strongest part of the early black prototype was the tension between a precise straight line and a deep, flowing surface. Spaced capitals, bright points and unconnected values weakened it. The implemented chart sets the close in white and its measured price in mint. Selecting the price opens the explanation. **Candles** preserves the selection and shows the whole wick. The market research section keeps the venue trade and its timestamp separate.

## Three studies

| Study | What worked | What failed | What survived |
| --- | --- | --- | --- |
| Ivory mechanical dial | One large instrument made a root step tangible. | It made the underlying price history a second action. | An interactive silver dial one action from the measurement. |
| Black wire landscape | A single field shows a change in slope across many closes. | A free camera could obscure the close and distort distance. | Relief opens first. Only the constructed surface moves in depth. |
| Red printed almanac | Chapter numbers and asymmetry made a long reference approachable. | Repeated ornament fought with precise values. | A simple index, numbered tool order and clear print hierarchy. |

I tested the landscape idea against three criteria. The time direction must be clear, every price must be recoverable and the composition must still make sense when still. Orthographic stacked curves retained price order but flattened the foreground. Wrapping the series around a dial hid intervals. A continuous mesh with an invariant price plane preserved the strongest features of both. The synthetic BTC exercise is the simplest check. Four tools meet at 69,169.00, three calculations are distinct and the high misses by 6.50.

I studied the scale of work against navigation in [Baseline Studio on Awwwards](https://www.awwwards.com/sites/baseline-studio), the [FWA gallery](https://thefwa.com/), [Alma Cecilia Suarez on Siteinspire](https://www.siteinspire.com/website/13697-alma-cecilia-suarez) and [Godly](https://godly.website/). [Ryoji Ikeda’s test pattern](https://www.ryojiikeda.com/project/testpattern/) informed the alternation of dense lines and quiet space. [Nadieh Bremer’s data graphics](https://www.visualcinnamon.com/) informed the scale of the figure relative to its controls. The meshes, materials, icons, type arrangement and controls were built for CYPHR. No gallery assets ship with the product.

## Reading the three views

- **Relief** uses at most 156 visible observations, or 60 on a narrow plot. One index and price scale drive the SVG close, ticks, hit tests and measured price. The exact trace breaks at missing intervals. An arrow marks an off-scale reading. A date uses the first observed bar on or after that day. Numerology has no price line.
- **The ridges** interpolate copies of those closes at multiple smoothing scales. At depth zero, perspective and camera offsets cancel. Away from that plane, folds, reflected margins and lighting are artistic. They encode no other quotes, probabilities, liquidity or future outcomes. Only the SVG trace and measurement carry prices. On WebGL loss a 2D projection keeps the same controls.
- **Instrument** lets you inspect the calculation. Three.js builds the case, face, scale and pointer from radial profiles. Custom shading produces brushing, cut edges and a pointer shadow. GSAP moves the parts through their assembled and separated states. Explode leaves the calculation alone. Tap the face for a table, drag horizontally or use arrow keys. Zero is east and positive rotation is counterclockwise. The printed spiral cells are integer references.
- **Candles** shows the wick and native volume when supplied. Contours draws the close in white and trailing means from 2 to 48 observed bars. Each begins at its first full window. These curves add no votes to confluence.
- **Control** is shared between views. Choose tools with 1–7, press / for a local request or ? for a short guide. Trace a finger sideways across the landscape to inspect a candle. A tap rewinds. The reset arrow restores the market’s latest available close or the lesson’s opening position and resets the inputs.

## Iteration and measurement

The first render put a ridge behind the quote and gave every line equal light. I lowered the rear envelope, reserved black space under the price and lit selected folds. A second pass separated the foreground from the central track. A third moved all seven tools below the phone chart. Testing exposed a shadow crossing the tablet edge, an unclickable return button on small screens, a clipped replay control at 320 px and overflowing Workspace tabs at 200% zoom. Another test exposed an old worker result writing to the slider between input and the next frame. The browser regression now forces that timing conflict on a 10,000-bar import.

I measured 14 successive steps in the synthetic lesson at 1440 × 900, device scale 1, under Chromium with ANGLE SwiftShader. I discarded two warm-up steps and used the upper median of the remaining 12. The dispatch column measures synchronous work. The second interval ends at the second requestAnimationFrame callback after input, which includes scheduling and rendering overhead. These figures describe this browser lab. Physical display latency remains unmeasured.

| Development run | Dispatch | Through two animation frame callbacks | Draw calls over 500 ms at rest |
| --- | ---: | ---: | ---: |
| Before | 18.3 ms | 116.8 ms | 0 |
| After | 2.8 ms | 84.5 ms | 0 |

The optimized version defers hidden candle redraws until the chart approaches the viewport, coalesces mesh work, uses fewer subdivisions on constrained devices and caps software resolution. The dial module loads on approach. Reduced motion skips the camera and dial transitions. The chart never waits for the dial to load.


## Verification

Run the commands from a clean checkout with Node 24, Python 3, Chromium, pdfinfo and pdftotext. Set CHROMIUM_PATH when the browser is installed outside /usr/bin/chromium.

```sh
npm ci
npm run build
npm test
npm run test:oracle
npm run reference
npm run test:seven
npm run test:meridian
npm run test:live
npm run test:gold
npm run test:atlas
npm run test:e2e
python3 scripts/verify-release.py > proof/security-release.json
node scripts/security-browser.mjs
python3 scripts/package-seven.py
```

The Meridian suite requires a WebGL 2 capable Chromium instance for its 3D pass. It also forces the fallback in a separate profile. It records the relief, instrument, candles and contours at 1920 × 1080, 1440 × 900, 1024 × 768, 390 × 844 and 360 × 740. It exercises a touch swipe, keyboard return, a nonstandard day count and motion reduction. The existing Core Seven suite covers 13 widths and a no-network standalone lesson. The suites use synthetic or controlled market observations for repeatability. They cannot establish the future reliability of an exchange or a trading method.

During review I also corrected an obscured degree scale, the lower edge of the separated case, the Fan Box bearing, rotated master numbers, focus restoration in the chart inspector and label wrapping in the print ledger. The input controls and print labels were then checked again. See [browser verification](verification.md) and [calculation contracts](core-seven.md). The mobile lab sample in the browser report covers the workspace route. It does not measure WebGL performance on a physical handset.

All calculations support research. The app places no orders. The synthetic example is clearly labelled. Live quotes need a connection. Gold retains the existing setup-only export limits. Dictation and local image interpretation depend on browser support.
