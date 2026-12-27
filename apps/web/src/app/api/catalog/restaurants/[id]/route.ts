import { type NextRequest, NextResponse } from "next/server";
import { getExactCatalogRestaurantMenu } from "../../../../../lib/localCatalog";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const menu = getExactCatalogRestaurantMenu(id);
  if (!menu) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Restaurant not found in catalog." } },
      { status: 404 },
    );
  }
  return NextResponse.json(menu);
}
