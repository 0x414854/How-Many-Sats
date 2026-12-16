# ₿ How Many Sats ?

**What could your money have bought throughout Bitcoin's history ?**

How Many Sats ? is a small interactive experience for exploring the purchasing power of a dollar amount across Bitcoin's market history. Choose an amount, move through the timeline, and watch its value in satoshis and BTC change with the historical price.

Inspired by a simple thought:

> Fifty cents gets you over one thousand Satoshis at the moment.

What if you could see how many sats that same amount could have bought in the past ?

## The idea

Choose an amount in USD and explore daily Bitcoin price data from the earliest available market observations. The live header also shows how many satoshis $1 buys at the current BTC/USD spot price.

Bitcoin did not have an established market price when it launched in 2009, so the timeline starts with the first available positive market data rather than inventing a price for earlier dates.

## Features

- **Live $1 conversion** — See the current satoshi equivalent of one dollar, refreshed while the page is open.
- **Flexible amounts** — Choose a preset ($0.50, $1, $5, $10, $50, or $100) or enter a custom USD amount.
- **Historical conversion** — See the selected amount in both SATS and BTC for each available day.
- **Interactive timeline** — Scrub through Bitcoin history, jump to the earliest or latest available day, or play and pause the time animation.
- **Historical chart** — Follow the selected amount's satoshi purchasing power across the full timeline.
- **Responsive interface** — A focused, dark-mode experience designed for desktop and mobile.

## How the conversion works

One bitcoin is equal to 100,000,000 satoshis:

```text
BTC  = USD amount / BTC price in USD
SATS = BTC × 100,000,000
```

For example, if BTC/USD is $40,000, then $1 corresponds to 0.00002500 BTC, or 2,500 sats.

Historical and live values use the same conversion. The live quote is a current spot price; historical values use the selected day's published reference price.

## Data sources and updates

### Historical daily prices

The site uses Coin Metrics Community API `PriceUSD` observations at a daily UTC frequency. The current local dataset begins on July 18, 2010. These are daily reference prices, not a claim about a specific exchange's exact closing trade.

The history is stored in [`public/data/btc-usd-daily.json`](./public/data/btc-usd-daily.json) and served by the Next.js [`/api/history`](./app/api/history/route.ts) route. The route only returns dates up to yesterday in UTC, so an incomplete current UTC day is not presented as a completed daily price.

### Automatic dataset refresh

Run the updater manually:

```bash
npm run update:history
```

The script fetches the complete daily series, checks that the data is continuous and recent, merges new observations with the local archive, and writes the dataset only when the prices change.

GitHub Actions runs the updater every three hours, retrying in case the provider has not published the latest completed day yet. When prices change, the workflow commits the updated JSON file. Vercel can then build and deploy that commit. The history API is cached for one hour, and an open page checks for updated history hourly.

To let the scheduled workflow push dataset updates, enable repository write access for GitHub Actions under **Settings → Actions → General → Workflow permissions**.

### Live BTC/USD price

The live $1 conversion is fetched on the server from Kraken's public BTC/USD ticker, with Coinbase's public spot-price endpoint as a fallback. Both endpoints are used without an API key. The server caches quotes for 15 seconds, and the browser refreshes every 15 seconds while the page is visible.

The live quote is separate from the historical dataset and does not change the selected historical price.

## Tech stack

- Next.js App Router
- React
- TypeScript
- CSS Modules
- Next.js API routes
- GitHub Actions for scheduled historical-data updates
- Vercel deployment

The project uses regular CSS Modules only; Tailwind CSS is not used.

## License

The project's original source code is licensed under the [MIT License](./LICENSE).
This license does not apply to third-party materials, including the historical
price dataset supplied by Coin Metrics, market data from Kraken or Coinbase,
third-party fonts, or their names and trademarks. Those materials remain subject
to their respective providers' terms and licenses.

## Getting started

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd how-many-sats
```

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

No `.env.local` file or API key is required.

## Useful commands

```bash
npm run dev           # Start the local development server
npm run lint          # Run ESLint
npx tsc --noEmit      # Run the TypeScript check
npm run build         # Create a production build
npm run start         # Serve the production build
npm run update:history # Fetch and validate the historical dataset
```

## Deploy to Vercel

1. Push the project to a GitHub repository.
2. Import that repository into [Vercel](https://vercel.com/).
3. Keep the default Next.js build settings and deploy. No environment variables are required.
4. Allow GitHub Actions to write repository contents so scheduled history updates can be committed.
5. If using a custom domain, update `metadataBase` in [`app/layout.tsx`](./app/layout.tsx) to use the production URL.

When the updater commits new historical prices, the connected Vercel project can automatically build and deploy the updated dataset.

## Project structure

```text
app/
  api/
    history/route.ts   # Serves cached daily historical data
    spot/route.ts      # Serves the current BTC/USD quote
  home-client.tsx      # Interactive timeline, chart, and conversions
  page.module.css      # Page styles
  page.tsx             # Loads the initial server-side spot quote
lib/
  bitcoin-price.ts     # Kraken quote and Coinbase fallback
public/data/
  btc-usd-daily.json   # Versioned daily BTC/USD history
scripts/
  update-btc-history.mjs
.github/workflows/
  update-btc-history.yml
```

## Why ?

Sometimes a simple observation leads to an interesting question:

**How much Bitcoin could you have bought with just $1 ?**

Choose an amount. Travel through Bitcoin history. Discover how many sats you could have bought.

---

Built out of curiosity. ₿
