# Chandan's Equity Research Desk

A personal Indian-equity research dashboard with two workspaces:

1. **NEW Framework** — seven folders reflecting the SOIC / Intrinsic Compounding "NEW" framework.
2. **Early Stage 2** — a tracked candidate list with serial number, stock, market cap, sector, calendar days since first observed, and a probable reason / supporting scan evidence.

## Files

- `index.html` — responsive dashboard; daily theme and background rotation; search, filters, folder/subfolder navigation, table sorting and JSON import/export.
- `newscan-data.json` — current StockScans snapshot loaded automatically when the page opens.
- `scripts/generate-scanner.js` — validates a StockScans JSON feed, updates the snapshot, preserves first-seen dates and tracks recent exits.
- `.github/workflows/nightly.yml` — scheduled refresh at 9:30 PM India time every day.

## Deploy with GitHub Pages

1. Open the repository's [Settings → Pages](https://github.com/chandanshrm175-netizen/Scanner-for-Chandan-Sharma/settings/pages).
2. Select **Deploy from a branch**.
3. Choose branch **main** and folder **/(root)**, then Save.
4. Open the Pages URL shown on that settings page. The entry file is `index.html`.

## Nightly data refresh — one-time setup required

The StockScans connection available inside ChatGPT is not automatically available to GitHub Actions. It does not expose a reusable API credential or a verified unattended export endpoint to this project.

The workflow therefore expects a private authenticated JSON export/API feed that returns the same snapshot format as `newscan-data.json`. It does not guess or scrape an undocumented StockScans endpoint.

Ask StockScans support for an authenticated JSON export/API feed suitable for a scheduled GitHub Actions job, or configure a private proxy that uses an officially supported StockScans API. Then add these repository secrets under [Settings → Secrets and variables → Actions](https://github.com/chandanshrm175-netizen/Scanner-for-Chandan-Sharma/settings/secrets/actions):

- `STOCKSCANS_SNAPSHOT_URL` — the HTTPS URL returning a JSON snapshot.
- `STOCKSCANS_SNAPSHOT_TOKEN` — optional bearer token if the feed requires it.

The returned JSON must contain:
- `newSignals`: array of NEW-framework signal objects.
- `es2Active`: array of Early Stage 2 objects.

It can optionally contain `es2Deleted`, `marketSnapshot`, `asOf` and other snapshot metadata. The nightly generator normalizes `days`, `firstSeen` and `dateLabel` for existing symbols, records exits when a symbol drops out of the live screen, and retains recent exit history.

**Until the feed URL and any required token are configured, the website continues to display the committed snapshot.** The scheduled workflow will fail clearly with a missing-secret message instead of displaying fabricated live data. You can also upload a JSON snapshot manually using the dashboard's Refresh / Sync panel.

## Stage 2 screen — interpretation

The current StockScans **Early Stage 2** scan uses:
- Market capitalization ≥ ₹1,000 crore.
- `Last Goldencrossover 10W 30W` between 2 and 5 weeks.
- `Returns Vs Nifty 500 1W` ≥ 1%.

StockScans' wider **Stage Analysis (Weinstein)** checklist additionally checks:
- Close Price > SMA 30W.
- SMA 30W > SMA 40W.
- Last Goldencrossover 10W 30W ≥ 1.
- CRS Vs Nifty 500 26W > 0.
- Market Capitalization ≥ ₹1,000 crore.

The dashboard's **days since added** is the calendar age since the first snapshot observation; it is not the age of the moving-average crossover. "Probable reason" explains the screening evidence and overlapping NEW signals. It is not a claim about an undisclosed corporate catalyst.

## Snapshot schema example

```json
{
  "asOf": "27 Dec 2026",
  "newSignals": [
    {
      "name": "Example Ltd",
      "ticker": "EXAMPLE",
      "sector": "Industrials",
      "sourceType": "Quant Scan",
      "channel": "Strong Quarterly Growth",
      "date": "2026-12-27",
      "cats": ["new-earnings-power"],
      "subfolder": "Quarterly earnings acceleration",
      "catalyst": "Revenue growth YoY ≥15% and PAT growth YoY ≥20%."
    }
  ],
  "es2Active": [
    {
      "ticker": "EXAMPLE",
      "name": "Example Ltd",
      "sector": "Industrials",
      "mcap": 2500,
      "probableReason": "Matches Early Stage 2 scan conditions."
    }
  ]
}
```

## Research caution

Scans are rule matches, not investment recommendations. Check the underlying company filings, earnings calls, balance sheet, valuation and trading liquidity before drawing conclusions. A bulk/block deal or insider-buying flag is an activity signal and does not by itself prove accumulation.
