import { describe, expect, it } from "vitest";
import {
  ORDER_NUMBER_REGEX,
  generateOrderNumber,
  generateTicketNumber,
  generateTrackingNumber,
  withTransactionRetry,
  withUniqueRetry,
} from "@/lib/ids";
import { Prisma } from "@/generated/prisma/client";

describe("ID generation", () => {
  it("uses the documented formats", () => {
    expect(generateOrderNumber()).toMatch(new RegExp(`^SHP-${new Date().getFullYear()}-\\d{8}$`));
    expect(generateTicketNumber()).toMatch(/^TCK-\d{8}$/);
    expect(generateTrackingNumber()).toMatch(/^SPZ-EXP-\d{10}$/);
  });

  // Random numbers can collide (birthday paradox), so uniqueness is guaranteed by the DB's
  // unique constraint plus a retry, not by the generator. Test the retry deterministically.
  it("retries on a unique-constraint clash and succeeds", async () => {
    const clash = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
    });
    let calls = 0;
    const result = await withUniqueRetry(async () => {
      calls++;
      if (calls === 1) throw clash;
      return "created";
    });
    expect(result).toBe("created");
    expect(calls).toBe(2);
  });

  it("does not retry other errors, and gives up after 3 clashes", async () => {
    let calls = 0;
    await expect(
      withUniqueRetry(async () => {
        calls++;
        throw new Error("database offline");
      })
    ).rejects.toThrow("database offline");
    expect(calls).toBe(1);

    calls = 0;
    const clash = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "test" });
    await expect(
      withUniqueRetry(async () => {
        calls++;
        throw clash;
      })
    ).rejects.toBe(clash);
    expect(calls).toBe(3);
  });

  it("retries transactions aborted as a deadlock, but unique-only retry does not", async () => {
    const deadlock = new Prisma.PrismaClientKnownRequestError("deadlock", { code: "P2034", clientVersion: "test" });
    let calls = 0;
    const flaky = async () => {
      calls++;
      if (calls === 1) throw deadlock;
      return "ok";
    };
    expect(await withTransactionRetry(flaky)).toBe("ok");
    expect(calls).toBe(2);

    calls = 0;
    await expect(withUniqueRetry(flaky)).rejects.toBe(deadlock);
  });

  it("recognises both legacy and new order numbers in chat text", () => {
    expect("track SHP-2025-9821 please".match(ORDER_NUMBER_REGEX)?.[1]).toBe("SHP-2025-9821");
    expect("where is shp-2026-12345678?".match(ORDER_NUMBER_REGEX)?.[1]).toBe("shp-2026-12345678");
    expect("order 2025-9821".match(ORDER_NUMBER_REGEX)).toBeNull();
  });
});
