# Design

The look and the layout follow the owner's own reference canvas, "Truefill Mac app screens" (a Claude Design artifact), mainly its "True fill" board. Only its visual language and screen structure are used: not its name, logo or features.

## World

A dark, dense desk tool that fills the screen like an app, not a web page that scrolls. Near-black page, slightly lighter panels with 10px corners and 8px gaps, one loud yellow block carrying the headline figure, very large tight numerals, system font, tabular numbers everywhere.

## Layout

Desktop (1000px and wider), full window height, no page scroll:

1. Top bar, 52px: mark and name, site links as pills, a "Proof of concept" tag.
2. Second bar, 52px, a rounded panel: "MON", the hour shown, the two view tabs in the middle, the yellow feedback button on the right.
3. Main grid, 8px gaps: a 300px left rail and one big panel.
   - Rail: yellow headline card, "Cheapest first" bars, venue list (scrolls inside itself, notes included).
   - Big panel: a row of large figures, the chart filling the rest, a 54px control strip with the two sliders.
4. Status bar, 26px: colour key, how many venues were recorded, the method in one line.

Below 1000px it becomes a normal scrolling page in this order: headline card, figures and chart, bars, venue list. The chart is 340px tall there.

## Colour (hex, as in the reference)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#060708` | Page |
| `--panel` | `#101214` | Panels |
| `--raised` | `#1B1E21` | Pills, tags, active link |
| `--line`, `--line-soft` | `#23272B`, `#16191C` | Dividers |
| `--text`, `--text-2`, `--text-3` | `#F6F7F8`, `#B6BCC3`, `#8B929A` | Text, secondary, muted |
| `--yellow` | `#FFD02E` | The headline card, the main button, and Monad venues in every chart and list |
| `--cex` | `#7C848D` | Centralized exchanges in charts and lists |
| `--orange` | `#FF7145` | A cost or a caveat: the extra paid, the dearest venue, the "Partial" tag, exchange cells in the hour grid |
| `--blue` | `#3D9FFF` | Active or good: focus ring, link hover, the chosen-size marker, a saving |

## Type

System sans, 13px base. Sizes: 12, 12.5, 13, 14, 15, 19, 20, 34 px, plus the headline figure at up to 128px (it steps down as the number gets longer). Weights 500, 550, 600, 650, 700. Headline tracking -0.07em, large figures -0.035em. Nothing below 12px, canvas labels 11.5px.

## Components

- Headline card: title, figure, a ratio bar, two labelled ends (cheapest on the left).
- Bars: one row per venue that can fill the order, cheapest first, 29px rows.
- Venue list: 27px rows with spread and amount traded; "Not recorded" where a venue has no hour; an orange "Partial" tag with the reason underneath.
- Figures row: 34px values with a small label above; two quieter 20px figures on the right.
- Chart, drawn on a canvas, two views:
  - Cost by size: one line per venue, order size on a log scale, cost as a share of the order. An open ring marks where a book runs out. Click to pick a size.
  - Hour by hour: a grid of venues by hours, brighter means dearer, dark means not recorded. Click to pick an hour.
  - A visually hidden table carries the same numbers for screen readers.
- Sliders: 4px track, 16px white thumb, the value in bold beside it.
- States: a plain message while loading, when no hour is recorded yet, and on failure (with a reload button).

## Motion

Almost none. Tabs, links and the button fade their colour in 150ms and press to 0.96. Respects reduced motion.
