import { type NextRequest, NextResponse } from "next/server";
import { queryExactCatalogDishes } from "../../../../lib/localCatalog";

export async function GET(request: NextRequest) {
  const result = queryExactCatalogDishes(request.nextUrl.searchParams);
  return NextResponse.json(result);
}
