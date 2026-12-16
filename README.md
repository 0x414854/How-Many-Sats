# How Many Sats?

A minimal Bitcoin-history microsite built with Next.js and CSS Modules (no Tailwind).

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import the repository in Vercel.
3. Keep the default Next.js settings and deploy.

No environment variables are required.

## Data notes

The `/api/history` route retrieves Bitcoin/USD market history from CoinGecko and caches it for one hour. The interface uses the last fully completed UTC day, not an incomplete current-day candle.

Bitcoin launched in 2009, but it did not have an established public market price at launch. The available daily market-price timeline therefore starts when market data exists, rather than inventing a 2009 USD price. CoinGecko's public API may apply rate limits; the UI displays an error if the upstream service is temporarily unavailable.

## Before promoting

- Check CoinGecko API terms and rate limits for your expected traffic.
- If you expect a lot of visitors, move to a paid data plan or periodically store a daily BTC/USD dataset in your own database/blob.
- Set the production domain in `app/layout.tsx` so social preview metadata uses your actual URL.
