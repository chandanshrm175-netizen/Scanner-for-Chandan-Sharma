import fs from "node:fs/promises";

const sourceUrl = process.env.STOCKSCANS_SNAPSHOT_URL;
const sourceToken = process.env.STOCKSCANS_SNAPSHOT_TOKEN || "";

function istDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.year + "-" + p.month + "-" + p.day;
}
function prettyDate(key) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", day: "2-digit", month: "short", year: "numeric"
  }).format(new Date(key + "T00:00:00Z"));
}
function elapsedDays(from, to) {
  return Math.max(0, Math.round(
    (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000
  ));
}
function fail(message) {
  console.error("StockScans snapshot refresh failed: " + message);
  process.exit(1);
}

if (!sourceUrl) {
  fail("STOCKSCANS_SNAPSHOT_URL is not configured. Ask StockScans for an authenticated JSON export/API feed or connect a private proxy that emits this dashboard's snapshot schema.");
}

let previous = null;
try {
  previous = JSON.parse(await fs.readFile("newscan-data.json", "utf8"));
} catch {}

const headers = { Accept: "application/json" };
if (sourceToken) headers.Authorization = "Bearer " + sourceToken;

const response = await fetch(sourceUrl, {
  method: "GET",
  headers,
  cache: "no-store",
  signal: AbortSignal.timeout(45000)
});
if (!response.ok) {
  fail("snapshot endpoint returned HTTP " + response.status + ". Check the URL, token and feed permissions.");
}
const payload = await response.json();
const incoming = payload && payload.snapshot ? payload.snapshot : payload;

if (!incoming || !Array.isArray(incoming.newSignals) || !Array.isArray(incoming.es2Active)) {
  fail("the endpoint must return JSON containing newSignals[] and es2Active[]. See README.md for the expected data shape.");
}

const today = istDateKey();
const currentByTicker = new Map((previous?.es2Active || []).map(row => [row.ticker, row]));
const currentTickers = new Set();

const newSignals = incoming.newSignals.map(signal => ({
  ...signal,
  sourceType: signal.sourceType || "Quant Scan",
  date: signal.date || today
}));

const signalsByTicker = new Map();
for (const signal of newSignals) {
  if (!signal.ticker) continue;
  if (!signalsByTicker.has(signal.ticker)) signalsByTicker.set(signal.ticker, []);
  signalsByTicker.get(signal.ticker).push(signal);
}

const es2Active = incoming.es2Active.map(row => {
  if (!row.ticker) throw new Error("An Early Stage 2 row is missing its ticker.");
  currentTickers.add(row.ticker);
  const old = currentByTicker.get(row.ticker);
  const firstSeen = old?.firstSeen || row.firstSeen || today;
  const days = elapsedDays(firstSeen, today);
  const extra = signalsByTicker.get(row.ticker) || [];
  const extraLabels = Array.from(new Set(extra.map(item => item.channel).filter(Boolean)));
  let reason = row.probableReason || row.trigger ||
    "Matches the connected StockScans Early Stage 2 screen. Validate the full weekly Stage Analysis checklist separately.";
  if (extraLabels.length) reason += " Additional NEW flags: " + extraLabels.join(", ") + ".";
  return {
    ...row,
    firstSeen,
    days,
    dateLabel: "First seen " + prettyDate(firstSeen),
    probableReason: reason,
    trigger: reason,
    isDeleted: false,
    isNew: days <= 4
  };
});

const oldDeleted = previous?.es2Deleted || [];
const exitedToday = (previous?.es2Active || [])
  .filter(row => !currentTickers.has(row.ticker))
  .map(row => ({
    ...row,
    isDeleted: true,
    isNew: false,
    exitDate: today,
    dateLabel: "Exited " + prettyDate(today),
    probableReason: "No longer matches the current Early Stage 2 export. Previous screen evidence: " +
      (row.probableReason || row.trigger || "see prior snapshot"),
    trigger: "No longer matches the current Early Stage 2 export."
  }));
const recentOldExits = oldDeleted.filter(row =>
  row.exitDate && elapsedDays(row.exitDate, today) <= 45
);
const es2Deleted = [...exitedToday,
  ...recentOldExits.filter(row => !exitedToday.some(x => x.ticker === row.ticker))
].slice(0, 150);

const output = {
  ...incoming,
  schemaVersion: incoming.schemaVersion || 2,
  asOf: prettyDate(today),
  generatedAt: new Date().toISOString(),
  refreshStatus: "Updated from the configured authenticated StockScans snapshot feed.",
  newSignals,
  es2Active,
  es2Deleted,
  marketSnapshot: incoming.marketSnapshot || previous?.marketSnapshot || null
};

await fs.writeFile("newscan-data.json", JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(
  "Snapshot refreshed: " + newSignals.length + " NEW signals; " +
  es2Active.length + " Early Stage 2 candidates; " +
  es2Deleted.length + " recent exits."
);
