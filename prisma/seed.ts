// Run with `npm run db:seed` (or `npx prisma db seed`). Deletes ALL data in the database it
// points at, then inserts demo data, so it refuses to run in production.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to seed: NODE_ENV is production and seeding wipes all data.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  console.log("🌱 Starting database seed...");

  // Clean existing data
  await prisma.chatMessage.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.supportMessage.deleteMany();
  await prisma.supportTicket.deleteMany();
  await prisma.returnRefundRequest.deleteMany();
  await prisma.shipmentEvent.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.review.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  const hashedDefaultPassword = await bcrypt.hash("password123", 10);
  const hashedAdminPassword = await bcrypt.hash("admin123", 10);
  const hashedStaffPassword = await bcrypt.hash("staff123", 10);

  // 1. Create Users
  await prisma.user.create({
    data: {
      name: "Shopizo Administrator",
      email: "admin@shopizo.com",
      passwordHash: hashedAdminPassword,
      role: "ADMIN",
      phone: "+91 98765 00001",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    },
  });

  const staffUser = await prisma.user.create({
    data: {
      name: "Aanya Verma (Support Lead)",
      email: "support@shopizo.com",
      passwordHash: hashedStaffPassword,
      role: "STAFF",
      phone: "+91 98765 00002",
      avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80",
    },
  });

  const customer1 = await prisma.user.create({
    data: {
      name: "Rahul Sharma",
      email: "rahul.sharma@example.com",
      passwordHash: hashedDefaultPassword,
      role: "CUSTOMER",
      phone: "+91 98765 43210",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
    },
  });

  const customer2 = await prisma.user.create({
    data: {
      name: "Priya Patel",
      email: "priya.patel@example.com",
      passwordHash: hashedDefaultPassword,
      role: "CUSTOMER",
      phone: "+91 98765 12345",
      avatarUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&auto=format&fit=crop&q=80",
    },
  });

  console.log("✓ Created Users (Admin, Staff, Customers)");

  // 2. Addresses
  const address1 = await prisma.address.create({
    data: {
      userId: customer1.id,
      fullName: "Rahul Sharma",
      addressLine1: "Flat 402, Sunshine Heights, MG Road",
      addressLine2: "Near Indiranagar Metro Station",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560038",
      country: "India",
      phone: "+91 98765 43210",
      isDefault: true,
    },
  });

  await prisma.address.create({
    data: {
      userId: customer2.id,
      fullName: "Priya Patel",
      addressLine1: "Villa 12, Palm Meadows",
      addressLine2: "Powai Lake Road",
      city: "Mumbai",
      state: "Maharashtra",
      postalCode: "400076",
      country: "India",
      phone: "+91 98765 12345",
      isDefault: true,
    },
  });

  // 3. Categories
  const categories = await Promise.all([
    prisma.category.create({
      data: {
        name: "Electronics",
        slug: "electronics",
        description: "Next-generation gadgets, audio gear, smart wearables, and computing devices.",
        imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Fashion",
        slug: "fashion",
        description: "Contemporary apparel, premium fabrics, designer casuals, and elevated streetwear.",
        imageUrl: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Footwear",
        slug: "footwear",
        description: "Performance athletic sneakers, formal dress shoes, and everyday comfort slip-ons.",
        imageUrl: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Home & Kitchen",
        slug: "home-kitchen",
        description: "Smart kitchen appliances, artisanal cookware, decor, and ergonomic furniture.",
        imageUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Beauty & Personal Care",
        slug: "beauty",
        description: "Dermatologist-tested skincare, luxury fragrances, grooming tools, and clean wellness.",
        imageUrl: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Accessories",
        slug: "accessories",
        description: "Precision watches, UV-protect sunglasses, genuine leather bags, and minimal wallets.",
        imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80",
      },
    }),
    prisma.category.create({
      data: {
        name: "Books & Stationery",
        slug: "books",
        description: "Bestselling fiction, business masteries, fine fountain pens, and threadbound journals.",
        imageUrl: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
      },
    }),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c.id]));
  console.log("✓ Created Categories");

  // 4. Products & Variants
  const productsData = [
    {
      name: "AuraSound Pro ANC Wireless Headphones",
      slug: "aurasound-pro-anc-wireless-headphones",
      description: "Industry-leading 45dB Active Noise Cancellation with high-resolution 40mm titanium drivers. Features 60-hour marathon battery life, ultra-plush memory foam earcups, dual-device multipoint Bluetooth 5.3 connectivity, and AI crystal-clear calling mics.",
      price: 499900, // ₹4,999.00
      compareAtPrice: 899900,
      discountPercent: 44,
      categoryId: catMap["electronics"],
      brand: "AuraSound",
      sku: "AUR-ANC-01",
      stock: 45,
      isFeatured: true,
      isTrending: true,
      isDeal: true,
      rating: 4.8,
      reviewCount: 312,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Driver: "40mm Custom Titanium Diaphragm",
        Battery: "60 Hours with Fast USB-C Quick Charge",
        Connectivity: "Bluetooth 5.3 & 3.5mm Aux",
        ANC: "Hybrid Active Noise Cancellation 45dB",
        Weight: "248 grams",
        Warranty: "1 Year International Replacement Warranty",
      }),
      tags: "headphones, audio, wireless, anc, bluetooth, music, travel",
      variants: [
        { name: "Obsidian Black", sku: "AUR-ANC-01-BLK", price: 499900, stock: 25, attributes: JSON.stringify({ Color: "Obsidian Black" }) },
        { name: "Silver Frost", sku: "AUR-ANC-01-SLV", price: 519900, stock: 20, attributes: JSON.stringify({ Color: "Silver Frost" }) },
      ],
    },
    {
      name: "SonicPulse Mini True Wireless Earbuds",
      slug: "sonicpulse-mini-tws-earbuds",
      description: "Compact ergonomic TWS buds tuned with deep punchy bass, IPX5 water resistance for workouts, low latency gaming mode (40ms), and 32 total hours playback with the pocket wireless charging case.",
      price: 189900, // ₹1,899.00
      compareAtPrice: 349900,
      discountPercent: 45,
      categoryId: catMap["electronics"],
      brand: "SonicPulse",
      sku: "SON-TWS-02",
      stock: 80,
      isFeatured: true,
      isTrending: false,
      isDeal: true,
      rating: 4.6,
      reviewCount: 184,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Playtime: "8h Earbuds + 24h Case",
        Waterproofing: "IPX5 Sweat & Splash Guard",
        Latency: "40ms Ultra-low Game Mode",
        Charging: "USB Type-C Fast Charge",
        Microphone: "Dual Quad-Mic with ENC Noise Reduction",
      }),
      tags: "earbuds, wireless, budget, under 2000, audio, bluetooth, gym",
      variants: [
        { name: "Matte Black", sku: "SON-TWS-02-BLK", price: 189900, stock: 50, attributes: JSON.stringify({ Color: "Matte Black" }) },
        { name: "Arctic White", sku: "SON-TWS-02-WHT", price: 189900, stock: 30, attributes: JSON.stringify({ Color: "Arctic White" }) },
      ],
    },
    {
      name: "ChronoSync AMOLED Smartwatch 2.0",
      slug: "chronosync-amoled-smartwatch",
      description: "Brilliant 1.43-inch Always-On AMOLED screen encased in aerospace aerospace grade aluminum alloy. Tracks continuous heart rate, SpO2 blood oxygen, sleep phases, 100+ sports activities, and takes Bluetooth phone calls right from your wrist.",
      price: 349900, // ₹3,499.00
      compareAtPrice: 699900,
      discountPercent: 50,
      categoryId: catMap["electronics"],
      brand: "ChronoSync",
      sku: "CHR-SMW-01",
      stock: 35,
      isFeatured: true,
      isTrending: true,
      isDeal: false,
      rating: 4.7,
      reviewCount: 420,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Display: "1.43'' AMOLED (466x466) 1000 nits Peak",
        Battery: "Up to 10 days standard usage",
        HealthSensors: "PPG Optical Heart Rate, SpO2, Stress, Sleep",
        WaterResistance: "5ATM (Swim-proof up to 50 meters)",
        Compatibility: "Android 8.0+ & iOS 12.0+",
      }),
      tags: "smartwatch, fitness, tracker, amoled, wearable, gadgets",
      variants: [
        { name: "Space Grey / Silicone", sku: "CHR-SMW-01-GRY", price: 349900, stock: 20, attributes: JSON.stringify({ Color: "Space Grey", Strap: "Silicone" }) },
        { name: "Rose Gold / Milanese", sku: "CHR-SMW-01-GLD", price: 399900, stock: 15, attributes: JSON.stringify({ Color: "Rose Gold", Strap: "Milanese Loop" }) },
      ],
    },
    {
      name: "Velocity Nitro Cushioned Running Shoes",
      slug: "velocity-nitro-cushioned-running-shoes",
      description: "Engineered breathable Jacquard mesh upper paired with high-rebound supercritical nitrogen foam midsole. Delivers unbeatable shock absorption, responsive energy return, and long-distance comfort on roads and tracks.",
      price: 329900, // ₹3,299.00
      compareAtPrice: 599900,
      discountPercent: 45,
      categoryId: catMap["footwear"],
      brand: "AeroStep",
      sku: "AER-RUN-01",
      stock: 60,
      isFeatured: true,
      isTrending: true,
      isDeal: true,
      rating: 4.9,
      reviewCount: 215,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Upper: "Engineered High-Breathability Jacquard Mesh",
        Midsole: "Supercritical Nitrogen Injected Foam",
        Outsole: "High-Abrasion Grippy Rubber Compound",
        Pronation: "Neutral Support for Road & Treadmill",
        Drop: "8mm Offset",
      }),
      tags: "shoes, footwear, running, sneakers, athletic, sports, gym",
      variants: [
        { name: "Crimson Red / UK 8", sku: "AER-RUN-01-RED-8", price: 329900, stock: 15, attributes: JSON.stringify({ Color: "Crimson Red", Size: "UK 8" }) },
        { name: "Crimson Red / UK 9", sku: "AER-RUN-01-RED-9", price: 329900, stock: 25, attributes: JSON.stringify({ Color: "Crimson Red", Size: "UK 9" }) },
        { name: "Crimson Red / UK 10", sku: "AER-RUN-01-RED-10", price: 329900, stock: 20, attributes: JSON.stringify({ Color: "Crimson Red", Size: "UK 10" }) },
      ],
    },
    {
      name: "Classic Oxford Pure Leather Brogues",
      slug: "classic-oxford-pure-leather-brogues",
      description: "Handcrafted from 100% full-grain top leather with wingtip brogue detailing and cushioned leather footbed. The timeless statement footwear for weddings, corporate meetings, and upscale occasions.",
      price: 449900, // ₹4,499.00
      compareAtPrice: 799900,
      discountPercent: 43,
      categoryId: catMap["footwear"],
      brand: "RoyalHeritage",
      sku: "ROY-OXF-01",
      stock: 28,
      isFeatured: false,
      isTrending: false,
      isDeal: false,
      rating: 4.8,
      reviewCount: 96,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Material: "100% Genuine Full-grain Argentine Leather",
        Sole: "Reinforced Anti-Slip Goodyear Welted Rubber",
        Lining: "Sweat-Wicking Breathable Soft Leather",
        Style: "Classic Wingtip Medallion Brogue",
      }),
      tags: "shoes, formal, leather, brogue, oxford, dress shoes",
      variants: [
        { name: "Cognac Brown / UK 8", sku: "ROY-OXF-01-BRN-8", price: 449900, stock: 10, attributes: JSON.stringify({ Color: "Cognac Brown", Size: "UK 8" }) },
        { name: "Cognac Brown / UK 9", sku: "ROY-OXF-01-BRN-9", price: 449900, stock: 12, attributes: JSON.stringify({ Color: "Cognac Brown", Size: "UK 9" }) },
        { name: "Rich Black / UK 9", sku: "ROY-OXF-01-BLK-9", price: 449900, stock: 6, attributes: JSON.stringify({ Color: "Rich Black", Size: "UK 9" }) },
      ],
    },
    {
      name: "Organic Supima Cotton Relaxed Overshirt",
      slug: "organic-supima-cotton-relaxed-overshirt",
      description: "Spun from 100% extra-long staple certified organic Supima cotton. Heavyweight 260 GSM weave with durable horn buttons, double flap chest pockets, and a modern boxy silhouette tailored for versatile layering.",
      price: 249900, // ₹2,499.00
      compareAtPrice: 399900,
      discountPercent: 37,
      categoryId: catMap["fashion"],
      brand: "UrbanThread",
      sku: "URB-OVS-01",
      stock: 50,
      isFeatured: true,
      isTrending: true,
      isDeal: false,
      rating: 4.7,
      reviewCount: 142,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Fabric: "100% Organic Supima Cotton (260 GSM)",
        Fit: "Modern Relaxed Boxy Fit",
        Collar: "Structured Spread Collar",
        Care: "Machine wash cold inside out, tumble dry low",
      }),
      tags: "fashion, shirt, overshirt, cotton, streetwear, casual",
      variants: [
        { name: "Olive Green / M", sku: "URB-OVS-01-OLV-M", price: 249900, stock: 15, attributes: JSON.stringify({ Color: "Olive Green", Size: "M" }) },
        { name: "Olive Green / L", sku: "URB-OVS-01-OLV-L", price: 249900, stock: 20, attributes: JSON.stringify({ Color: "Olive Green", Size: "L" }) },
        { name: "Khaki Sand / M", sku: "URB-OVS-01-KHK-M", price: 249900, stock: 15, attributes: JSON.stringify({ Color: "Khaki Sand", Size: "M" }) },
      ],
    },
    {
      name: "Precision Barista Espresso & Cappuccino Maker",
      slug: "precision-barista-espresso-cappuccino-maker",
      description: "15-Bar Italian electromagnetic pump extracting rich, velvety crema. Equipped with commercial 54mm stainless steel portafilter, rapid ThermoBlock heating system, and a 360-degree microfoam steam wand for café-style latte art.",
      price: 899900, // ₹8,999.00
      compareAtPrice: 1499900,
      discountPercent: 40,
      categoryId: catMap["home-kitchen"],
      brand: "BrewMaster",
      sku: "BRW-ESP-01",
      stock: 22,
      isFeatured: true,
      isTrending: true,
      isDeal: true,
      rating: 4.9,
      reviewCount: 168,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Pressure: "15-Bar ULKA High-Pressure Italian Pump",
        HeatingSystem: "1350W Fast ThermoBlock in 35 seconds",
        WaterTank: "1.5L Removable Transparent BPA-free reservoir",
        MilkFrother: "Professional Stainless Steel Swivel Steam Wand",
        Includes: "Single & Double Shot Baskets, Coffee Tamper with Scoop",
      }),
      tags: "kitchen, coffee, espresso, appliances, home, barista",
      variants: [
        { name: "Brushed Stainless Steel", sku: "BRW-ESP-01-SS", price: 899900, stock: 22, attributes: JSON.stringify({ Finish: "Brushed Stainless Steel" }) },
      ],
    },
    {
      name: "Cast Iron Enameled Dutch Oven (5.5 Quart)",
      slug: "cast-iron-enameled-dutch-oven",
      description: "Heirloom-quality enameled cast iron designed for slow braising, artisan sourdough baking, rich stews, and roasting. Superior heat retention with durable chip-resistant enamel coating and tight-fitting self-basting lid.",
      price: 369900, // ₹3,699.00
      compareAtPrice: 599900,
      discountPercent: 38,
      categoryId: catMap["home-kitchen"],
      brand: "CuisineCraft",
      sku: "CUI-DUT-01",
      stock: 30,
      isFeatured: false,
      isTrending: false,
      isDeal: false,
      rating: 4.8,
      reviewCount: 94,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1584990347449-a29243763f65?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Capacity: "5.5 Quarts (5.2 Liters)",
        OvenSafe: "Safe up to 500°F (260°C)",
        Compatibility: "Gas, Electric, Ceramic, and Induction Stovetops",
        Coating: "Dual-layer chip-resistant glass enamel",
      }),
      tags: "cookware, kitchen, dutch oven, cast iron, home, baking",
      variants: [
        { name: "Cobalt Blue", sku: "CUI-DUT-01-BLU", price: 369900, stock: 15, attributes: JSON.stringify({ Color: "Cobalt Blue" }) },
        { name: "Crimson Cherry", sku: "CUI-DUT-01-RED", price: 369900, stock: 15, attributes: JSON.stringify({ Color: "Crimson Cherry" }) },
      ],
    },
    {
      name: "Botanical Restorative Face Serum & Glow Elixir",
      slug: "botanical-restorative-face-serum",
      description: "Potent blend of 10% stabilized Vitamin C, botanical hyaluronic acid, niacinamide, and rosehip extract. Brightens hyperpigmentation, smooths fine lines, and restores radiance without greasiness.",
      price: 129900, // ₹1,299.00
      compareAtPrice: 219900,
      discountPercent: 40,
      categoryId: catMap["beauty"],
      brand: "Lumière Botanics",
      sku: "LUM-SER-01",
      stock: 120,
      isFeatured: true,
      isTrending: true,
      isDeal: false,
      rating: 4.8,
      reviewCount: 260,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1608248597359-21655b3ff75c?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        KeyIngredients: "10% Pure Ethyl Ascorbic Acid, Multi-weight Hyaluronic Acid, 2% Niacinamide",
        SkinType: "All skin types including sensitive & acne-prone",
        Volume: "30ml (1.01 fl oz) Amber UV glass bottle with dropper",
        Ethical: "100% Vegan, Cruelty-Free, Paraben-Free, Fragrance-Free",
      }),
      tags: "beauty, skincare, serum, vitamin c, glow, face care",
      variants: [
        { name: "30ml Standard", sku: "LUM-SER-01-30ML", price: 129900, stock: 120, attributes: JSON.stringify({ Volume: "30ml" }) },
      ],
    },
    {
      name: "Voyager Full-Grain Leather Weekend Duffle Bag",
      slug: "voyager-full-grain-leather-duffle-bag",
      description: "Crafted from rugged vegetable-tanned buffalo leather that develops an exquisite patina over time. Features solid brass YKK zippers, dedicated waterproof shoe compartment, padded 16-inch laptop pocket, and detachable shoulder strap.",
      price: 549900, // ₹5,499.00
      compareAtPrice: 999900,
      discountPercent: 45,
      categoryId: catMap["accessories"],
      brand: "Vanguard Leather",
      sku: "VAN-DUF-01",
      stock: 25,
      isFeatured: true,
      isTrending: false,
      isDeal: true,
      rating: 4.9,
      reviewCount: 88,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Material: "100% Full-grain Vegetable Tanned Buffalo Hide",
        Dimensions: "21.5'' L x 11.5'' W x 12'' H (Carry-on Airline Compliant)",
        Hardware: "Heavy-duty Antique Brass Buckles & YKK Two-Way Zippers",
        Capacity: "45 Liters with Separated Shoe Tunnel",
      }),
      tags: "accessories, bags, leather, travel, duffle, luggage",
      variants: [
        { name: "Antique Brown", sku: "VAN-DUF-01-BRN", price: 549900, stock: 15, attributes: JSON.stringify({ Color: "Antique Brown" }) },
        { name: "Charcoal Black", sku: "VAN-DUF-01-BLK", price: 549900, stock: 10, attributes: JSON.stringify({ Color: "Charcoal Black" }) },
      ],
    },
    {
      name: "The Art of Clear Thinking & Deep Focus (Hardcover)",
      slug: "the-art-of-clear-thinking-and-deep-focus",
      description: "International bestseller synthesizing cognitive neuroscience, behavioral economics, and pragmatic mental frameworks for mastering decision-making under uncertainty, deep work concentration, and high-impact execution.",
      price: 59900, // ₹599.00
      compareAtPrice: 89900,
      discountPercent: 33,
      categoryId: catMap["books"],
      brand: "Apex Publishing",
      sku: "APX-BOK-01",
      stock: 150,
      isFeatured: false,
      isTrending: true,
      isDeal: false,
      rating: 4.8,
      reviewCount: 380,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Format: "Collector's Premium Hardcover with Ribbon Bookmark",
        Pages: "384 Pages",
        Language: "English",
        Publisher: "Apex Publishing House",
        ISBN: "978-0143127741",
      }),
      tags: "books, mindset, productivity, reading, psychology, bestsellers",
      variants: [
        { name: "Hardcover Edition", sku: "APX-BOK-01-HC", price: 59900, stock: 100, attributes: JSON.stringify({ Format: "Hardcover" }) },
        { name: "Paperback Edition", sku: "APX-BOK-01-PB", price: 39900, stock: 50, attributes: JSON.stringify({ Format: "Paperback" }) },
      ],
    },
    {
      name: "Nordic Ceramic Artisan Pour-Over Dripper Set",
      slug: "nordic-ceramic-artisan-pour-over-dripper-set",
      description: "Minimalist Scandinavian matte glazed ceramic dripper with spiral interior ribs engineered for optimal water flow and coffee extraction. Comes complete with 600ml borosilicate glass decanter and 40 natural unbleached paper filters.",
      price: 169900, // ₹1,699.00
      compareAtPrice: 259900,
      discountPercent: 35,
      categoryId: catMap["home-kitchen"],
      brand: "NordicCraft",
      sku: "NOR-DRP-01",
      stock: 40,
      isFeatured: false,
      isTrending: false,
      isDeal: true,
      rating: 4.6,
      reviewCount: 75,
      images: JSON.stringify([
        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&auto=format&fit=crop&q=80",
      ]),
      specifications: JSON.stringify({
        Material: "High-fired Stoneware Ceramic & Heatproof Borosilicate Glass",
        Capacity: "600ml Server (2 to 4 Cups)",
        DishwasherSafe: "Yes",
      }),
      tags: "coffee, ceramic, home, kitchen, pour over, nordic",
      variants: [
        { name: "Matte Chalk White", sku: "NOR-DRP-01-WHT", price: 169900, stock: 25, attributes: JSON.stringify({ Color: "Chalk White" }) },
        { name: "Slate Grey", sku: "NOR-DRP-01-GRY", price: 169900, stock: 15, attributes: JSON.stringify({ Color: "Slate Grey" }) },
      ],
    },
  ];

  const createdProducts: Prisma.ProductGetPayload<{ include: { variants: true } }>[] = [];
  for (const p of productsData) {
    const { variants, ...prodFields } = p;
    const created = await prisma.product.create({
      data: {
        ...prodFields,
        variants: {
          create: variants,
        },
      },
      include: {
        variants: true,
      },
    });
    createdProducts.push(created);
  }
  console.log(`✓ Created ${createdProducts.length} Products with Variants`);

  // 5. Coupons
  await prisma.coupon.createMany({
    data: [
      {
        code: "SHOPIZO10",
        description: "10% off on all orders above ₹999",
        discountType: "PERCENT",
        discountValue: 10,
        minOrderValue: 99900,
        maxDiscount: 50000,
        isActive: true,
      },
      {
        code: "WELCOME500",
        description: "Flat ₹500 off on your order above ₹2,499",
        discountType: "FIXED",
        discountValue: 50000,
        minOrderValue: 249900,
        maxDiscount: 50000,
        isActive: true,
      },
      {
        code: "SUPERDEAL20",
        description: "20% festive discount up to ₹1,000 on orders above ₹1,500",
        discountType: "PERCENT",
        discountValue: 20,
        minOrderValue: 150000,
        maxDiscount: 100000,
        isActive: true,
      },
    ],
  });
  console.log("✓ Created Discount Coupons");

  // 6. Seed Orders for Customer 1 with Realistic Timeline
  const bySku = (sku: string) => {
    const product = createdProducts.find((p) => p.sku === sku);
    if (!product) throw new Error(`Seed product ${sku} is missing`);
    return product;
  };
  const headphoneProduct = bySku("AUR-ANC-01");
  const earbudsProduct = bySku("SON-TWS-02");
  const runningShoesProduct = bySku("AER-RUN-01");

  // Delivered Order
  const order1 = await prisma.order.create({
    data: {
      orderNumber: "SHP-2025-9821",
      userId: customer1.id,
      addressSnapshot: JSON.stringify(address1),
      status: "DELIVERED",
      subtotal: 499900,
      discount: 49990,
      shippingFee: 0,
      tax: 0,
      total: 449910,
      paymentMethod: "CARD_TEST",
      paymentStatus: "PAID",
      trackingNumber: "SPZ-EXP-84729103",
      carrier: "Shopizo Express",
      estimatedDelivery: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: headphoneProduct.id,
            variantId: headphoneProduct.variants[0].id,
            productName: headphoneProduct.name,
            productSku: headphoneProduct.variants[0].sku,
            price: headphoneProduct.price,
            quantity: 1,
            subtotal: headphoneProduct.price,
            imageUrl: JSON.parse(headphoneProduct.images)[0],
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 449910,
            currency: "INR",
            method: "CARD_TEST",
            status: "PAID",
            transactionId: "TXN_TEST_9821_SUCCESS",
          },
        ],
      },
      shipmentEvents: {
        create: [
          {
            status: "CONFIRMED",
            location: "Shopizo Fulfillment Hub, Bengaluru",
            description: "Order confirmed and verified.",
            timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          },
          {
            status: "PROCESSING",
            location: "Shopizo Fulfillment Hub, Bengaluru",
            description: "Package packed, sealed, and labeled for dispatch.",
            timestamp: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          },
          {
            status: "SHIPPED",
            location: "Bengaluru Logistics Terminal",
            description: "In transit with courier partner Shopizo Express.",
            timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          },
          {
            status: "OUT_FOR_DELIVERY",
            location: "Indiranagar Hub, Bengaluru",
            description: "Delivery executive (Ramesh K.) is out for delivery.",
            timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          },
          {
            status: "DELIVERED",
            location: "Bengaluru, MG Road",
            description: "Package successfully delivered to Rahul Sharma at reception.",
            timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 4 * 3600 * 1000),
          },
        ],
      },
    },
  });

  // In-Transit / Shipped Order
  await prisma.order.create({
    data: {
      orderNumber: "SHP-2025-4158",
      userId: customer1.id,
      addressSnapshot: JSON.stringify(address1),
      status: "SHIPPED",
      subtotal: 519800, // earbuds + shoes
      discount: 0,
      shippingFee: 0,
      tax: 0,
      total: 519800,
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      trackingNumber: "SPZ-EXP-10928374",
      carrier: "Shopizo Express",
      estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: earbudsProduct.id,
            variantId: earbudsProduct.variants[0].id,
            productName: earbudsProduct.name,
            productSku: earbudsProduct.variants[0].sku,
            price: earbudsProduct.price,
            quantity: 1,
            subtotal: earbudsProduct.price,
            imageUrl: JSON.parse(earbudsProduct.images)[0],
          },
          {
            productId: runningShoesProduct.id,
            variantId: runningShoesProduct.variants[0].id,
            productName: runningShoesProduct.name,
            productSku: runningShoesProduct.variants[0].sku,
            price: runningShoesProduct.price,
            quantity: 1,
            subtotal: runningShoesProduct.price,
            imageUrl: JSON.parse(runningShoesProduct.images)[0],
          },
        ],
      },
      shipmentEvents: {
        create: [
          {
            status: "CONFIRMED",
            location: "Shopizo Warehouse 2, Bengaluru",
            description: "Order received and payment mode set to Cash On Delivery.",
            timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          },
          {
            status: "SHIPPED",
            location: "Central Sorting Facility, Whitefield",
            description: "Consignment sorted and dispatched for regional transit.",
            timestamp: new Date(Date.now() - 12 * 3600 * 1000),
          },
        ],
      },
    },
  });

  console.log("✓ Created Sample Orders with Live Tracking Events");

  // 7. Seed Reviews
  await prisma.review.create({
    data: {
      productId: headphoneProduct.id,
      userId: customer1.id,
      rating: 5,
      title: "Phenomenal sound stage and battery life!",
      comment: "I used these during a 14-hour flight. The active noise cancellation silenced the airplane engine drone completely. Earcups are super comfortable memory foam.",
      isVerifiedPurchase: true,
    },
  });

  await prisma.review.create({
    data: {
      productId: earbudsProduct.id,
      userId: customer2.id,
      rating: 5,
      title: "Great value under ₹2,000",
      comment: "Audio clarity and bass are punchy. Microphone works surprisingly well on office calls.",
      isVerifiedPurchase: true,
    },
  });

  // 8. Seed Support Tickets for Support Dashboard
  await prisma.supportTicket.create({
    data: {
      ticketNumber: "TCK-8492",
      userId: customer1.id,
      customerName: "Rahul Sharma",
      customerEmail: "rahul.sharma@example.com",
      orderId: order1.id,
      category: "RETURNS",
      priority: "MEDIUM",
      status: "OPEN",
      subject: "Inquiry about earcup replacement cushion availability",
      assignedToId: staffUser.id,
      messages: {
        create: [
          {
            senderId: customer1.id,
            senderRole: "CUSTOMER",
            message: "Hello Shopizo support team, I love my AuraSound headphones from order #SHP-2025-9821. Are spare earcup cushions available for purchase separately?",
          },
          {
            senderId: staffUser.id,
            senderRole: "STAFF",
            isInternalNote: true,
            message: "Checked accessory supplier inventory. Ear cushions SKU AUR-CUSH-01 will be in stock by end of month.",
          },
        ],
      },
    },
  });

  await prisma.supportTicket.create({
    data: {
      ticketNumber: "TCK-9104",
      userId: customer2.id,
      customerName: "Priya Patel",
      customerEmail: "priya.patel@example.com",
      category: "ORDERS",
      priority: "HIGH",
      status: "IN_PROGRESS",
      subject: "Address change before dispatch",
      assignedToId: staffUser.id,
      messages: {
        create: [
          {
            senderId: customer2.id,
            senderRole: "CUSTOMER",
            message: "Hi, I placed an order this morning but need to update the delivery pin code to 400076.",
          },
          {
            senderId: staffUser.id,
            senderRole: "STAFF",
            isInternalNote: false,
            message: "Hi Priya! We have updated the delivery hub notes for your order. Your package will be delivered to 400076.",
          },
        ],
      },
    },
  });

  console.log("✓ Created Support Tickets & Messages");
  console.log("🎉 Seed finished successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
