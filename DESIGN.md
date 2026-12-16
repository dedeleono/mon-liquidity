# Design

The screen structure follows the owner's own reference canvas, "Truefill Mac app screens" (a Claude Design artifact), mainly its "True fill" board. The identity is its own: Monad's purple on purple-tinted dark surfaces, not the reference's yellow, blue and orange on neutral black. The reference's name, logo and features are not used.

## World

A dark, dense desk tool that fills the screen like an app, not a web page that scrolls. Purple-tinted near-black page, slightly lighter panels with 12px corners and 8px gaps, one loud purple block carrying the headline figure, very large tight numerals, system font, tabular numbers everywhere.

## Layout

Desktop (1000px and wider), full window height, no page scroll:

1. Top bar, 52px: mark and name, the three pages as pills (Scoreboard, Data, Use with AI), a "Built on monte" link and a "Proof of concept" tag. The pages are views of one file at `/`, `/data` and `/ai`. On phones the pages sit in a row under the name.
2. Second bar, 52px, a rounded panel: "MON" with its price, a Spot or Futures switch (shown once futures hours exist), the hour shown, then on the right "Take the tour" and "How it works". Only the scoreboard has this bar.
3. Main grid, 8px gaps: a 300px left rail and one big panel.
   - Rail: purple headline card, "Cheapest first" bars, venue list (scrolls inside itself, notes included).
   - Big panel: a row of large figures, the three view tabs (Cost by size, Depth, Hour by hour) sitting directly on the chart they switch, the chart filling the rest, a 54px control strip with the order sizes and the hour.
4. Status bar, 26px: colour key, how many venues were recorded, the method in one line.

Below 1000px it becomes a normal scrolling page in this order: headline card, figures and chart, bars, venue list. The chart is 340px tall there.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0A0912` | Page |
| `--panel` | `#131220` | Panels |
| `--raised` | `#1F1D2E` | Pills, tags, active link |
| `--line`, `--line-soft` | `#2B293D`, `#1B1A29` | Dividers |
| `--text`, `--text-2`, `--text-3` | `#FBFAF9`, `#BBB8C9`, `#8F8CA3` | Text, secondary, muted |
| `--monad` | `#836EF9` | Monad's purple: the headline card and Monad venues in every chart and list. Dark ink on it for text |
| (chart text) | `#A99BFF` | Purple text on dark panels: Monad venue names and the Monad figure |
| `--cex` | `#8A8799` | Centralized exchanges in charts and lists |
| `--amber` | `#FFAE45` | A cost or a caveat: the extra paid, the most expensive venue, the "Partial" tag |
| `--cyan` | `#85E6FF` | Active or good: focus ring, link hover, the chosen-size marker, a saving |
| `--ink` | `#0A0912` | Text on purple, amber and white fills |

## Type

System sans, 13px base. Sizes: 12, 12.5, 13, 14, 15, 19, 20, 34 px, plus the headline figure at up to 128px (it steps down as the number gets longer). Weights 500, 550, 600, 650, 700. Headline tracking -0.07em, large figures -0.035em. Nothing below 12px, canvas labels 11.5px.

## Components

- Headline card (purple): a title that names the figure as a cost ("Cost to trade $10,000 of MON"), the figure, a ratio bar, and two ends, each a small label ("Cheapest", "Most expensive") over the amount and venue.
- Bars: one row per venue that can fill the order, cheapest first, 29px rows.
- Venue list: 27px rows with spread in basis points, depth within 2% and amount traded; "Not recorded" where a venue has no hour; an amber "Partial" tag with the reason underneath.
- Figures row: 34px values with a small label above; two quieter 20px figures on the right.
- Chart, drawn on a canvas, two views:
  - Cost by size: one line per venue, order size on a log scale, cost in basis points. An open ring marks the largest size a venue can fill within 2%. Click to pick a size.
  - Depth: one row per venue, buy orders within 2% drawn to the left of a centre line and sell orders to the right, deepest venue first.
  - Hour by hour: a grid of venues by hours, brighter means more expensive (log scale), dark means not recorded. Click to pick an hour.
  - Pointing at the chart shows a small readout: every venue's cost at that size in dollars and as a share, with the nearest venue's line brought forward and the rest faded. Pointing at a venue in the rail brings its line forward too.
  - A visually hidden table carries the same numbers for screen readers.
- Spot or Futures: two buttons in a raised strip, the chosen one a lighter grey so it stays quieter than the view tabs (white) and the order size (cyan). Futures lists the perpetual contracts, with a note that funding is not counted.
- With fees: one on/off button beside the order sizes, cyan when on. It adds each venue's taker fee for a new account, from monte's fee table, to every cost on the page, and lists the rates used under the venue list.
- Order size: six buttons in one raised strip, the chosen one filled cyan to match the chosen-size marker on the chart.
- Hour: earlier and later buttons, a slider (4px track, 16px white thumb), the hour in bold, and a "Latest" button when an older hour is shown. With one hour recorded only the hour and a short note show.
- "Take the tour": a guided walkthrough (driver.js 1.14, MIT, vendored in `web/vendor/` and fetched on first use). It dims the page, spotlights one part at a time and says what that part is, naming the trading term and glossing it in the same sentence. Card: a small "8 of 12" counter, an 18px title, 13.5px body with the key terms in the text colour, Back and a white Next. The scoreboard has twelve stops; three of them spotlight the tabs and the chart together and open each view in turn ("View 2 of 3: Depth"). The Data page has four. For a big part the card sits over the rail so the part stays visible. Charts carry no explanatory paragraphs: explanation lives in the tour. A link can open it: `#tour` or `#tour=8`.
- "How it works": the method as seven cards in a dialog, one topic per card (26px heading, two short paragraphs), side by side in a strip that scrolls sideways and snaps. Dots lead (the current one is a wide pill), then "3 of 7", then Back and a white Next that reads "Got it" on the last card. Arrow keys work too. The dialog is as tall as the tallest card, so it does not jump.
- The address keeps the order size, hour and view, so a link shows the same thing. The page refetches every five minutes while open.
- States: a plain message while loading, when no hour is recorded yet, and on failure (with a reload button).

## The other two pages

Both keep the shell without the second bar: the top bar, then straight to the content, the purple card acting as the heading, the 300px rail led by one purple card, panels on the right, the status bar.

- Data (`/data`). Purple card: the share of hours recorded, with the count behind it. Rail: download (CSV button, JSON link, the two addresses with copy buttons) and a note on the raw recordings. Right: "What is recorded", one row per venue with one cell per hour across the full width (purple on Monad, grey elsewhere, fainter when the hour is partial, dark when missing), the hours count and the taker fee; then every CSV column with its meaning and unit.
- Use with AI (`/ai`). One path down a left column up to 480px wide, the proof on the right. Left, top: the purple card is the page's one loud thing, a 30px statement ("Paste this into your agent"), one line saying what the prompt does, then the setup prompt in a dark field with the page's only white button (Copy prompt). The prompt points the agent at `/skill.md`, an Agent Skill file that tells it how to add the server, check it and use the numbers. Left, below: "Or add it by hand", a quiet grey picker with the makers' own logos (Claude Code, Codex, Grok) plus Other, one command to copy and one closing step. Logos are single-colour, drawn in the text colour, 14px, never in brand colours. Right: "What you can ask", five questions a trader would ask, one at a time (some take two requests). The question sits in a raised card with its number and a copy button; under it the connector's live answer; at the foot of the panel the same carousel controls as the dialog (dots, Back, Next question), which wrap around. The answer is in plain words: one 24px sentence, a line saying the hour and any caveat, then the numbers as bars (purple on Monad, grey elsewhere). The request and the raw answer sit behind a "See the request and the raw answer" disclosure. No cyan fills on this page: nothing here is a chosen order size.
- Monospace is used only for addresses, commands, column names and the request and answer.

## Motion

Almost none. Tabs, links and the button fade their colour in 150ms and press to 0.96. Respects reduced motion.
