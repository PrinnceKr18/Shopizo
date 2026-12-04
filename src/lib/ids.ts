import { randomInt } from "crypto";
import { Prisma } from "@/generated/prisma/client";

// Cryptographically random digits. 8 digits = 90M combinations per year,
// versus the old 9,000, so collisions and guessing are no longer practical.
function randomDigits(length: number): string {
  let out = String(randomInt(1, 10)); // no leading zero
  for (let i = 1; i < length; i++) out += String(randomInt(0, 10));
  return out;
}

export function generateOrderNumber(): string {
  return `SHP-${new Date().getFullYear()}-${randomDigits(8)}`;
}

export function generateTicketNumber(): string {
  return `TCK-${randomDigits(8)}`;
}

export function generateTrackingNumber(): string {
  return `SPZ-EXP-${randomDigits(10)}`;
}

export function generateTransactionId(): string {
  return `TXN_SPZ_${Date.now()}_${randomDigits(6)}`;
}

// Matches both legacy seeded numbers (SHP-2025-9821) and new ones (SHP-2026-12345678).
export const ORDER_NUMBER_REGEX = /(SHP-\d{4}-\d{4,10})/i;

function hasPrismaCode(err: unknown, codes: string[]): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && codes.includes(err.code);
}

async function retryOn<T>(codes: string[], run: () => Promise<T>, attempts: number): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (err) {
      if (i >= attempts || !hasPrismaCode(err, codes)) throw err;
    }
  }
}

// Runs `create` with a freshly generated ID, retrying on the (rare) unique-constraint clash (P2002).
export function withUniqueRetry<T>(create: () => Promise<T>, attempts = 3): Promise<T> {
  return retryOn(["P2002"], create, attempts);
}

// For transactions that generate IDs and lock rows: also retries when Postgres aborts the
// transaction as a deadlock or serialization conflict (P2034). Safe because the whole
// transaction was rolled back before the retry.
export function withTransactionRetry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {
  return retryOn(["P2002", "P2034"], run, attempts);
}
