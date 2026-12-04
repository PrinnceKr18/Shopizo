import { beforeEach, describe, expect, it } from "vitest";
import { GET as listProducts } from "@/app/api/products/route";
import { GET as adminOrders } from "@/app/api/admin/orders/route";
import { toolSearchProducts } from "@/lib/ai/tools";
import { createCatalog, createOrder, createUser, request, resetDb } from "../helpers/fixtures";

// Postgres `LIKE` is case-sensitive (SQLite's was not), so every text search must ask for
// case-insensitive matching explicitly.
describe("text search is case-insensitive", () => {
  beforeEach(resetDb);

  async function search(query: string) {
    const res = await listProducts(request(`/api/products?search=${encodeURIComponent(query)}`));
    return ((await res.json()).products as { name: string }[]).map((p) => p.name);
  }

  it("finds products whatever the case of the query or the data", async () => {
    await createCatalog(); // "Test Headphones" by "TestBrand"
    expect(await search("testbrand")).toEqual(["Test Headphones"]);
    expect(await search("HEADPHONES")).toEqual(["Test Headphones"]);
    expect(await search("Test Head")).toEqual(["Test Headphones"]);
  });

  it("finds products from the assistant's search tool", async () => {
    await createCatalog();
    const result = await toolSearchProducts({ query: "TESTBRAND" });
    expect(result.map((p) => p.name)).toEqual(["Test Headphones"]);
  });

  it("lets staff find an order by the customer's email in any case", async () => {
    const admin = await createUser("admin@test.com", "ADMIN");
    const customer = await createUser("Rahul.Sharma@test.com");
    await createOrder(customer.id, "SHP-2026-11112222");

    const res = await adminOrders(request("/api/admin/orders?search=rahul.sharma", { user: admin }));
    const orders = (await res.json()).orders as { orderNumber: string }[];
    expect(orders.map((o) => o.orderNumber)).toEqual(["SHP-2026-11112222"]);
  });
});
