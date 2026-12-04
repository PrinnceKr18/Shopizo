import Groq from "groq-sdk";
import { ORDER_NUMBER_REGEX } from "../ids";
import { runLlmAssistant } from "./llmAgent";
import { SHOPIZO_POLICIES } from "./knowledgeBase";
import {
  toolSearchProducts,
  toolGetOrderTracking,
  toolCheckOrderEligibility,
  toolExecuteOrderAction,
  toolCreateSupportTicket,
  toolGetStorePolicy,
  toolGetLatestOrderNumber,
  ToolContext,
} from "./tools";

// Bounded waits: if Groq is slow or rate-limited, answer from the rule-based fallback
// instead of leaving the shopper staring at a typing indicator.
const groq = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 20_000, maxRetries: 1 })
  : null;

export interface MessagePayload {
  role: "user" | "assistant" | "system";
  content: string;
}

/** A cancel/return the assistant proposed. Nothing changes until the customer presses Confirm in the UI. */
export interface PendingAction {
  orderNumber: string;
  action: "CANCEL" | "RETURN";
  reason: string;
  summary: string;
}

/** A tracking lookup that found the customer's order (the only kind shown as a tracking card). */
export type OrderTrackingDetails = Extract<Awaited<ReturnType<typeof toolGetOrderTracking>>, { timeline: unknown }>;

export interface AssistantResponse {
  message: string;
  products?: Awaited<ReturnType<typeof toolSearchProducts>>;
  orderTracking?: OrderTrackingDetails;
  ticketCreated?: Awaited<ReturnType<typeof toolCreateSupportTicket>>;
  policyInfo?: ReturnType<typeof toolGetStorePolicy>;
  actionResult?: Awaited<ReturnType<typeof toolExecuteOrderAction>>;
  pendingAction?: PendingAction;
  suggestions?: string[];
  /** Which engine answered: the LLM agent, or the keyword fallback. */
  engine?: "llm" | "rules";
}

/**
 * Entry point. Uses the LLM tool-calling agent when a Groq key is configured,
 * and falls back to the rule-based router if there is no key or the API fails.
 */
export async function runShopizoAssistant(
  history: MessagePayload[],
  context: ToolContext
): Promise<AssistantResponse> {
  if (groq) {
    try {
      return { ...(await runLlmAssistant(groq, history, context)), engine: "llm" };
    } catch (err) {
      console.error("LLM assistant failed, using rule-based fallback:", err);
    }
  }
  return { ...(await runRuleBasedAssistant(history, context)), engine: "rules" };
}

// Keyword/regex router: works with no API key and as a fallback during LLM outages.
async function runRuleBasedAssistant(
  history: MessagePayload[],
  context: ToolContext
): Promise<AssistantResponse> {
  const latestMessage = history[history.length - 1]?.content || "";
  const lowerMsg = latestMessage.toLowerCase();

  // 1. Detect Human Escalation
  const wantsHuman =
    /\b(human|real person|live agent|support agent|customer care|complaint)\b/.test(lowerMsg) ||
    /\b(talk|speak|connect|chat) (to|with) (an? )?(agent|support|someone)\b/.test(lowerMsg);
  if (wantsHuman) {
    const ticket = await toolCreateSupportTicket(
      {
        customerName: context.userName || "Customer",
        customerEmail: context.userEmail || "customer@example.com",
        category: "GENERAL",
        priority: "HIGH",
        subject: "Customer requested human agent assistance",
        message: latestMessage,
      },
      context
    );

    return {
      message: `I've connected you with our human support team! A support ticket has been created for your request. An executive will review your inquiry and follow up promptly.`,
      ticketCreated: ticket,
      suggestions: [
        "What are your human support operating hours?",
        "Where is my order?",
        "Browse trending deals",
      ],
    };
  }

  // Customer declined a pending cancel/return confirmation
  if (/^(no|nope|keep)\b/.test(lowerMsg.trim())) {
    return {
      message: "No problem. Your order hasn't been changed. Anything else I can help with?",
      suggestions: ["Track my order", "Browse trending deals", "What coupons are active?"],
    };
  }

  // 2. Cancellation / return requests (checked before tracking, which also matches order numbers)
  const orderRegex = ORDER_NUMBER_REGEX;
  // "cancel" / "cancellation", but not "noise cancelling" / "cancelled"
  const wantsCancel = /\bcancel(lation)?\b/.test(lowerMsg);
  const wantsReturn = /\b(return|refund)\b/.test(lowerMsg) && !lowerMsg.includes("policy");
  if (wantsCancel || wantsReturn) {
    const orderMatchInMsg = latestMessage.match(orderRegex);
    const isCancel = wantsCancel;

    if (orderMatchInMsg && orderMatchInMsg[1]) {
      const orderNumber = orderMatchInMsg[1].toUpperCase();

      if (!context.userId) {
        return {
          message: `Please **sign in** to cancel or return order #${orderNumber}. For your security, only the account that placed an order can change it.`,
          suggestions: ["Sign in to my account", "What is your return policy?"],
        };
      }

      const eligibility = await toolCheckOrderEligibility({ orderNumber }, context);
      if (eligibility.eligible === false) {
        return { message: eligibility.message, suggestions: ["Talk to Human Support", "Track my order"] };
      }

      const allowed = isCancel ? eligibility.cancellable : eligibility.returnable;
      const rule = isCancel ? eligibility.cancellationRule : eligibility.returnRule;
      if (!allowed) {
        return { message: rule, suggestions: ["Talk to Human Support", `Track ${orderNumber}`] };
      }

      // Two-step flow: the action only runs once the customer explicitly confirms.
      const confirmed = /\bconfirm\b/.test(lowerMsg);
      const verb = isCancel ? "cancel" : "return";
      if (!confirmed) {
        return {
          pendingAction: {
            orderNumber,
            action: isCancel ? "CANCEL" : "RETURN",
            reason: isCancel ? "Requested in chat assistant" : "Return initiated via chat",
            summary: rule,
          },
          message: `${rule}

Do you want me to **${verb}** order #${orderNumber}? Reply **"Confirm ${verb} ${orderNumber}"** to proceed.`,
          suggestions: [`Confirm ${verb} ${orderNumber}`, "No, keep my order", "Talk to Human Support"],
        };
      }

      const result = await toolExecuteOrderAction(
        {
          orderNumber,
          actionType: isCancel ? "CANCEL" : "RETURN",
          reason: isCancel ? "Requested in chat assistant" : "Return initiated via chat",
        },
        context
      );
      return {
        message: result.message,
        actionResult: result,
        suggestions: isCancel
          ? ["Track order", "Browse replacement items", "View return policy"]
          : ["View refund timeline", "Talk to Human Support"],
      };
    }

    const policy = toolGetStorePolicy({ topic: isCancel ? "cancel" : "return" });
    return {
      message: isCancel
        ? `**Shopizo Cancellation Policy:** ${SHOPIZO_POLICIES.cancellation.rule} If your order has already shipped, you can refuse the package at delivery or initiate a return upon receipt. Share your order number (e.g. \`SHP-2025-9821\`) and I can check it for you.`
        : `**Shopizo Return Policy:** We offer a 7-day hassle-free replacement or refund window. Items must be in original condition with tags and packaging intact. Please provide your Order Number (e.g., \`SHP-2025-9821\`) so I can check your order eligibility!`,
      policyInfo: policy,
      suggestions: ["Check return for SHP-2025-9821", "Talk to Human Support", "Refund timelines"],
    };
  }

  // 3. Detect Order Tracking (e.g. "Where is my order", "Track SHP-2025-9821", "SHP-...")
  const orderMatch = latestMessage.match(orderRegex);

  if (orderMatch && orderMatch[1]) {
    const orderNumber = orderMatch[1];
    const tracking = await toolGetOrderTracking({ orderNumber }, context);

    if (tracking.found && !tracking.requiresAuth) {
      return {
        message: `Here is the current tracking status for order #${tracking.orderNumber}. It is currently **${tracking.status}** with carrier ${tracking.carrier}.`,
        orderTracking: tracking,
        suggestions: [
          `Can I cancel order #${tracking.orderNumber}?`,
          `Return policy for #${tracking.orderNumber}`,
          "Find bestsellers",
        ],
      };
    } else if (tracking.requiresAuth) {
      return {
        message: tracking.message || "Please sign in to view tracking details.",
        suggestions: ["Sign in to my account", "Search products", "Help with return policy"],
      };
    } else {
      return {
        message: tracking.message || "Order not found.",
        suggestions: ["Track order SHP-2025-9821", "Track order SHP-2025-4158", "Contact human support"],
      };
    }
  }

  // If user says "where is my order" without an ID
  if (lowerMsg.includes("where is my order") || lowerMsg.includes("track my order") || lowerMsg.includes("track order")) {
    if (!context.userId) {
      return {
        message: `I can certainly help you track your package! Please enter your **Order Number** (e.g. \`SHP-2025-9821\`), or sign in to your Shopizo account to view all your recent deliveries automatically.`,
        suggestions: ["Track SHP-2025-9821", "Track SHP-2025-4158", "Login to account"],
      };
    } else {
      // Find user's latest order from DB
      const latestOrderNumber = await toolGetLatestOrderNumber(context);
      if (!latestOrderNumber) {
        return {
          message: "You don't have any orders yet. Want me to help you find something?",
          suggestions: ["Find wireless headphones under ₹2,000", "Browse trending deals"],
        };
      }
      const tracking = await toolGetOrderTracking({ orderNumber: latestOrderNumber }, context);
      if (tracking.found && !tracking.requiresAuth) {
        return {
          message: `Here is your most recent active order (${tracking.orderNumber}):`,
          orderTracking: tracking,
          suggestions: ["Can I cancel this order?", "Delivery timelines", "Browse new arrivals"],
        };
      }
    }
  }

  // 4. Detect Policy Questions (Shipping, Payments, Warranty, Coupons)
  if (lowerMsg.includes("shipping") || lowerMsg.includes("delivery charge") || lowerMsg.includes("how long")) {
    const policy = toolGetStorePolicy({ topic: "shipping" });
    return {
      message: `🚚 **Shopizo Shipping & Delivery:**\n• **Free Standard Shipping** on all orders above ₹999 (Flat ₹99 for smaller orders).\n• **Express Delivery** available for ₹199.\n• **Delivery Timeline:** 2–3 business days for major metropolitan areas; 4–7 business days across other cities.`,
      policyInfo: policy,
      suggestions: ["What coupons are active?", "Track my order", "Payment options"],
    };
  }

  if (lowerMsg.includes("coupon") || lowerMsg.includes("promo") || lowerMsg.includes("discount code") || lowerMsg.includes("offer")) {
    const coupons = toolGetStorePolicy({ topic: "coupon" });
    return {
      message: `🎉 **Active Shopizo Coupons for You:**\n• \`SHOPIZO10\`: 10% OFF on orders above ₹999 (Max ₹500)\n• \`WELCOME500\`: Flat ₹500 OFF on orders above ₹2,499\n• \`SUPERDEAL20\`: 20% OFF festive discount above ₹1,500 (Max ₹1,000)\n\nYou can apply any of these codes directly during checkout!`,
      policyInfo: coupons,
      suggestions: ["Show headphones under ₹2,000", "View deals", "Start shopping"],
    };
  }

  if (lowerMsg.includes("payment") || lowerMsg.includes("cod") || lowerMsg.includes("credit card") || lowerMsg.includes("upi")) {
    return {
      message: `💳 **Accepted Payment Methods:**\n• UPI (Google Pay, PhonePe, Paytm, BHIM)\n• Credit & Debit Cards (Visa, MasterCard, RuPay, Amex)\n• Net Banking across 50+ major banks\n• Cash on Delivery (COD) available for orders up to ₹25,000.\n\nAll transactions are secured with 256-bit bank-grade encryption.`,
      suggestions: ["Are returns free?", "Active promo codes", "Find smartwatches"],
    };
  }

  // 5. Product Search & Recommendations (LLM + Catalog or Direct Catalog Search)
  let maxPrice: number | undefined;
  const priceUnderMatch = lowerMsg.match(/(?:under|below|less than)\s*(?:₹|rs\.?|inr)?\s*(\d+[\d,]*)/i);
  if (priceUnderMatch) {
    maxPrice = parseInt(priceUnderMatch[1].replace(/,/g, ""), 10);
  }

  let searchCategory: string | undefined;
  if (lowerMsg.includes("headphone") || lowerMsg.includes("earbud") || lowerMsg.includes("watch") || lowerMsg.includes("electronic")) {
    searchCategory = "electronics";
  } else if (lowerMsg.includes("shoe") || lowerMsg.includes("sneaker") || lowerMsg.includes("brogue") || lowerMsg.includes("footwear")) {
    searchCategory = "footwear";
  } else if (lowerMsg.includes("shirt") || lowerMsg.includes("cloth") || lowerMsg.includes("fashion")) {
    searchCategory = "fashion";
  } else if (lowerMsg.includes("coffee") || lowerMsg.includes("kitchen") || lowerMsg.includes("dutch oven")) {
    searchCategory = "home-kitchen";
  } else if (lowerMsg.includes("skin") || lowerMsg.includes("beauty") || lowerMsg.includes("serum")) {
    searchCategory = "beauty";
  } else if (lowerMsg.includes("bag") || lowerMsg.includes("wallet") || lowerMsg.includes("duffle")) {
    searchCategory = "accessories";
  } else if (/\b(books?|novels?|reading)\b/.test(lowerMsg)) {
    searchCategory = "books";
  }

  // Clean query string
  const cleanQuery = latestMessage
    .replace(/(?:find|show|search|recommend|looking for|under|below|less than|₹|rs\.?|\d+[\d,]*)/gi, "")
    .trim();

  // Attempt database catalogue search
  const foundProducts = await toolSearchProducts({
    query: cleanQuery || searchCategory,
    category: searchCategory,
    maxPrice,
  });

  if (foundProducts.length > 0) {
    // If LLM is available, craft a nuanced recommendation using Groq or OpenAI
    let aiExplanation = `Here are the top matches I found in our catalogue`;
    if (maxPrice) aiExplanation += ` under ₹${maxPrice.toLocaleString("en-IN")}`;
    aiExplanation += `:`;

    return {
      message: aiExplanation,
      products: foundProducts,
      suggestions: [
        "Compare these products",
        "What are the delivery charges?",
        "Check available coupons",
      ],
    };
  }

  // General fallback for general queries
  return {
    message: `Hello! I'm your Shopizo shopping assistant 👋 I can help you discover products, track live shipments, answer policy questions, and resolve issues.

Try asking:
• *"Find wireless headphones under ₹2,000"*
• *"Where is my order #SHP-2025-9821?"*
• *"What is the return policy?"*
• *"Talk to human support"*`,
    suggestions: [
      "Find wireless headphones under ₹2,000",
      "Where is my order #SHP-2025-9821?",
      "What are the active coupons?",
      "Talk to Human Support",
    ],
  };
}
