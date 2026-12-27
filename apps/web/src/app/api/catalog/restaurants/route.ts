import { type NextRequest, NextResponse } from "next/server";
import { queryExactCatalogRestaurants } from "../../../../lib/localCatalog";

export async function GET(request: NextRequest) {
  const result = queryExactCatalogRestaurants(request.nextUrl.searchParams);
  return NextResponse.json(result);
}
