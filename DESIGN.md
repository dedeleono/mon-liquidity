# Design

The look follows the owner's own reference canvas, "Truefill Mac app screens" (a Claude Design artifact). Only its visual language is used: not its name, logo or features.

## World

A dark, dense desk tool. Near-black page, slightly lighter panels with 10px corners and 8px gaps, one loud yellow block carrying the headline figure, very large tight numerals, system font, tabular numbers everywhere.

## Colour roles (hex, as in the reference)

| Token | Value | Meaning |
| --- | --- | --- |
| `--bg` | `#060708` | Page |
| `--panel` | `#101214` | Panels |
| `--raised` | `#1B1E21` | Controls, tags, bubbles |
| `--line`, `--line-soft` | `#23272B`, `#16191C` | Dividers |
| `--text`, `--text-2`, `--text-3` | `#F6F7F8`, `#B6BCC3`, `#8B929A` | Text, secondary, muted |
| `--accent` | `#FFD02E` | Monad, and the one headline figure about Monad. Nothing else |
| `--ref` | `#B6BCC3` | Comparison venues (centralized exchanges) |
| `--focus` | `#3D9FFF` | Interaction only: focus ring, link hover |
| `--caveat` | `#FF7145` | A caveat flag on a number |

One colour, one meaning. If the headline figure is not about a Monad venue, the hero drops the yellow and becomes a plain panel.

## Type

System sans. Scale: 12, 13, 14, 16, 20 px (as rem) plus one 6rem display size for the headline figure (4.5rem on narrow screens). Weights 500, 600, 650, 700. Display tracking -0.05em. Nothing below 12px.

## Layout

Max width 65rem. Hero and ranking side by side, stacked below 44rem. The table scrolls sideways inside its panel with the venue column pinned. Logical properties throughout.

## Components

- Segmented size control: 36px tall (44px on touch), selected segment inverted.
- Hero: title, figure, a ratio bar, and two labelled ends.
- Ranking: ordered list with bars; Monad venues also carry the word "Monad".
- Table: selected size column brightened; "Too thin" where a book cannot fill the size; a "Partial" flag with a note where a book is incomplete.
- States: skeleton while loading, a plain message when no hour is recorded, a reload button on failure.

## Motion

Almost none. Size segments fade their colour in 150ms and press to 0.96. Loading skeleton pulses. Both respect reduced motion.
