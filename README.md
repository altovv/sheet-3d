# Sheet 3D

Open a CSV of dated numbers and see the trend head-on in 3D. [한국어](README.ko.md)

![Seven metrics side by side in 3D. Orders, revenue and profit slope down toward the viewer in red](docs/trend.png)

**[Try it in your browser](https://altovv.github.io/sheet-3d/)** with sample data, or drop in your own CSV. Nothing is uploaded.

It answers three questions about a table of daily, weekly or monthly numbers:

1. **What is going up or down?** Metrics stand side by side with the latest date in front, so a falling metric is a road sloping down toward you.
2. **Are we hitting our goals?** One cell per date, colored by how much of the goal was reached.
3. **What moves together?** Every pair of rows is tested. Only the pairs that are hard to explain by chance are listed, as plain sentences.

![Sentences such as "When Visitors rises, Orders rises too 1 day later", each with the share of days it held](docs/pairs.png)

## Use it

**In the browser.** Open the [page](https://altovv.github.io/sheet-3d/), or download [`index.html`](index.html) and double-click it. It works offline.

**As one HTML file to share.** Python 3.8+, no packages to install:

```bash
git clone https://github.com/altovv/sheet-3d.git
cd sheet-3d
python3 skills/sheet-3d/scripts/build.py examples/daily-shop.csv -o report.html --goal "Orders=35"
```

The whole CSV is embedded in `report.html`. Remove anything the reader should not see first.

**As a Claude Code skill.** Copy the folder, then ask Claude to "show this sheet in 3D":

```bash
cp -r skills/sheet-3d ~/.claude/skills/
```

All options are in [SKILL.md](skills/sheet-3d/SKILL.md).

## What it reads

CSV or TSV, in any of these layouts. The layout, the separator, the date format and the spacing are detected.

| Layout | Example |
|---|---|
| Dates down the first column | [daily-shop.csv](examples/daily-shop.csv) |
| Dates across the top | [weekly-saas.csv](examples/weekly-saas.csv) |
| Long rows: date, name, value | [long-stores.csv](examples/long-stores.csv) |

For Google Sheets or Excel, export the tab as CSV, or copy the cells and use **Paste**. A row named "Revenue goal" becomes the goal of "Revenue".

## How pairs are chosen

Each pair is compared on changes from one date to the next, because two metrics that both simply grow would look related otherwise. Weekday effects are removed when there are 28 or more days, and delays of up to 7 days are tested in both directions.

A pair is listed only if it passes all of these:

- the Benjamini–Hochberg correction across all pairs, at 5%
- a correlation of at least 0.3
- still significant without its most influential date
- true on at least 60% of the days the first metric rose

Pairs that are explained by a third row in between are moved behind "Show more". On random tables of 8 unrelated rows, the tests require that fewer than 8% show any pair at all ([pairs.test.mjs](tests/pairs.test.mjs)). A listed pair moves together; that does not mean one causes the other.

## Limits

- Up to 300 rows and 2,000 dates are read, and 8,000 cells are drawn at once. Files are limited to 20 MB.
- `.xlsx` files are not read directly.
- Dates such as 03/04/2026 are read month first, unless another date in the table shows that the day comes first.
- It needs WebGL, which every current browser has.

## Develop

```bash
node --test tests/*.test.mjs
python3 tests/build_test.py
```

The source is in `skills/sheet-3d/assets`. After changing it, rebuild the page with `python3 skills/sheet-3d/scripts/build.py -o index.html --force`.

MIT License. It includes [three.js](https://threejs.org) r147, also MIT.
