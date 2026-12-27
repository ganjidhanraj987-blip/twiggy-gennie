export interface PaginationInput {
  page?: number;
  limit?: number;
  maxLimit?: number;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const HARD_MAX_LIMIT = 50;

export function normalizePagination(input: PaginationInput = {}): NormalizedPagination {
  const maxLimit = Math.min(
    HARD_MAX_LIMIT,
    Math.max(1, Math.floor(input.maxLimit ?? HARD_MAX_LIMIT)),
  );
  const rawPage = Number.isFinite(input.page) ? Math.floor(input.page as number) : DEFAULT_PAGE;
  const rawLimit = Number.isFinite(input.limit) ? Math.floor(input.limit as number) : DEFAULT_LIMIT;

  const page = Math.max(1, rawPage);
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const safeTotal = Math.max(0, Math.floor(total));
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit);
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && totalPages > 0,
  };
}

export function encodeCursor(payload: { id: string; sortValue?: string | number }): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string): { id: string; sortValue?: string | number } | null {
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "id" in parsed &&
      typeof (parsed as { id: unknown }).id === "string" &&
      (parsed as { id: string }).id.length > 0
    ) {
      return parsed as { id: string; sortValue?: string | number };
    }
    return null;
  } catch {
    return null;
  }
}
