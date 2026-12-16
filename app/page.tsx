import HomeClient from "./home-client";
import { getBitcoinSpotPrice, type BitcoinSpotPrice } from "@/lib/bitcoin-price";

export default async function Home() {
  let initialSpot: BitcoinSpotPrice | null = null;

  try {
    initialSpot = await getBitcoinSpotPrice();
  } catch (error) {
    console.error("Could not load the initial Bitcoin spot price.", error);
  }

  return <HomeClient initialSpot={initialSpot} />;
}
