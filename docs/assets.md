# Artwork and type

## Identity

The silver wireframe bat on black is an adaptation of the supplied logo reference. The masthead, printed plate and PNG export share `public/wireframe.webp`. The single-file edition embeds that raster. The favicon and install icons use square renditions of the same artwork.

## Drawings

The price section, fans, period diagrams, reversals and spiral plates are drawn from the active calculation. The price section uses observed OHLC stems, an as-of midpoint and a calibrated fan. Labels and plotted coordinates come from the same data. No photographic assets ship in this edition.

## Local typefaces

`public/fonts/faces.css` defines the shipped faces with relative URLs and `font-display: swap`. All five families are distributed under the SIL Open Font License 1.1. The license and copyright notice for each family are included in `public/fonts/licenses/`.

| Family | Face | Asset | Source and license |
| --- | --- | --- | --- |
| Archivo Black | 400 roman | `archivo-black.woff2` | [Archivo Black](https://github.com/google/fonts/tree/main/ofl/archivoblack) |
| Barlow Condensed | 700, version 1.408 | `barlow-condensed-700.woff2` | [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) |
| Instrument Sans | Variable 400–700, version 1.000 | `instrument-sans.woff2` | [Instrument Sans](https://github.com/google/fonts/tree/main/ofl/instrumentsans) |
| IBM Plex Mono | 400 and 500, version 2.3 | `ibm-plex-mono.woff2`, `ibm-plex-mono-500.woff2` | [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono) |
| Instrument Serif | 400 italic, version 1.000 | `instrument-serif-italic.woff2` | [Instrument Serif](https://github.com/google/fonts/tree/main/ofl/instrumentserif) |

The five families use the upstream Latin WOFF2 subsets. Their character maps cover `−`, `×`, and `°`. Graticule Symbols is a 50-glyph subset of DejaVu Sans Mono 2.37. It provides `₹`, `√`, `θ`, and additional mathematical symbols. Its character map was checked against all six required glyphs. The Bitstream and DejaVu distribution notice is in `public/fonts/licenses/dejavu-copyright.txt`. [DejaVu fonts](https://dejavu-fonts.github.io/)

Use the preferred face first, followed by `"Graticule Symbols"` and a system family. `ui-monospace, monospace` suits values, `system-ui, sans-serif` suits controls, and `Georgia, serif` suits editorial italics. The seven local WOFF2 files occupy 129,800 bytes in total.
