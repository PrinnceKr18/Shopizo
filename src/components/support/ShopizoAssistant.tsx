"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  X,
  Minimize2,
  Maximize2,
  Send,
  Sparkles,
  Bot,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  LifeBuoy,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

import type { ApiAssistantReply } from "@/types/api";

// IDs and clock times for chat messages, created in event handlers (never during render).
let messageSeq = 0;
const newMessageId = (prefix: string) => `${prefix}-${Date.now()}-${++messageSeq}`;
const clockTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function welcomeMessage(): ChatMessage {
  return {
    id: "welcome-1",
    sender: "assistant",
    text: `Hi! Welcome to Shopizo 👋 I'm your personal shopping assistant. I can help you discover products, track orders, understand returns, and resolve common shopping issues. How can I help you today?`,
    timestamp: clockTime(),
    suggestions: [
      "Find wireless headphones under ₹2,000",
      "Where is my order #SHP-2025-9821?",
      "What is your return policy?",
      "Talk to Human Support",
    ],
  };
}

// Renders the small markdown subset the assistant uses: **bold**, *italic*, `code`.
// Built from React nodes (no innerHTML), so message text can never inject markup.
function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
          return (
            <code key={i} className="px-1 py-0.5 rounded bg-gray-100 text-indigo-700 font-mono text-[0.85em]">
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  products?: ApiAssistantReply["products"];
  orderTracking?: ApiAssistantReply["orderTracking"];
  ticketCreated?: ApiAssistantReply["ticketCreated"];
  actionResult?: ApiAssistantReply["actionResult"];
  pendingAction?: PendingAction;
  pendingState?: "idle" | "working" | "done" | "dismissed";
  suggestions?: string[];
}

interface PendingAction {
  orderNumber: string;
  action: "CANCEL" | "RETURN";
  reason: string;
  summary: string;
}

export default function ShopizoAssistant() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // The panel only renders after the shopper opens it, so the client-side clock is safe here.
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()]);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isMinimized, loading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: newMessageId("msg"),
      sender: "user",
      text,
      timestamp: clockTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const historyPayload = messages.concat(userMsg).map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text,
      }));

      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyPayload,
          sessionId,
        }),
      });

      const data = await res.json();

      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      const assistantMsg: ChatMessage = {
        id: newMessageId("ast"),
        sender: "assistant",
        text: data.message || data.error || "Sorry, something went wrong. Please try again.",
        timestamp: clockTime(),
        products: data.products,
        orderTracking: data.orderTracking,
        ticketCreated: data.ticketCreated,
        actionResult: data.actionResult,
        pendingAction: data.pendingAction,
        pendingState: data.pendingAction ? "idle" : undefined,
        suggestions: data.suggestions,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: newMessageId("err"),
          sender: "assistant",
          text: "I experienced a temporary connection hiccup with our service. You can browse our homepage catalogue or request to connect with a human support specialist.",
          timestamp: clockTime(),
          suggestions: ["Talk to Human Support", "Track order SHP-2025-9821"],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const setPendingState = (msgId: string, pendingState: ChatMessage["pendingState"]) =>
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, pendingState } : m)));

  const pushAssistantNote = (text: string, suggestions?: string[]) =>
    setMessages((prev) => [
      ...prev,
      {
        id: newMessageId("ast"),
        sender: "assistant",
        text,
        timestamp: clockTime(),
        suggestions,
      },
    ]);

  // The order only changes here, when the customer presses Confirm. This calls the same
  // authenticated endpoints as the Orders page; the AI model can never trigger it itself.
  const confirmPendingAction = async (msgId: string, pa: PendingAction) => {
    setPendingState(msgId, "working");
    const endpoint = pa.action === "CANCEL" ? "cancel" : "return";
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(pa.orderNumber)}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: pa.reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPendingState(msgId, "idle");
        pushAssistantNote(data.error || "I couldn't complete that request. Please try again or contact support.", [
          "Talk to Human Support",
        ]);
        return;
      }
      setPendingState(msgId, "done");
      pushAssistantNote(
        pa.action === "CANCEL"
          ? `Done. Order **${pa.orderNumber}** is cancelled. If you paid online, the refund goes back to your original payment method within 3-5 business days.`
          : `Done. Your return for **${pa.orderNumber}** is registered. Our courier will schedule a pickup within 2 business days; please keep the original packaging ready.`,
        ["Track my order", "Browse trending deals"]
      );
    } catch {
      setPendingState(msgId, "idle");
      pushAssistantNote("Network problem while contacting Shopizo. Please try again.");
    }
  };

  const dismissPendingAction = (msgId: string) => {
    setPendingState(msgId, "dismissed");
    pushAssistantNote("No problem. Your order hasn't been changed.", ["Track my order", "Find something new"]);
  };

  return (
    <aside aria-label="Customer Support Assistant" className="fixed bottom-6 right-6 z-50">
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          className="group relative flex items-center gap-3 bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 text-white p-3.5 sm:px-5 sm:py-3.5 rounded-full shadow-2xl hover:shadow-indigo-500/40 hover:scale-105 active:scale-95 transition-all duration-300 border border-white/20"
          aria-label="Open Shopizo Assistant"
        >
          <div className="relative">
            <Bot className="w-6 h-6" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-indigo-900" />
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-bold leading-tight flex items-center gap-1">
              Shopizo Assistant
              <Sparkles className="w-3 h-3 text-amber-300" />
            </span>
            <span className="text-[10px] text-indigo-200 leading-tight">Ask anything • 24/7 AI</span>
          </div>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          className={`bg-white rounded-3xl shadow-2xl border border-gray-200/90 flex flex-col overflow-hidden transition-all duration-300 ${
            isMinimized
              ? "w-80 h-16"
              : "w-[94vw] sm:w-[440px] h-[620px] max-h-[85vh]"
          }`}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-700 via-indigo-800 to-slate-900 text-white px-5 py-3.5 flex items-center justify-between shadow-xs shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white border border-white/20">
                <Bot className="w-5 h-5 text-indigo-200" />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-indigo-900" />
              </div>
              <div>
                <h3 className="text-sm font-bold flex items-center gap-1.5 leading-tight">
                  Shopizo Assistant
                  <span className="text-[10px] bg-amber-500/30 text-amber-300 font-semibold px-2 py-0.2 rounded-full border border-amber-400/20">
                    AI Concierge
                  </span>
                </h3>
                <p className="text-[11px] text-indigo-200 leading-tight">
                  Always online • Connected to live database
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1.5 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title={isMinimized ? "Expand" : "Minimize"}
              >
                {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body (when not minimized) */}
          {!isMinimized && (
            <>
              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/70 text-xs sm:text-sm">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-end gap-2 max-w-[88%]">
                      {msg.sender === "assistant" && (
                        <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] shrink-0 mb-1">
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                      )}

                      <div
                        className={`p-3.5 rounded-2xl whitespace-pre-wrap leading-relaxed ${
                          msg.sender === "user"
                            ? "bg-indigo-600 text-white rounded-br-xs shadow-xs"
                            : "bg-white text-gray-800 rounded-bl-xs border border-gray-100 shadow-sm"
                        }`}
                      >
                        <FormattedText text={msg.text} />
                      </div>
                    </div>

                    <span className="text-[10px] text-gray-400 mt-1 px-1">
                      {msg.timestamp}
                    </span>

                    {/* Interactive Product Carousel inside Chat */}
                    {msg.products && msg.products.length > 0 && (
                      <div className="w-full mt-2.5 space-y-2 overflow-x-auto no-scrollbar pb-1">
                        <div className="flex gap-2.5">
                          {msg.products.map((p) => (
                            <div
                              key={p.id}
                              className="w-56 shrink-0 bg-white rounded-xl border border-gray-200 p-2.5 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                            >
                              <img
                                src={p.image}
                                alt={p.name}
                                className="w-full h-28 object-cover rounded-lg mb-2"
                              />
                              <p className="text-[10px] text-indigo-600 uppercase font-bold tracking-wider">{p.brand}</p>
                              <p className="text-xs font-semibold text-gray-900 line-clamp-1">{p.name}</p>
                              <div className="flex items-baseline justify-between mt-1 mb-2">
                                <span className="text-xs font-black text-gray-950">{p.formattedPrice}</span>
                                {p.discountPercent && (
                                  <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1 py-0.2 rounded">
                                    {p.discountPercent}% OFF
                                  </span>
                                )}
                              </div>
                              <Link
                                href={p.productUrl}
                                onClick={() => setIsOpen(false)}
                                className="mt-auto w-full bg-gray-900 hover:bg-indigo-600 text-white text-[11px] font-semibold py-1.5 rounded-lg text-center flex items-center justify-center gap-1 transition-colors"
                              >
                                View Product
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Interactive Order Tracking Card */}
                    {msg.orderTracking && (
                      <div className="w-full mt-2 bg-white rounded-2xl border border-indigo-100 p-4 shadow-sm">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-3">
                          <div>
                            <span className="text-[10px] text-gray-400 block font-semibold uppercase">Tracking Order</span>
                            <span className="text-xs font-bold text-gray-900">#{msg.orderTracking.orderNumber}</span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 uppercase">
                            {msg.orderTracking.status}
                          </span>
                        </div>

                        <div className="text-xs space-y-1 mb-3 text-gray-600">
                          <p><strong>Carrier:</strong> {msg.orderTracking.carrier}</p>
                          <p><strong>AWB Tracking:</strong> {msg.orderTracking.trackingNumber}</p>
                          <p><strong>Estimated Delivery:</strong> {msg.orderTracking.estimatedDelivery}</p>
                        </div>

                        {/* Timeline */}
                        {msg.orderTracking.timeline && msg.orderTracking.timeline.length > 0 && (
                          <div className="border-t border-gray-100 pt-2 space-y-2">
                            <p className="text-[10px] font-bold text-gray-400 uppercase">Live Updates</p>
                            <div className="space-y-2">
                              {msg.orderTracking.timeline.slice(0, 3).map((evt, idx) => (
                                <div key={idx} className="flex items-start gap-2 text-xs">
                                  <div className="w-2 h-2 rounded-full bg-indigo-600 mt-1 shrink-0" />
                                  <div>
                                    <p className="font-semibold text-gray-800">{evt.description}</p>
                                    <p className="text-[10px] text-gray-400">{evt.location} • {evt.time}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between">
                          <span className="text-[10px] text-amber-600 font-semibold">Demo Sandbox Carrier</span>
                          <Link
                            href={`/orders/${msg.orderTracking.orderNumber}`}
                            onClick={() => setIsOpen(false)}
                            className="text-[11px] font-bold text-indigo-600 hover:underline flex items-center gap-0.5"
                          >
                            Full Order Details
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Support Ticket Created Card */}
                    {msg.ticketCreated && (
                      <div className="w-full mt-2 bg-gradient-to-br from-indigo-50 to-amber-50/50 rounded-2xl border border-indigo-200 p-4 shadow-sm text-xs">
                        <div className="flex items-center gap-2 text-indigo-700 font-bold mb-1">
                          <LifeBuoy className="w-4 h-4 text-indigo-600" />
                          <span>Support Ticket Created</span>
                        </div>
                        <p className="text-gray-700 leading-relaxed">
                          Your ticket reference is <strong>#{msg.ticketCreated.ticketNumber}</strong> ({msg.ticketCreated.priority} Priority).
                        </p>
                        <p className="text-[11px] text-gray-500 mt-1">
                          Our support desk agents will review your conversation history and contact you shortly.
                        </p>
                        {(user?.role === "STAFF" || user?.role === "ADMIN") && (
                          <Link
                            href={`/support-dashboard`}
                            onClick={() => setIsOpen(false)}
                            className="inline-block mt-2 text-[11px] font-bold text-indigo-600 hover:underline"
                          >
                            Open in Staff Support Desk →
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Pending cancel/return confirmation */}
                    {msg.pendingAction && (
                      <div className="w-full mt-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm text-xs">
                        <div className="flex items-center gap-2 font-bold text-amber-800 mb-1">
                          {msg.pendingAction.action === "CANCEL" ? (
                            <AlertCircle className="w-4 h-4" />
                          ) : (
                            <RotateCcw className="w-4 h-4" />
                          )}
                          <span>
                            {msg.pendingAction.action === "CANCEL" ? "Cancel" : "Return"} order {msg.pendingAction.orderNumber}?
                          </span>
                        </div>
                        <p className="text-gray-700 leading-relaxed">{msg.pendingAction.summary}</p>

                        {msg.pendingState === "done" && (
                          <p className="mt-3 flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" /> Completed
                          </p>
                        )}
                        {msg.pendingState === "dismissed" && (
                          <p className="mt-3 font-semibold text-gray-500">Kept. No changes made.</p>
                        )}
                        {(msg.pendingState === "idle" || msg.pendingState === "working") && (
                          <div className="mt-3 flex gap-2">
                            <button
                              onClick={() => confirmPendingAction(msg.id, msg.pendingAction!)}
                              disabled={msg.pendingState === "working"}
                              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold transition-colors"
                            >
                              {msg.pendingState === "working"
                                ? "Working…"
                                : `Confirm ${msg.pendingAction.action === "CANCEL" ? "cancellation" : "return"}`}
                            </button>
                            <button
                              onClick={() => dismissPendingAction(msg.id)}
                              disabled={msg.pendingState === "working"}
                              className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold transition-colors"
                            >
                              Keep order
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Suggestions quick chips */}
                    {msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {msg.suggestions.map((sug, sIdx) => (
                          <button
                            key={sIdx}
                            onClick={() => handleSendMessage(sug)}
                            className="text-[11px] bg-white hover:bg-indigo-50 text-indigo-700 font-medium px-2.5 py-1 rounded-full border border-indigo-100 hover:border-indigo-300 transition-colors shadow-xs text-left"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Typing Indicator */}
                {loading && (
                  <div className="flex items-center gap-2 text-gray-400 text-xs">
                    <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                      <Bot className="w-3.5 h-3.5 animate-spin" />
                    </div>
                    <div className="bg-white border border-gray-100 px-3 py-2 rounded-2xl flex items-center gap-1 shadow-xs">
                      <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div className="p-3 bg-white border-t border-gray-100 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder="Ask about products, orders, returns..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={loading}
                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-full text-xs sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0 shadow-sm"
                    title="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex items-center justify-between text-[10px] text-gray-400 mt-2 px-2">
                  <span className="flex items-center gap-1">
                    <Bot className="w-3 h-3 text-indigo-500" />
                    Shopizo AI Model
                  </span>
                  <button
                    onClick={() => handleSendMessage("Talk to Human Support")}
                    className="text-indigo-600 hover:underline font-semibold"
                  >
                    Talk to Human Support
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
