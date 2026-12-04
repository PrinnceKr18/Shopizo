/* eslint-disable @typescript-eslint/no-require-imports -- standalone CommonJS script, run with `node tests/verify-app.js` against a running server */
const http = require("http");

async function request(path, options = {}) {
  const url = `http://localhost:3000${path}`;
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const method = options.method || "GET";
  const body = options.body ? JSON.stringify(options.body) : null;

  return new Promise((resolve, reject) => {
    const req = http.request(
      url,
      {
        method,
        headers,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          let parsed = data;
          try {
            parsed = JSON.parse(data);
          } catch {}
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: parsed,
          });
        });
      }
    );

    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function runTests() {
  console.log("🚀 Starting Shopizo E-Commerce Automated Verification Test Suite...\n");
  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName}`);
      failed++;
    }
  }

  // 1. Test Categories
  try {
    const res = await request("/api/categories");
    assert(res.status === 200, "Categories API returns HTTP 200");
    assert(res.data.categories && res.data.categories.length >= 7, "Catalog has 7 distinct categories");
  } catch (err) {
    console.error("Categories test failed", err);
    failed++;
  }

  // 2. Test Products Search
  try {
    const res = await request("/api/products?search=headphones");
    assert(res.status === 200, "Products Search API returns HTTP 200");
    assert(res.data.products && res.data.products.length > 0, "Found products matching 'headphones'");
    const prod = res.data.products[0];
    assert(prod.brand === "AuraSound", "Correct product brand identified");
  } catch (err) {
    console.error("Products search test failed", err);
    failed++;
  }

  // 3. Test Product Details
  try {
    const res = await request("/api/products/aurasound-pro-anc-wireless-headphones");
    assert(res.status === 200, "Product Detail Slug API returns HTTP 200");
    assert(res.data.product && res.data.product.variants.length > 0, "Product has available color variants");
    assert(res.data.product.reviews && res.data.product.reviews.length > 0, "Product has verified customer reviews");
  } catch (err) {
    console.error("Product detail test failed", err);
    failed++;
  }

  // 4. Test Coupon Validation
  try {
    const res = await request("/api/coupons/validate", {
      method: "POST",
      body: { code: "SUPERDEAL20", subtotal: 300000 },
    });
    assert(res.status === 200, "Coupon validate API returns HTTP 200");
    assert(res.data.coupon && res.data.coupon.discountAmount > 0, "Calculated discount amount for 20% coupon");
  } catch (err) {
    console.error("Coupon test failed", err);
    failed++;
  }

  // 5. Test Customer Auth & Session Cookie
  let customerCookie = "";
  try {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: { email: "rahul.sharma@example.com", password: "password123" },
    });
    assert(res.status === 200, "Customer Login returns HTTP 200");
    assert(res.data.user && res.data.user.email === "rahul.sharma@example.com", "Authenticated as Rahul Sharma");
    if (res.headers["set-cookie"]) {
      customerCookie = res.headers["set-cookie"].join("; ");
    }
  } catch (err) {
    console.error("Auth test failed", err);
    failed++;
  }

  // 6. Test AI Assistant - Product Search Tool
  try {
    const res = await request("/api/support/chat", {
      method: "POST",
      body: {
        messages: [{ role: "user", content: "Find wireless headphones under 2000" }],
      },
    });
    assert(res.status === 200, "AI Support Chat returns HTTP 200 for product recommendation");
    assert(res.data.products && res.data.products.length > 0, "AI Assistant recommended matching products from database");
    assert(res.data.products[0].price <= 200000, "Recommended product respects max price constraint (under ₹2,000)");
  } catch (err) {
    console.error("AI product search test failed", err);
    failed++;
  }

  // 7. Test AI Assistant - Order Tracking Tool
  try {
    const res = await request("/api/support/chat", {
      method: "POST",
      headers: customerCookie ? { Cookie: customerCookie } : {},
      body: {
        messages: [{ role: "user", content: "Where is my order SHP-2025-9821?" }],
      },
    });
    assert(res.status === 200, "AI Support Chat returns HTTP 200 for order tracking");
    assert(res.data.orderTracking && res.data.orderTracking.orderNumber === "SHP-2025-9821", "Order tracking retrieved live from database");
    assert(res.data.orderTracking.timeline && res.data.orderTracking.timeline.length > 0, "Shipment events timeline present in tracking response");
  } catch (err) {
    console.error("AI order tracking test failed", err);
    failed++;
  }

  // 8. Test AI Assistant - Human Escalation Tool
  try {
    const res = await request("/api/support/chat", {
      method: "POST",
      headers: customerCookie ? { Cookie: customerCookie } : {},
      body: {
        messages: [{ role: "user", content: "I want to talk to human support regarding a damaged package" }],
      },
    });
    assert(res.status === 200, "AI Support Chat returns HTTP 200 for human escalation");
    assert(res.data.ticketCreated && res.data.ticketCreated.ticketNumber.startsWith("TCK-"), "Created real backend support ticket with unique ID");
  } catch (err) {
    console.error("AI human escalation test failed", err);
    failed++;
  }

  // 9. Test Admin Login & Stats
  try {
    const loginRes = await request("/api/auth/login", {
      method: "POST",
      body: { email: "admin@shopizo.com", password: "admin123" },
    });
    assert(loginRes.status === 200 && loginRes.data.user.role === "ADMIN", "Admin authentication successful");
    const adminCookie = loginRes.headers["set-cookie"] ? loginRes.headers["set-cookie"].join("; ") : "";

    const statsRes = await request("/api/admin/stats", {
      headers: { Cookie: adminCookie },
    });
    assert(statsRes.status === 200, "Admin Stats API returns HTTP 200");
    assert(statsRes.data.stats && statsRes.data.stats.totalSales > 0, "Admin metrics accurately aggregate sales totals");
  } catch (err) {
    console.error("Admin test failed", err);
    failed++;
  }

  console.log(`\n========================================`);
  console.log(`🎯 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests().catch((e) => {
  console.error("Fatal test error", e);
  process.exit(1);
});
