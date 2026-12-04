/**
 * Shapes of the JSON the app's API routes return, for use in client components.
 * Built from the Prisma model types (type-only imports, so nothing is bundled).
 */
import type {
  Address,
  Category,
  Coupon,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductVariant,
  ReturnRefundRequest,
  Review,
  ShipmentEvent,
  SupportMessage,
  SupportTicket,
  User,
} from "@/generated/prisma/browser";
import type { AssistantResponse } from "@/lib/ai/agent";
import type { AddressSnapshot } from "@/lib/orders";

/** What a value looks like after a JSON round trip: Dates become ISO strings. */
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

/** Products are stored with JSON-string columns; the API parses them. */
type ParsedProduct = Omit<Product, "images" | "specifications"> & {
  images: string[];
  specifications: Record<string, string>;
};

export type ApiVariant = Json<ProductVariant>;
export type ApiVariantSummary = Pick<ApiVariant, "id" | "name" | "price" | "stock">;

/** GET /api/products */
export type ApiProductListItem = Json<ParsedProduct> & {
  category: Pick<Category, "id" | "name" | "slug">;
  variants: ApiVariantSummary[];
};

/** GET /api/products/[slug] */
export type ApiProductDetail = Json<ParsedProduct> & {
  category: Json<Category>;
  variants: ApiVariant[];
  reviews: (Json<Review> & { user: Pick<User, "id" | "name" | "avatarUrl"> })[];
};

/** "related" in GET /api/products/[slug] */
export type ApiRelatedProduct = Json<Omit<Product, "images"> & { images: string[] }> & {
  category: Pick<Category, "name" | "slug">;
};

/** GET /api/admin/products */
export type ApiAdminProduct = Json<Omit<Product, "images"> & { images: string[] }> & {
  category: Json<Category>;
  variants: ApiVariant[];
};

/** GET /api/wishlist */
export interface ApiWishlistItem {
  id: string;
  productId: string;
  product: Json<Omit<Product, "images"> & { images: string[] }> & { category: Json<Category> };
}

export type ApiAddress = Json<Address>;
export type ApiOrderItem = Json<OrderItem>;
export type ApiShipmentEvent = Json<ShipmentEvent>;

/** GET /api/orders */
export type ApiOrder = Json<Order> & {
  items: ApiOrderItem[];
  shipmentEvents: ApiShipmentEvent[];
  returnRequests: Json<ReturnRefundRequest>[];
};

/** GET /api/orders/[id] */
export type ApiOrderDetail = ApiOrder & {
  payments: Json<Payment>[];
  user: Pick<User, "id" | "name" | "email" | "phone">;
  address: AddressSnapshot;
};

/** GET /api/admin/orders */
export type ApiAdminOrder = Json<Order> & {
  user: Pick<User, "id" | "name" | "email" | "phone">;
  items: ApiOrderItem[];
  shipmentEvents: ApiShipmentEvent[];
};

export type ApiCoupon = Json<Coupon>;

/** GET /api/admin/stats */
export interface ApiAdminStats {
  totalSales: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  openTicketsCount: number;
  statusCounts: Record<string, number>;
  revenueChart: { day: string; revenue: number }[];
  lowStockProducts: Pick<Product, "id" | "name" | "sku" | "stock" | "price">[];
}

type UserSummary = Pick<User, "id" | "name" | "email">;

/** GET /api/support/tickets */
export type ApiTicketListItem = Json<SupportTicket> & {
  user: UserSummary | null;
  assignedTo: UserSummary | null;
  order: Json<Pick<Order, "id" | "orderNumber" | "total" | "status">> | null;
  _count: { messages: number };
};

/** GET /api/support/tickets/[id] */
export type ApiTicketDetail = Json<SupportTicket> & {
  user: (UserSummary & Pick<User, "phone">) | null;
  assignedTo: UserSummary | null;
  order: (Json<Order> & { items: ApiOrderItem[]; shipmentEvents: ApiShipmentEvent[] }) | null;
  messages: (Json<SupportMessage> & { sender: Pick<User, "id" | "name" | "role" | "avatarUrl"> | null })[];
};

/** POST /api/support/chat */
export type ApiAssistantReply = Json<AssistantResponse>;
