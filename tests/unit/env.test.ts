import { afterEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import { assertServerEnv, jwtSecretProblem } from "@/lib/env";
import { signToken, verifyToken } from "@/lib/auth";

const strong = "x".repeat(48);

describe("server configuration", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it("rejects a missing, short or published JWT secret outside tests", () => {
    expect(jwtSecretProblem(undefined, "production")).toMatch(/not set/);
    expect(jwtSecretProblem("short", "production")).toMatch(/at least 32/);
    expect(jwtSecretProblem("shopizo-super-secret-session-token-key-2025", "development")).toMatch(/publicly known/);
    expect(jwtSecretProblem(strong, "production")).toBeNull();
  });

  it("refuses to start without a secret or database URL", () => {
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
    expect(() => assertServerEnv()).toThrow(/JWT_SECRET is not set[\s\S]*DATABASE_URL is not set/);
  });

  it("treats a missing secret as an error rather than a logged-out user", () => {
    delete process.env.JWT_SECRET;
    expect(() => verifyToken("anything")).toThrow(/JWT_SECRET/);
  });
});

describe("session tokens", () => {
  const payload = { userId: "u1", email: "a@test.com", role: "CUSTOMER" as const };

  it("round-trips a signed token", () => {
    expect(verifyToken(signToken(payload))).toMatchObject(payload);
  });

  it("rejects unsigned and wrongly signed tokens", () => {
    const unsigned = jwt.sign(payload, "", { algorithm: "none" });
    expect(verifyToken(unsigned)).toBeNull();
    expect(verifyToken(jwt.sign(payload, "some-other-secret"))).toBeNull();
  });
});
