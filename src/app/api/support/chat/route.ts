import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientIp, RULES } from "@/lib/rateLimit";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { runShopizoAssistant } from "@/lib/ai/agent";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    const { messages, sessionId: requestedSessionId } = await req.json();

    const limited = checkRateLimit(RULES.chat, user?.id ?? clientIp(req));
    if (limited) return limited;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages array is required" },
        { status: 400 }
      );
    }

    const context = {
      userId: user?.id,
      userEmail: user?.email,
      userName: user?.name,
    };

    // Run the AI assistant orchestrator
    const assistantResult = await runShopizoAssistant(messages, context);

    // Save session & message in background/database for audit
    try {
      // Reuse a session only if it belongs to the same user (or is a guest session for a guest)
      let session =
        typeof requestedSessionId === "string"
          ? await prisma.chatSession.findFirst({
              where: { id: requestedSessionId, userId: user?.id ?? null },
            })
          : null;

      if (!session) {
        session = await prisma.chatSession.create({
          data: {
            userId: user?.id || null,
          },
        });
      }

      const lastUserMsg = messages[messages.length - 1];
      if (lastUserMsg) {
        await prisma.chatMessage.create({
          data: {
            sessionId: session.id,
            role: "user",
            content: lastUserMsg.content,
          },
        });
      }

      await prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          role: "assistant",
          content: assistantResult.message,
          toolCalls: JSON.stringify({
            engine: assistantResult.engine,
            productCount: assistantResult.products?.length ?? 0,
            orderTracked: assistantResult.orderTracking?.orderNumber ?? null,
            ticket: assistantResult.ticketCreated?.ticketNumber ?? null,
            pendingAction: assistantResult.pendingAction ?? null,
          }),
        },
      });

      return NextResponse.json({
        ...assistantResult,
        sessionId: session.id,
      });
    } catch {
      // Return assistant result even if chat logging encounters non-fatal issue
      return NextResponse.json(assistantResult);
    }
  } catch (err) {
    console.error("Support chat API error:", err);
    return NextResponse.json(
      {
        message: "I am having temporary trouble connecting to the catalog network. You can browse all items on our homepage or contact our human support team directly.",
        suggestions: ["Talk to Human Support", "Return Policy", "Browse Electronics"],
      },
      { status: 200 }
    );
  }
}
