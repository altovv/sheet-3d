---
name: sheet-3d
description: Turn a table of dated numbers (CSV, TSV, an exported Google Sheet or Excel sheet, a SQL result) into one self-contained interactive 3D HTML page. It shows each metric's trend head-on, checks numbers against goals, and lists which metrics move together, keeping only the pairs that survive significance tests. Use for "show this sheet in 3D", "make the trend obvious", "which metrics move together", "visualize these daily numbers". 날짜별 숫자 표를 3D 한 페이지로 만든다. "시트 3D로 보여줘", "추세가 확 보이게", "3D 대시보드", "어떤 지표가 같이 움직여?"면 연다. Not for tables without dates or for a single plain chart.
---

# Sheet 3D

One command turns a CSV into one HTML file. The file works offline, sends nothing over the network, and needs only Python 3.8+.

## Steps

1. **Get the table as CSV or TSV.** Export the sheet, or save the rows you already have to a file. `.xlsx` is not read directly.
   Three layouts work, and the page detects which one it has:
   - dates down the first column, one metric per column
   - dates across the top, one metric per row
   - long rows: `date, name, value` (rows with the same date and name are added up)
   At least 3 dates. Daily, weekly and monthly spacing are recognized. Pair findings need 10 or more dates, and 30 or more to be useful.
2. **Keep only what the reader should see.** Every row and column of the CSV is embedded in the page, including rows that are not shown at first. Drop names, emails, and any metric the audience should not have before building.
3. **Build.** `scripts/build.py` is next to this file.

   ```bash
   python3 scripts/build.py data.csv -o report.html --title "Shop numbers"
   ```

4. **Open the result and look at it** before handing it over. Check that the row names, the number of dates and the latest value match the source table.
5. **Give the user the file.** If you also summarize it, quote the numbers and propositions shown on the page.

## Options

| Option | What it does |
|---|---|
| `--goal "Orders=30"` | Goal per date for a row. Repeat for more rows |
| `--goal "Ad spend=2000:down"` | Lower is better. `--goal "Churn=:down"` sets the direction without a goal |
| `--rows "Orders,Revenue"` | Rows to show first, in this order (default: the first 8). The reader can still open the others |
| `--view tr` | First view: `tr` trend (default), `group` values, `z` vs average, `sig` vs goal |
| `--period 30` | How many recent dates to show first |
| `--lang ko` | Fix the page language to `ko` or `en`. Without it the reader's browser decides |
| `--force` | Overwrite an existing output file |

A row named "Revenue goal" (goal, target, plan, 목표, 계획) becomes the goal of "Revenue" without any option. Rows whose names mention cost, churn, refunds, errors or latency are treated as lower-is-better. Check that this fits, and set `:up` or `:down` when it does not.

## How to read the page

- **Trend**: metrics stand side by side and the latest date is in front. Height is where the 7-day average sits between its lowest and highest in the period, so heights are not comparable between metrics. The large number is the average change per week, from a line fitted to the last 14 days (last 6 points for weekly and monthly data). Beyond ±5% it is called better or worse.
- **Rows that move together**: every pair of shown rows is compared on day-to-day changes, not on levels, so two metrics that both just grow do not count. Weekday effects are removed when there are 28 or more days. A pair is listed only if it survives a correction for the number of pairs (5% false discovery rate), has a correlation of at least 0.3, does not depend on one single date, and holds on at least 60% of the days the first metric rose.
- These are co-movements, not causes. Do not write "A causes B" from this page.

## When it fails

| Message | Do this |
|---|---|
| No row or column of dates was found | Dates must be in the first 20 columns or first 40 lines. Write them as `2026-03-05` |
| No numeric rows were found | Remove text such as "about 300" from number cells |
| looks like an .xlsx file | Export the sheet as CSV first |
