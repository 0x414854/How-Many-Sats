import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const endpoint = new URL("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics");
endpoint.search = new URLSearchParams({
  assets: "btc",
  metrics: "PriceUSD",
  frequency: "1d",
  page_size: "10000"
}).toString();

const response = await fetch(endpoint, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) {
  throw new Error(`Coin Metrics returned HTTP ${response.status}.`);
}

const body = await response.json();
if (!Array.isArray(body.data)) {
  throw new Error("Coin Metrics did not return a daily BTC price dataset.");
}

const yesterday = new Date();
yesterday.setUTCHours(0, 0, 0, 0);
yesterday.setUTCDate(yesterday.getUTCDate() - 1);
const cutoff = yesterday.toISOString().slice(0, 10);
const history = body.data
  .map((row) => ({
    date: typeof row.time === "string" ? row.time.slice(0, 10) : "",
    price: Number(row.PriceUSD)
  }))
  .filter((point) => point.date && point.date <= cutoff && Number.isFinite(point.price) && point.price > 0)
  .sort((left, right) => left.date.localeCompare(right.date));

if (history.length < 5_000) {
  throw new Error(`Coin Metrics returned only ${history.length} daily prices.`);
}

function validateDailySeries(points, label) {
  for (let index = 1; index < points.length; index += 1) {
    const previous = new Date(`${points[index - 1].date}T00:00:00Z`);
    const current = new Date(`${points[index].date}T00:00:00Z`);
    if (current.getTime() - previous.getTime() !== 86_400_000) {
      throw new Error(`${label} has a gap between ${points[index - 1].date} and ${points[index].date}.`);
    }
  }
}

validateDailySeries(history, "Coin Metrics history");

if (history[0].date > "2010-08-01") {
  throw new Error(`The first market price is unexpectedly late: ${history[0].date}.`);
}

const latestAvailableDate = new Date(`${history.at(-1).date}T00:00:00Z`);
const expectedLatestDate = new Date(`${cutoff}T00:00:00Z`);
if (expectedLatestDate.getTime() - latestAvailableDate.getTime() > 86_400_000) {
  throw new Error(`Coin Metrics data is stale: latest ${history.at(-1).date}, expected around ${cutoff}.`);
}

const destination = resolve("public/data/btc-usd-daily.json");
let previousHistory = [];
let existingContents;
try {
  existingContents = await readFile(destination, "utf8");
  const previousDataset = JSON.parse(existingContents);
  if (!Array.isArray(previousDataset.history)) {
    throw new Error("The existing Bitcoin history file has an invalid format.");
  }
  previousHistory = previousDataset.history.filter((point) => point.date <= cutoff);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const pointsByDate = new Map(previousHistory.map((point) => [point.date, point.price]));
for (const point of history) pointsByDate.set(point.date, point.price);
const completeHistory = [...pointsByDate.entries()]
  .map(([date, price]) => ({ date, price }))
  .sort((left, right) => left.date.localeCompare(right.date));
validateDailySeries(completeHistory, "Combined Bitcoin history");

if (completeHistory.length < 5_000) {
  throw new Error(`Refusing to save only ${completeHistory.length} daily prices.`);
}

const latestSavedDate = completeHistory.at(-1).date;
if (latestSavedDate < cutoff) {
  console.log(`The provider has not published ${cutoff} yet; keeping the latest available day, ${latestSavedDate}.`);
}

if (existingContents) {
  const previousDataset = JSON.parse(existingContents);
  if (JSON.stringify(previousDataset.history) === JSON.stringify(completeHistory)) {
    console.log(`History is unchanged (${completeHistory.length} daily prices; latest ${latestSavedDate}).`);
    process.exit(0);
  }
}

const temporary = `${destination}.tmp`;
await mkdir(dirname(destination), { recursive: true });
await writeFile(temporary, `${JSON.stringify({
  source: "Coin Metrics Community API",
  methodology: "Daily BTC/USD reference price, timestamped at 00:00 UTC",
  updatedAt: new Date().toISOString(),
  history: completeHistory
})}\n`);
await rename(temporary, destination);
console.log(`Saved ${completeHistory.length} daily BTC/USD prices (${completeHistory[0].date} to ${latestSavedDate}).`);
