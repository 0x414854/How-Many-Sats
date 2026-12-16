import { NextResponse } from "next/server";
import { getBitcoinSpotPrice } from "@/lib/bitcoin-price";

export const revalidate = 15;

export async function GET() {
  try {
    const spot = await getBitcoinSpotPrice();
    return NextResponse.json(spot, {
      headers: { "Cache-Control": "s-maxage=15, stale-while-revalidate=30" }
    });
  } catch (error) {
    console.error("Could not load a live Bitcoin spot price.", error);
    return NextResponse.json(
      { error: "The live Bitcoin price is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
