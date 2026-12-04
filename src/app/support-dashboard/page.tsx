"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Headphones,
  Search,
  CheckCircle2,
  Send,
  Package,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";
import type { ApiTicketDetail, ApiTicketListItem } from "@/types/api";

async function fetchTickets(filters: { status: string; priority: string; search: string }) {
  const params = new URLSearchParams();
  if (filters.status !== "ALL") params.set("status", filters.status);
  if (filters.priority !== "ALL") params.set("priority", filters.priority);
  if (filters.search) params.set("search", filters.search);
  try {
    const res = await fetch(`/api/support/tickets?${params.toString()}`);
    return res.ok ? ((await res.json()).tickets as ApiTicketListItem[]) || [] : null;
  } catch {
    return null;
  }
}

async function fetchTicket(id: string): Promise<ApiTicketDetail | null> {
  try {
    const res = await fetch(`/api/support/tickets/${id}`);
    return res.ok ? (await res.json()).ticket : null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

export default function SupportDashboardPage() {
  const { user, loading: authLoading } = useAuth();

  const [tickets, setTickets] = useState<ApiTicketListItem[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<ApiTicketDetail | null>(null);
  const hasSelection = useRef(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  // The search box applies on Enter/Refresh, not on every keystroke
  const [appliedSearch, setAppliedSearch] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [replyText, setReplyText] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [submittingReply, setSubmittingReply] = useState(false);

  // Reloads the ticket list (applying the search box); the effect below does the fetch.
  const loadTickets = () => {
    setAppliedSearch(search.trim());
    setReloadCount((n) => n + 1);
  };

  const fetchTicketDetail = async (id: string) => {
    const ticket = await fetchTicket(id);
    if (ticket) {
      hasSelection.current = true;
      setSelectedTicket(ticket);
    }
  };

  // Visitors without access see the restricted screen below, so only staff load tickets.
  const isStaff = user?.role === "STAFF" || user?.role === "ADMIN";
  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    fetchTickets({ status: statusFilter, priority: priorityFilter, search: appliedSearch }).then(async (list) => {
      if (!active) return;
      if (!list) {
        toast.error("Failed to load tickets");
        return;
      }
      setTickets(list);
      // Open the first ticket if none is selected yet
      if (list.length > 0 && !hasSelection.current) {
        const first = await fetchTicket(list[0].id);
        if (active && first && !hasSelection.current) {
          hasSelection.current = true;
          setSelectedTicket(first);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [isStaff, statusFilter, priorityFilter, appliedSearch, reloadCount]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicket) return;

    setSubmittingReply(true);
    try {
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: replyText.trim(),
          isInternalNote,
        }),
      });

      if (res.ok) {
        toast.success(isInternalNote ? "Internal note added" : "Reply sent to customer");
        setReplyText("");
        setIsInternalNote(false);
        await fetchTicketDetail(selectedTicket.id);
        loadTickets();
      } else {
        toast.error("Failed to send message");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    if (!selectedTicket) return;
    try {
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Ticket marked as ${newStatus}`);
        await fetchTicketDetail(selectedTicket.id);
        loadTickets();
      }
    } catch {
      toast.error("Could not update status");
    }
  };

  if (!authLoading && (!user || (user.role !== "STAFF" && user.role !== "ADMIN"))) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-gray-900">Restricted Access</h2>
        <p className="text-xs text-gray-500">
          This dashboard requires Staff or Administrator privileges. Please sign in with an authorized account.
        </p>
        <Link href="/login" className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Sign In as Staff
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-black text-gray-950 flex items-center gap-2">
            <Headphones className="w-6 h-6 text-indigo-600" />
            Support Agent Desk
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Manage escalated AI conversations, live customer tickets, and internal notes
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors"
          >
            Switch to Admin Panel
          </Link>
          <button
            onClick={loadTickets}
            className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <Search className="w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search ticket #, customer name, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadTickets()}
            className="w-full text-xs bg-transparent focus:outline-none placeholder:text-gray-400"
          />
        </div>

        <div className="flex items-center gap-3 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WAITING_ON_CUSTOMER">Waiting on Customer</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-medium"
          >
            <option value="ALL">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>
      </div>

      {/* Two Column Layout: Ticket List & Conversation Thread */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[720px]">
        {/* Left Column: Tickets Queue */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 shadow-xs flex flex-col overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
            <span className="text-xs font-bold text-gray-900">Tickets Queue ({tickets.length})</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
            {tickets.map((t) => {
              const isSelected = selectedTicket?.id === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => fetchTicketDetail(t.id)}
                  className={`p-4 cursor-pointer transition-colors space-y-2 ${
                    isSelected ? "bg-indigo-50/60 border-l-4 border-indigo-600" : "hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-indigo-700">#{t.ticketNumber}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        t.priority === "URGENT" || t.priority === "HIGH"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {t.priority}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-gray-900 line-clamp-1">{t.subject}</p>

                  <div className="flex items-center justify-between text-[11px] text-gray-500">
                    <span>{t.customerName}</span>
                    <span className="text-[10px] font-bold uppercase text-gray-400">{t.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Ticket Conversation & Details */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-100 shadow-xs flex flex-col overflow-hidden">
          {selectedTicket ? (
            <>
              {/* Ticket Top bar */}
              <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-indigo-700">
                      #{selectedTicket.ticketNumber}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 uppercase">
                      {selectedTicket.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900 mt-1">{selectedTicket.subject}</h3>
                  <p className="text-[11px] text-gray-500">
                    Customer: <strong>{selectedTicket.customerName}</strong> ({selectedTicket.customerEmail})
                  </p>
                </div>

                {/* Status Switcher Buttons */}
                <div className="flex items-center gap-1.5">
                  {selectedTicket.status !== "RESOLVED" && (
                    <button
                      onClick={() => handleUpdateStatus("RESOLVED")}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Resolved
                    </button>
                  )}
                  {selectedTicket.status === "RESOLVED" && (
                    <button
                      onClick={() => handleUpdateStatus("OPEN")}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>

              {/* Order Context if attached */}
              {selectedTicket.order && (
                <div className="px-5 py-2.5 bg-indigo-50/50 border-b border-indigo-100 flex items-center justify-between text-xs text-indigo-900">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-indigo-600" />
                    <span>Attached Order: <strong>#{selectedTicket.order.orderNumber}</strong> ({selectedTicket.order.status})</span>
                  </div>
                  <Link
                    href={`/orders/${selectedTicket.order.orderNumber}`}
                    className="font-bold text-indigo-700 hover:underline flex items-center gap-1"
                  >
                    View Shipment →
                  </Link>
                </div>
              )}

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50/40">
                {selectedTicket.messages &&
                  selectedTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-4 rounded-2xl text-xs space-y-1.5 ${
                        m.isInternalNote
                          ? "bg-amber-50 border border-amber-200 text-amber-950"
                          : m.senderRole === "STAFF" || m.senderRole === "ADMIN"
                          ? "bg-indigo-600 text-white ml-8 shadow-xs"
                          : "bg-white border border-gray-100 text-gray-800 mr-8 shadow-xs"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] opacity-75 font-bold uppercase tracking-wider">
                        <span>
                          {m.isInternalNote ? "🔒 Internal Staff Note" : m.sender?.name || m.senderRole}
                        </span>
                        <span>{formatDate(m.createdAt)}</span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap">{m.message}</p>
                    </div>
                  ))}
              </div>

              {/* Reply Form */}
              <form onSubmit={handleSendReply} className="p-4 bg-white border-t border-gray-100 space-y-3">
                <div className="flex items-center gap-4 text-xs font-semibold text-gray-700">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="noteType"
                      checked={!isInternalNote}
                      onChange={() => setIsInternalNote(false)}
                      className="text-indigo-600"
                    />
                    <span>Reply to Customer</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer text-amber-700">
                    <input
                      type="radio"
                      name="noteType"
                      checked={isInternalNote}
                      onChange={() => setIsInternalNote(true)}
                      className="text-amber-600"
                    />
                    <span>Private Internal Note</span>
                  </label>
                </div>

                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    placeholder={
                      isInternalNote
                        ? "Add internal team note (not visible to customer)..."
                        : "Type public reply to customer..."
                    }
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="submit"
                    disabled={submittingReply || !replyText.trim()}
                    className={`px-5 rounded-xl font-bold text-xs uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition-all shadow-xs disabled:opacity-40 ${
                      isInternalNote
                        ? "bg-amber-600 hover:bg-amber-700"
                        : "bg-indigo-600 hover:bg-indigo-700"
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400 p-8">
              Select a ticket from the queue to review conversation history and respond.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
