export type BitcoinSpotPrice = {
  price: number;
  source: "Kraken" | "Coinbase";
  updatedAt: string;
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function numericValue(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchKrakenPrice(): Promise<{ price: number; response: Response }> {
  const response = await fetch("https://api.kraken.com/0/public/Ticker?pair=XBTUSD", {
    next: { revalidate: 15 },
    signal: AbortSignal.timeout(4_000)
  });
  if (!response.ok) throw new Error(`Kraken returned HTTP ${response.status}.`);

  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.error) || body.error.length > 0 || !isRecord(body.result)) {
    throw new Error("Kraken returned an invalid ticker response.");
  }
  const ticker = body.result.XXBTZUSD;
  const lastTrade = isRecord(ticker) ? ticker.c : null;
  const price = Array.isArray(lastTrade) ? numericValue(lastTrade[0]) : null;
  if (price === null) throw new Error("Kraken did not return a valid BTC/USD price.");
  return { price, response };
}

async function fetchCoinbasePrice(): Promise<{ price: number; response: Response }> {
  const response = await fetch("https://api.coinbase.com/v2/prices/BTC-USD/spot", {
    next: { revalidate: 15 },
    signal: AbortSignal.timeout(4_000)
  });
  if (!response.ok) throw new Error(`Coinbase returned HTTP ${response.status}.`);

  const body: unknown = await response.json();
  const data = isRecord(body) && isRecord(body.data) ? body.data : null;
  const price = data ? numericValue(data.amount) : null;
  if (price === null) throw new Error("Coinbase did not return a valid BTC/USD price.");
  return { price, response };
}

function observedAt(response: Response): string {
  const responseDate = response.headers.get("date");
  const timestamp = responseDate ? Date.parse(responseDate) : NaN;
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : new Date().toISOString();
}

export async function getBitcoinSpotPrice(): Promise<BitcoinSpotPrice> {
  try {
    const quote = await fetchKrakenPrice();
    return { price: quote.price, source: "Kraken", updatedAt: observedAt(quote.response) };
  } catch (primaryError) {
    try {
      const quote = await fetchCoinbasePrice();
      console.warn("Kraken spot price unavailable; using Coinbase as the fallback.", primaryError);
      return { price: quote.price, source: "Coinbase", updatedAt: observedAt(quote.response) };
    } catch (fallbackError) {
      throw new Error("Both free Bitcoin price providers are unavailable.", {
        cause: new AggregateError([primaryError, fallbackError])
      });
    }
  }
}
