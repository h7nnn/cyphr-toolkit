# Artwork and type

## Identity

Meridian uses an original square spiral in the masthead, study plates and install icons. The legacy wireframe bat remains on the saved-study card format and is embedded in the single-file edition. The timestamped 4K Core Seven plate uses the new spiral.

The black chart uses white for observed closes and electric mint for the active measurement. Tomorrow sets the main titles and readings. IBM Plex Mono sets timestamps and tabular values.

## Drawings

**Relief** builds a parametric mesh from progressively smoothed copies of the visible closing prices. Custom GLSL shaders draw its contours in WebGL 2. The white SVG trace stays fixed as the surface moves. The trace breaks at gaps in the time series. A 2D canvas renders the ridges when WebGL 2 is unavailable.

**Instrument** uses Three.js to turn radial profiles into the case, plate and scale. A custom shader gives the dial its brushed silver finish. Graduations come from a canvas texture. GSAP animates the settings and exploded view. The planar drawing shares the scale and remains available without WebGL 2.

The Replay price section draws OHLC stems, high–low eighths, the observed midpoint and a calibrated fan. The method diagrams and export plates use the active calculation. No photographic assets ship in this edition.

## Local typefaces

`src/relief.css` embeds Tomorrow Latin at weights 300 and 500 as WOFF2 files from `@fontsource/tomorrow`. The [third-party notices](../public/THIRD-PARTY-NOTICES.txt) include its SIL Open Font License and the notices for Three.js and GSAP.

`public/fonts/faces.css` defines four additional local text families. Their SIL Open Font License 1.1 and copyright notices are in `public/fonts/licenses/`.

| Family | Face | Asset | Source and license |
| --- | --- | --- | --- |
| Bricolage Grotesque | Variable 200–800 | `bricolage-grotesque.woff2` | [Bricolage Grotesque](https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque) |
| Inter | Variable 100–900 | `inter.woff2` | [Inter](https://github.com/google/fonts/tree/main/ofl/inter) |
| IBM Plex Mono | 400 and 500, version 2.3 | `ibm-plex-mono.woff2`, `ibm-plex-mono-500.woff2` | [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono) |
| Instrument Serif | 400 italic, version 1.000 | `instrument-serif-italic.woff2` | [Instrument Serif](https://github.com/google/fonts/tree/main/ofl/instrumentserif) |

The four text families use locally served WOFF2 fonts. Their character maps cover `−`, `×`, and `°`. Graticule Symbols is a 50-glyph subset of DejaVu Sans Mono 2.37. It provides `₹`, `√`, `θ`, and additional mathematical symbols. Its character map was checked against all six required glyphs. The Bitstream and DejaVu distribution notice is in `public/fonts/licenses/dejavu-copyright.txt`. [DejaVu fonts](https://dejavu-fonts.github.io/)

Use the preferred face first, followed by `"Graticule Symbols"` and a system family. `ui-monospace, monospace` suits values, `system-ui, sans-serif` suits controls, and `Georgia, serif` suits editorial italics. The six WOFF2 files under `public/fonts/` occupy 263,128 bytes in total.
