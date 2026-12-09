# Artwork and type

## Identity

The silver wireframe bat on black is an adaptation of the supplied logo reference. The masthead, printed plate and PNG export share `public/wireframe.webp`. The single-file edition embeds that raster. The favicon and install icons use square renditions of the same artwork.

## Drawings

The price section, fans, period diagrams, reversals and spiral plates are drawn from the active calculation. The price section uses observed OHLC stems, an as-of midpoint and a calibrated fan. Labels and plotted coordinates come from the same data. No photographic assets ship in this edition.

## Local typefaces

`public/fonts/faces.css` defines the shipped faces with relative URLs and `font-display: swap`. All four text families are distributed under the SIL Open Font License 1.1. The license and copyright notice for each family are included in `public/fonts/licenses/`.

| Family | Face | Asset | Source and license |
| --- | --- | --- | --- |
| Bricolage Grotesque | Variable 200–800 | `bricolage-grotesque.woff2` | [Bricolage Grotesque](https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque) |
| Inter | Variable 100–900 | `inter.woff2` | [Inter](https://github.com/google/fonts/tree/main/ofl/inter) |
| IBM Plex Mono | 400 and 500, version 2.3 | `ibm-plex-mono.woff2`, `ibm-plex-mono-500.woff2` | [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono) |
| Instrument Serif | 400 italic, version 1.000 | `instrument-serif-italic.woff2` | [Instrument Serif](https://github.com/google/fonts/tree/main/ofl/instrumentserif) |

The four text families use locally served WOFF2 fonts. Their character maps cover `−`, `×`, and `°`. Graticule Symbols is a 50-glyph subset of DejaVu Sans Mono 2.37. It provides `₹`, `√`, `θ`, and additional mathematical symbols. Its character map was checked against all six required glyphs. The Bitstream and DejaVu distribution notice is in `public/fonts/licenses/dejavu-copyright.txt`. [DejaVu fonts](https://dejavu-fonts.github.io/)

Use the preferred face first, followed by `"Graticule Symbols"` and a system family. `ui-monospace, monospace` suits values, `system-ui, sans-serif` suits controls, and `Georgia, serif` suits editorial italics. The six local WOFF2 files occupy 263,128 bytes in total.
