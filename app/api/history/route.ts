import { NextResponse } from "next/server";
import dataset from "@/public/data/btc-usd-daily.json";

export const revalidate = 3600;

export async function GET() {
  const yesterday = new Date();
  yesterday.setUTCHours(0, 0, 0, 0);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const cutoff = yesterday.toISOString().slice(0, 10);
  const history = dataset.history.filter((point) => point.date <= cutoff);

  if (history.length === 0) {
    return NextResponse.json(
      { error: "Historical Bitcoin price data is unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { history, updatedAt: dataset.updatedAt, source: dataset.source },
    { headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400" } }
  );
}
