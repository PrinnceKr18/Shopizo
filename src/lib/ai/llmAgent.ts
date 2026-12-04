import Groq from "groq-sdk";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "groq-sdk/resources/chat/completions";
import { prisma } from "../prisma";
import { formatPrice, formatShortDate } from "../utils";
import { SHOPIZO_POLICIES } from "./knowledgeBase";
import {
  toolSearchProducts,
  toolGetOrderTracking,
  toolCheckOrderEligibility,
  toolCreateSupportTicket,
  toolGetStorePolicy,
  toolGetLatestOrderNumber,
  ToolContext,
} from "./tools";
import type { AssistantResponse, MessagePayload, PendingAction } from "./agent";

// llama-3.3-70b-versatile (the original model) has been retired by Groq.
// gpt-oss-120b supports tool calling; override with GROQ_MODEL if needed.
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const IS_REASONING_MODEL = MODEL.startsWith("openai/gpt-oss");
const MAX_TOOL_ROUNDS = 4;
const MAX_HISTORY = 8;
const MAX_MESSAGE_CHARS = 2000;

const CATEGORY_SLUGS = ["electronics", "fashion", "footwear", "home-kitchen", "beauty", "accessories", "books"];

const TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Search the live catalogue for products and recommendations.",
      parameters: {
        type: "object",
        properties: {
          query: { type: ["string", "null"], description: "Keywords, e.g. 'wireless headphones'" },
          category: { type: ["string", "null"], enum: [...CATEGORY_SLUGS, null] },
          min_price: { type: ["number", "null"], description: "Rupees" },
          max_price: { type: ["number", "null"], description: "Rupees" },
          brand: { type: ["string", "null"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_my_orders",
      description: "List the customer's recent orders. Needs sign-in.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order_tracking",
      description: "Live status and timeline of an order; omit order_number for the latest order.",
      parameters: {
        type: "object",
        properties: { order_number: { type: ["string", "null"], description: "e.g. SHP-2025-9821" } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_order_action",
      description:
        "Check if an order can be cancelled/returned and show the customer a Confirm button. Does NOT change the order. Needs sign-in.",
      parameters: {
        type: "object",
        properties: {
          order_number: { type: "string" },
          action: { type: "string", enum: ["cancel", "return"] },
          reason: { type: ["string", "null"], description: "Customer's reason" },
        },
        required: ["order_number", "action"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_support_ticket",
      description: "Escalate to human support, when asked for a human or the issue can't be solved otherwise.",
      parameters: {
        type: "object",
        properties: {
          subject: { type: "string" },
          message: { type: "string", description: "Summary of the customer's issue" },
          category: { type: "string", enum: ["ORDER", "PAYMENT", "RETURN", "PRODUCT", "ACCOUNT", "GENERAL"] },
          priority: { type: ["string", "null"], enum: ["LOW", "MEDIUM", "HIGH", "URGENT", null] },
          order_number: { type: ["string", "null"] },
        },
        required: ["subject", "message", "category"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_store_policy",
      description: "Full policy details beyond the summary in the instructions.",
      parameters: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            enum: ["shipping", "returns", "cancellation", "payments", "coupons", "warranty", "contact"],
          },
        },
        required: ["topic"],
      },
    },
  },
];

function buildSystemPrompt(context: ToolContext): string {
  const who = context.userId
    ? `The customer is signed in as ${context.userName ?? "a customer"}.`
    : "The customer is NOT signed in. Order details, order lists, cancellations and returns require signing in; ask them to sign in for those.";

  return `You are "Shopizo Assistant", the shopping and support assistant for Shopizo, an Indian online store ("Discover More. Shop Smarter.").
Today is ${new Date().toDateString()}. ${who}

How to work:
- Use tools for every fact about products, orders and policies. Never invent products, prices, stock, order statuses or tracking events.
- Products and order tracking you fetch are shown to the customer as cards, so do not repeat every detail; summarise and recommend in 2-4 sentences.
- For a cancellation or return, call propose_order_action. It shows a Confirm button; tell the customer to press it. Never say an order was cancelled or returned.
- Create a support ticket only when the customer asks for a human or you cannot resolve the issue. Give them the ticket number.
- If a tool says an order was not found or needs sign-in, tell the customer plainly. Never reveal details of other customers.
- Write order numbers with plain ASCII hyphens, e.g. SHP-2025-9821. Prices are in Indian rupees (₹). Be warm, clear and brief (under 120 words). You may use **bold** and \`code\`; no headings or tables.
- Only help with Shopizo shopping and support. Politely decline unrelated requests.

Policy summary (use get_store_policy for more detail):
- Shipping: free over ₹${SHOPIZO_POLICIES.shipping.freeShippingThreshold / 100}, else ₹${SHOPIZO_POLICIES.shipping.standardDeliveryFee / 100}; express ₹${SHOPIZO_POLICIES.shipping.expressDeliveryFee / 100}. Metro ${SHOPIZO_POLICIES.shipping.metroTimelines}, others ${SHOPIZO_POLICIES.shipping.nonMetroTimelines}.
- Returns: ${SHOPIZO_POLICIES.returnsAndRefunds.windowDays} days after delivery, unused with tags and packaging. Cancellation: only before dispatch (Pending/Confirmed/Processing).
- Payments: cards, UPI, net banking, COD up to ₹25,000.
- Coupons: ${SHOPIZO_POLICIES.activeCoupons.map((c) => `${c.code} ${c.discount} min ${c.minOrder}`).join("; ")}.
- Human support: ${SHOPIZO_POLICIES.supportEscalation.humanSupportHours}, ${SHOPIZO_POLICIES.supportEscalation.email}.`;
}

// Keep only well-formed user/assistant turns; the client cannot inject system or tool messages.
function sanitizeHistory(history: MessagePayload[]): ChatCompletionMessageParam[] {
  return history
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, MAX_MESSAGE_CHARS) }));
}

interface TurnState {
  products?: AssistantResponse["products"];
  orderTracking?: AssistantResponse["orderTracking"];
  ticketCreated?: AssistantResponse["ticketCreated"];
  pendingAction?: PendingAction;
  ticketsThisTurn: number;
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolContext,
  state: TurnState
): Promise<unknown> {
  // Models sometimes emit non-breaking/unicode hyphens (SHP‑2025‑9821); normalise to ASCII.
  const str = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim().replace(/[\u2010-\u2015\u2212]/g, "-") : undefined;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

  switch (name) {
    case "search_products": {
      const products = await toolSearchProducts({
        query: str(args.query),
        category: str(args.category),
        minPrice: num(args.min_price),
        maxPrice: num(args.max_price),
        brand: str(args.brand),
      });
      state.products = products;
      // The model gets a compact view; the UI gets the full product cards.
      return products.length
        ? products.map((p) => ({
            name: p.name,
            brand: p.brand,
            price: p.formattedPrice,
            rating: p.rating,
            reviews: p.reviewCount,
            inStock: p.stock > 0,
            highlights: Object.entries(p.specifications).slice(0, 4).map(([k, v]) => `${k}: ${v}`),
          }))
        : { results: 0, note: "No matching products. Suggest broadening the search." };
    }

    case "list_my_orders": {
      if (!context.userId) return { requiresSignIn: true };
      const orders = await prisma.order.findMany({
        where: { userId: context.userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { orderNumber: true, status: true, total: true, createdAt: true, _count: { select: { items: true } } },
      });
      return orders.length
        ? orders.map((o) => ({
            orderNumber: o.orderNumber,
            status: o.status,
            total: formatPrice(o.total),
            placed: formatShortDate(o.createdAt),
            items: o._count.items,
          }))
        : { orders: 0 };
    }

    case "get_order_tracking": {
      const orderNumber = str(args.order_number) ?? (await toolGetLatestOrderNumber(context));
      if (!orderNumber) return context.userId ? { orders: 0 } : { requiresSignIn: true };
      const tracking = await toolGetOrderTracking({ orderNumber }, context);
      if (tracking.found && !tracking.requiresAuth) {
        state.orderTracking = tracking;
        const t = tracking;
        return {
          orderNumber: t.orderNumber,
          status: t.status,
          carrier: t.carrier,
          estimatedDelivery: t.estimatedDelivery,
          latestEvent: t.timeline[0] ?? null,
          shownToCustomerAsCard: true,
        };
      }
      return { found: false, message: tracking.message };
    }

    case "propose_order_action": {
      if (!context.userId) return { requiresSignIn: true };
      const orderNumber = str(args.order_number)?.toUpperCase();
      const action = args.action === "return" ? "RETURN" : args.action === "cancel" ? "CANCEL" : undefined;
      if (!orderNumber || !action) return { error: "order_number and action are required" };

      const eligibility = await toolCheckOrderEligibility({ orderNumber }, context);
      if ("eligible" in eligibility && eligibility.eligible === false) {
        return { allowed: false, message: eligibility.message };
      }
      const e = eligibility as { cancellable: boolean; returnable: boolean; cancellationRule: string; returnRule: string; currentStatus: string };
      const allowed = action === "CANCEL" ? e.cancellable : e.returnable;
      const rule = action === "CANCEL" ? e.cancellationRule : e.returnRule;
      if (!allowed) return { allowed: false, currentStatus: e.currentStatus, rule };

      state.pendingAction = {
        orderNumber,
        action,
        reason: str(args.reason) ?? (action === "CANCEL" ? "Requested via Shopizo Assistant" : "Return requested via Shopizo Assistant"),
        summary: rule,
      };
      return { allowed: true, rule, confirmationButtonShown: true };
    }

    case "create_support_ticket": {
      if (state.ticketsThisTurn >= 1) return { error: "A ticket was already created in this reply." };
      state.ticketsThisTurn++;
      const priority = str(args.priority) as "LOW" | "MEDIUM" | "HIGH" | "URGENT" | undefined;
      const ticket = await toolCreateSupportTicket(
        {
          customerName: context.userName ?? "Customer",
          customerEmail: context.userEmail ?? "",
          category: str(args.category) ?? "GENERAL",
          priority: priority ?? "MEDIUM",
          subject: str(args.subject) ?? "Customer support request",
          message: str(args.message) ?? "Customer requested assistance via chat.",
          orderNumber: str(args.order_number),
        },
        context
      );
      state.ticketCreated = ticket;
      return { ticketNumber: ticket.ticketNumber, priority: ticket.priority, responseTime: SHOPIZO_POLICIES.supportEscalation.averageResponseTime };
    }

    case "get_store_policy": {
      const topicMap: Record<string, string> = { returns: "return", coupons: "coupon", contact: "contact" };
      const topic = str(args.topic) ?? "";
      return toolGetStorePolicy({ topic: topicMap[topic] ?? topic });
    }

    default:
      return { error: `Unknown tool ${name}` };
  }
}

function suggestionsFor(state: TurnState): string[] {
  if (state.pendingAction) return ["Keep my order", "Talk to Human Support"];
  if (state.ticketCreated) return ["Where is my order?", "What are your support hours?"];
  if (state.orderTracking) return ["Can I cancel this order?", "What is the return policy?", "Show my other orders"];
  if (state.products?.length) return ["Compare the top two", "Any coupons I can use?", "Show cheaper options"];
  return ["Find wireless headphones under ₹2,000", "Where is my order?", "What is your return policy?"];
}

/**
 * LLM tool-calling agent. Throws on API failure so the caller can fall back
 * to the rule-based assistant.
 */
export async function runLlmAssistant(
  groq: Groq,
  history: MessagePayload[],
  context: ToolContext
): Promise<AssistantResponse> {
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: buildSystemPrompt(context) },
    ...sanitizeHistory(history),
  ];
  const state: TurnState = { ticketsThisTurn: 0 };

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const isLastRound = round === MAX_TOOL_ROUNDS;
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages,
      tools: TOOLS,
      tool_choice: isLastRound ? "none" : "auto",
      temperature: 0.3,
      // Reasoning tokens count toward the limit, so allow headroom; keep reasoning light for chat latency.
      max_tokens: IS_REASONING_MODEL ? 2000 : 600,
      ...(IS_REASONING_MODEL ? { reasoning_effort: "low" as const, include_reasoning: false } : {}),
    });

    if (process.env.NODE_ENV === "development") {
      const u = completion.usage;
      console.log(`[assistant] round ${round}: ${u?.prompt_tokens} in / ${u?.completion_tokens} out tokens`);
    }

    const reply = completion.choices[0]?.message;
    if (!reply) throw new Error("Empty completion from model");

    const toolCalls = reply.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return {
        message: reply.content?.trim() || "How else can I help you today?",
        products: state.products?.length ? state.products : undefined,
        orderTracking: state.orderTracking,
        ticketCreated: state.ticketCreated,
        pendingAction: state.pendingAction,
        suggestions: suggestionsFor(state),
      };
    }

    messages.push({ role: "assistant", content: reply.content ?? "", tool_calls: toolCalls });

    for (const call of toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        args = {};
      }
      let result: unknown;
      try {
        result = await runTool(call.function.name, args, context, state);
      } catch (err) {
        console.error(`Assistant tool ${call.function.name} failed:`, err);
        result = { error: "This lookup failed. Apologise and suggest trying again or contacting support." };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  throw new Error("Assistant exceeded tool rounds without a reply");
}
