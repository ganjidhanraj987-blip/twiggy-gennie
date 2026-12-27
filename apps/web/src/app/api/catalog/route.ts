import { NextResponse } from "next/server";
import { loadExactRawCatalog } from "../../../lib/localCatalog";

export async function GET() {
  const { restaurants, dishes } = loadExactRawCatalog();
  return NextResponse.json({
    source: "dataset/raw (exact attached files)",
    counts: {
      restaurants: restaurants.length,
      openRestaurants: restaurants.filter((r) => r.is_open).length,
      closedRestaurants: restaurants.filter((r) => !r.is_open).length,
      dishes: dishes.length,
    },
    restaurants,
    dishes,
  });
}
