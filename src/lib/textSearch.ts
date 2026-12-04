import type { Prisma } from "@/generated/prisma/client";

/**
 * Case-insensitive "contains" filter. Postgres LIKE is case-sensitive, so every text search
 * must use this (Postgres ILIKE) rather than a bare `{ contains }`.
 */
export function textContains(value: string): Prisma.StringFilter {
  return { contains: value, mode: "insensitive" };
}
