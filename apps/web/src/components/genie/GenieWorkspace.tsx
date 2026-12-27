"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, ShoppingBag, Sparkles, Zap } from "lucide-react";
import type {
  CartView,
  ClarificationDecision,
  ClarificationOption,
  ConversationDetailView,
  ConversationSummaryView,
  GenieConversationState,
  GenieModelStatusResponse,
  GenieRecommendationCard,
  GenieToolTraceEntry,
  LlmTokenUsage,
  MultiTurnResolution,
  OrderApprovalPacket,
  OrderPreviewView,
  OrderView,
  UserProfileView,
  UsualOrderSuggestion,
  VoiceLocale,
} from "@twiggy/contracts";
import { formatInr } from "../../design-system";
import { cartApi, genieApi, ordersApi, profileApi } from "../../lib/api";
import { ChatInput } from "../ai/ChatInput";
import { ChatMessage } from "../ai/ChatMessage";
import { ClarificationPromptCard } from "../ai/ClarificationPromptCard";
import { ExtractedConstraintsBar } from "../ai/ExtractedConstraintsBar";
import { LanguageModeBadge } from "../ai/LanguageModeBadge";
import { ModelStatusBar } from "../ai/ModelStatusBar";
import { MultiTurnContextBar } from "../ai/MultiTurnContextBar";
import { NeuralThinkingBeam } from "../ai/NeuralThinkingBeam";
import { OrderApprovalCard } from "../ai/OrderApprovalCard";
import { UsualOrderCard } from "../ai/UsualOrderCard";
import { useAuth } from "../auth/AuthProvider";
import { ToastViewport, type ToastMessage } from "../feedback/Toast";
import { Header } from "../layout/Header";
import { OrderStatus } from "../orders/OrderStatus";
import {
  formatLiveOrderChatNotice,
  mergeLiveOrderUpdateIntoList,
  useLiveOrderTracking,
} from "../realtime";
import { GenieDrawer } from "./GenieDrawer";
import { GenieLeftPanel } from "./GenieLeftPanel";
import { ContextualCravingsBar } from "../discovery/ContextualCravingsBar";
import { GenieRecommendationStrip } from "./GenieRecommendationStrip";
import { GenieStateProgressBar } from "./GenieStateProgressBar";
import { resolveGenieInteractionState } from "./interactionStateMachine";
import { GenieRightPanel } from "./GenieRightPanel";
import { speakGenieText, stopGenieSpeech, VoiceControlBar } from "../voice";
import { streamGenieChatTurn } from "./sseClient";
import { GENIE_STARTER_PROMPTS, type GenieWorkspaceMode, type WorkspaceChatItem } from "./types";

function formatClock(date = new Date()): string {
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

/**
 * Phase 09 · Step 9.4 — Signature 3-Panel Twiggy Genie AI Workspace.
 *
 * Desktop (lg+/xl+):
 *  - Left Panel (272px): New conversation, Recent conversations, Saved orders, Profile shortcut
 *  - Middle Panel (fluid): Streaming/orchestrated conversation, Recommendation cards,
 *    Clarification questions, Tool traces, 10-point Order Approval cards
 *  - Right Panel (360px): Live Cart, Restaurant info, Quantities, Server-verified Total & Checkout preview
 *
 * Mobile / Tablet:
 *  - Collapses Left sidebar and Right live cart cleanly into accessible slide-over drawers.
 */
export function GenieWorkspace() {
  const router = useRouter();
  const { user, profileComplete, logout } = useAuth();
  const { subscribeToUpdates } = useLiveOrderTracking();

  // Mode: "orchestrated" (structured 7-component turn) or "stream" (live SSE LLM stream)
  const [mode, setMode] = useState<GenieWorkspaceMode>("orchestrated");

  // Left panel state
  const [conversations, setConversations] = useState<ConversationSummaryView[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderView[]>([]);
  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [usualSuggestions, setUsualSuggestions] = useState<UsualOrderSuggestion[]>([]);
  const [reorderingRestId, setReorderingRestId] = useState<string | null>(null);

  // Middle panel state
  const [messages, setMessages] = useState<WorkspaceChatItem[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm Twiggy Genie. Tell me what you're craving — along with your budget, delivery time, spice level, or dietary needs — and I'll find verified dishes, build your cart, and ask for your confirmation before placing any order.",
      timestamp: "",
    },
  ]);
  const [modelStatus, setModelStatus] = useState<GenieModelStatusResponse | null>(null);
  const [lastUsage, setLastUsage] = useState<LlmTokenUsage | null>(null);
  const [convState, setConvState] = useState<GenieConversationState | null>(null);
  const [lastResolution, setLastResolution] = useState<MultiTurnResolution | null>(null);
  const [sending, setSending] = useState(false);
  const [voiceLocale, setVoiceLocale] = useState<VoiceLocale>("en-IN");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Right panel state
  const [cart, setCart] = useState<CartView | null>(null);
  const [preview, setPreview] = useState<OrderPreviewView | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Mobile drawers & toasts
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const urlPromptConsumedRef = useRef(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback((t: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, ...t }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3600);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const c = await cartApi.get();
      setCart(c);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  const refreshSidebarData = useCallback(async () => {
    await Promise.allSettled([
      genieApi.listConversations(20).then((r) => setConversations(r.conversations)),
      ordersApi.list({ page: 1, limit: 8 }).then((r) => setRecentOrders(r.orders)),
      profileApi.get().then(setProfile),
      genieApi.getUsualOrders({ limit: 2 }).then((r) => setUsualSuggestions(r.suggestions)),
      genieApi.modelStatus().then(setModelStatus),
      refreshCart(),
    ]);
  }, [refreshCart]);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome" && !m.timestamp ? { ...m, timestamp: formatClock() } : m,
      ),
    );
  }, []);

  useEffect(() => {
    void refreshSidebarData();
  }, [refreshSidebarData]);

  // Step 10.1 — Push live SSE order status transitions into Genie chat & Left Panel Saved Orders
  useEffect(() => {
    return subscribeToUpdates((payload) => {
      setRecentOrders((prev) => mergeLiveOrderUpdateIntoList(prev, payload));
      setMessages((prev) => [
        ...prev,
        {
          id: `live_${payload.eventId}`,
          role: "assistant",
          content: formatLiveOrderChatNotice(payload),
          timestamp: formatClock(new Date(payload.timestamp)),
          placedOrder: payload.order ?? null,
        },
      ]);
      pushToast({
        variant: payload.status === "CANCELLED" ? "warning" : "info",
        title: `Order ${payload.stageLabel}`,
        description: `${payload.restaurantName} · ${payload.note}`,
      });
    });
  }, [subscribeToUpdates, pushToast]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  useEffect(() => {
    if (urlPromptConsumedRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initialPrompt = params.get("prompt")?.trim();
    if (!initialPrompt) return;
    urlPromptConsumedRef.current = true;
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, "", cleanUrl);
    const t = setTimeout(() => {
      void handleSendMessage(initialPrompt);
    }, 250);
    return () => clearTimeout(t);
  }, []);

  const handleNewConversation = async () => {
    setLeftDrawerOpen(false);
    setPreview(null);
    setConvState(null);
    setLastResolution(null);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: "assistant",
        content: "Started a fresh Genie conversation! What would you like to eat today?",
        timestamp: formatClock(),
      },
    ]);
    try {
      const created = await genieApi.createConversation({
        title: "New Genie Order",
        channel: "web",
      });
      setActiveConversationId(created.id);
      setConversations((prev) => [created, ...prev]);
    } catch {
      setActiveConversationId(null);
    }
  };

  const handleSelectConversation = async (conversationId: string) => {
    setLeftDrawerOpen(false);
    setActiveConversationId(conversationId);
    try {
      const detail = await genieApi.getConversation(conversationId);
      setMessages(
        detail.messages.length > 0
          ? detail.messages.map((m: ConversationDetailView["messages"][number]) => ({
              id: m.id,
              role: m.role === "user" ? "user" : "assistant",
              content: m.content,
              timestamp: new Date(m.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              traces: Array.isArray(m.toolCalls)
                ? (m.toolCalls as GenieToolTraceEntry[])
                : undefined,
            }))
          : [
              {
                id: `empty_${conversationId}`,
                role: "assistant",
                content: "Conversation loaded. Tell me what you'd like to order!",
                timestamp: formatClock(),
              },
            ],
      );
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Could not open conversation",
        description: err instanceof Error ? err.message : "Try again.",
      });
    }
  };

  const handleSendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: WorkspaceChatItem = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: formatClock(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    // Ensure a persistent conversation exists
    let convId = activeConversationId;
    if (!convId) {
      try {
        const created = await genieApi.createConversation({
          title: trimmed.slice(0, 48),
          channel: "web",
        });
        convId = created.id;
        setActiveConversationId(created.id);
        setConversations((prev) => [created, ...prev]);
      } catch {
        // continue gracefully without persistence
      }
    }

    // Mode A: Live SSE Streaming (when user selects Stream mode & model is ready)
    if (mode === "stream" && modelStatus?.ready) {
      const assistantId = `a_${Date.now()}`;
      const streamTraces: GenieToolTraceEntry[] = [];
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          timestamp: formatClock(),
          streaming: true,
          traces: [],
        },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamGenieChatTurn(
          {
            conversationId: convId ?? undefined,
            messages: [
              ...messages
                .filter((m) => m.id !== "welcome")
                .slice(-12)
                .map((m) => ({ role: m.role, content: m.content })),
              { role: "user", content: trimmed },
            ],
            signal: controller.signal,
          },
          {
            onTextDelta: (delta) => {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
              );
            },
            onToolCall: (tc) => {
              streamTraces.push({
                stepIndex: streamTraces.length,
                toolCallId: tc.toolCallId,
                toolName: tc.toolName as GenieToolTraceEntry["toolName"],
                args: tc.args,
                ok: true,
                errorCode: null,
                durationMs: 0,
                timestamp: new Date().toISOString(),
              });
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, traces: [...streamTraces] } : m)),
              );
            },
            onUsage: (u) => setLastUsage(u),
            onError: (e) => {
              pushToast({
                variant: "error",
                title: e.code ?? "Stream Error",
                description: e.message,
              });
            },
          },
        );
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content:
                      m.content ||
                      (err instanceof Error ? err.message : "Could not stream response."),
                    streaming: false,
                  }
                : m,
            ),
          );
        }
      } finally {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
        );
        abortRef.current = null;
        setSending(false);
        await refreshCart();
      }
      return;
    }

    // Mode B: Structured 7-Component Orchestrated Turn (zero API key required, full UI cards)
    try {
      const [orchRes, extRes] = await Promise.all([
        genieApi.orchestrate({
          message: trimmed,
          conversationId: convId ?? undefined,
          conversationState: convState
            ? (convState as unknown as Record<string, unknown>)
            : undefined,
          pendingConfirmationId:
            preview?.confirmationId ?? convState?.pendingConfirmationId ?? undefined,
        }),
        genieApi.extractIntent({ text: trimmed }).catch(() => null),
      ]);

      if (orchRes.conversationState) {
        setConvState(orchRes.conversationState as unknown as GenieConversationState);
      }
      if (orchRes.multiTurnResolution) {
        setLastResolution(orchRes.multiTurnResolution as unknown as MultiTurnResolution);
      }
      if (orchRes.cartSnapshot) {
        setCart(orchRes.cartSnapshot as unknown as CartView);
      } else {
        await refreshCart();
      }
      if (orchRes.orderPreview) {
        setPreview(orchRes.orderPreview as unknown as OrderPreviewView);
      }
      if (orchRes.orderResult && typeof orchRes.orderResult.id === "string") {
        setPreview(null);
        void ordersApi.list({ page: 1, limit: 8 }).then((r) => setRecentOrders(r.orders));
      }

      const assistantItem: WorkspaceChatItem = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: orchRes.assistantMessage,
        timestamp: formatClock(),
        traces: orchRes.toolTraces,
        recommendations: orchRes.recommendations,
        clarificationDecision: (orchRes.clarificationDecision ??
          null) as ClarificationDecision | null,
        approvalPacket: (orchRes.approvalPacket ?? null) as OrderApprovalPacket | null,
        extracted: extRes?.extracted ?? null,
        safetyConflicts: extRes?.safetyConflicts ?? [],
        placedOrder:
          orchRes.orderResult && typeof orchRes.orderResult.id === "string"
            ? (orchRes.orderResult as unknown as OrderView)
            : null,
      };
      setMessages((prev) => [...prev, assistantItem]);
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Genie turn failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleAddRecommendation = async (rec: GenieRecommendationCard) => {
    setAddingDishId(rec.dishId);
    try {
      const updated = await cartApi.addItem({ dishId: rec.dishId, quantity: 1 });
      setCart(updated);
      setPreview(null);
      pushToast({
        variant: "success",
        title: "Added to live cart",
        description: `1× ${rec.dishName} (${formatInr(rec.dishPriceInr)}) added.`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Policy or cart block",
        description: err instanceof Error ? err.message : "Could not add dish.",
      });
    } finally {
      setAddingDishId(null);
    }
  };

  const handleCartQty = async (cartItemId: string, quantity: number) => {
    setCartBusy(true);
    try {
      const updated = await cartApi.updateItem(cartItemId, { quantity });
      setCart(updated);
      setPreview(null);
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Quantity update failed",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setCartBusy(false);
    }
  };

  const handleCartRemove = async (cartItemId: string) => {
    setCartBusy(true);
    try {
      const updated = await cartApi.removeItem(cartItemId);
      setCart(updated);
      setPreview(null);
    } finally {
      setCartBusy(false);
    }
  };

  const handleClearCart = async () => {
    setCartBusy(true);
    try {
      const updated = await cartApi.clear();
      setCart(updated);
      setPreview(null);
    } finally {
      setCartBusy(false);
    }
  };

  const handlePreviewCheckout = async () => {
    setCartBusy(true);
    try {
      const p = await ordersApi.preview();
      setPreview(p);
      pushToast({
        variant: "info",
        title: "Server preview ready",
        description: `Confirmation ${p.confirmationId} minted (valid 5 min).`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Checkout preview blocked",
        description: err instanceof Error ? err.message : "Review your cart.",
      });
    } finally {
      setCartBusy(false);
    }
  };

  const handleApproveOrder = async (payload: {
    confirmationId: string;
    highValueConfirmed: boolean;
  }) => {
    setPlacingOrder(true);
    try {
      const placed = await ordersApi.place(payload);
      setPreview(null);
      await refreshCart();
      void ordersApi.list({ page: 1, limit: 8 }).then((r) => setRecentOrders(r.orders));
      setMessages((prev) => [
        ...prev,
        {
          id: `placed_${placed.id}`,
          role: "assistant",
          content: `Order ${placed.id} has been placed at ${placed.restaurant.name}! Final total: ${formatInr(placed.total)} · Estimated delivery: ${placed.estimatedMinutes} min.`,
          timestamp: formatClock(),
          placedOrder: placed,
        },
      ]);
      pushToast({
        variant: "success",
        title: "Order placed!",
        description: `Order ${placed.id} is now ${placed.status}.`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Could not place order",
        description: err instanceof Error ? err.message : "Refresh preview and retry.",
      });
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleDeclineApproval = async (confirmationId: string) => {
    try {
      await genieApi.confirmApproval({
        confirmationId,
        userReply: "No, edit cart",
        explicitApproved: false,
      });
    } catch {
      // ignore if already expired
    }
    setPreview(null);
    pushToast({
      variant: "info",
      title: "Preview cancelled",
      description: "Your cart is ready for edits.",
    });
  };

  const handleSelectClarification = (opt: ClarificationOption) => {
    void handleSendMessage(opt.replyText);
  };

  const handleReorderUsual = async (restaurantId: string) => {
    setReorderingRestId(restaurantId);
    try {
      const res = await genieApi.reorderUsual({
        restaurantId,
        replaceCartOnRestaurantMismatch: true,
      });
      if (res.cart) setCart(res.cart);
      setPreview(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `usual_${Date.now()}`,
          role: "assistant",
          content: res.assistantMessage,
          timestamp: formatClock(),
        },
      ]);
      pushToast({
        variant: "success",
        title: "Usual order added to cart",
        description: `${res.addedItemCount} verified item(s) added after live safety re-check.`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Usual order blocked",
        description: err instanceof Error ? err.message : "Unable to add usual order.",
      });
    } finally {
      setReorderingRestId(null);
    }
  };

  const handleVoiceTranscript = async (payload: {
    transcript: string;
    confidence: number;
    locale: VoiceLocale;
  }) => {
    const trimmed = payload.transcript.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `vu_${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: formatClock(),
      },
    ]);
    setSending(true);
    try {
      const res = await genieApi.voiceTurn({
        transcript: trimmed,
        locale: payload.locale,
        confidence: payload.confidence,
        conversationId: activeConversationId ?? undefined,
        conversationState: convState
          ? (convState as unknown as Record<string, unknown>)
          : undefined,
        pendingConfirmationId:
          preview?.confirmationId ?? convState?.pendingConfirmationId ?? undefined,
        pendingRequiresHighValueConfirm: preview?.requiresHighValueConfirm ?? false,
      });

      const orch = res.orchestration;
      if (orch?.conversationState) {
        setConvState(orch.conversationState as unknown as GenieConversationState);
      }
      if (orch?.multiTurnResolution) {
        setLastResolution(orch.multiTurnResolution as unknown as MultiTurnResolution);
      }
      if (orch?.cartSnapshot) {
        setCart(orch.cartSnapshot as unknown as CartView);
      } else if (orch) {
        await refreshCart();
      }
      if (orch?.orderPreview) {
        setPreview(orch.orderPreview as unknown as OrderPreviewView);
      }

      const displayMsg = orch?.assistantMessage ?? res.speechReplyText;
      setMessages((prev) => [
        ...prev,
        {
          id: `va_${Date.now()}`,
          role: "assistant",
          content: displayMsg,
          timestamp: formatClock(),
          traces: orch?.toolTraces,
          recommendations: orch?.recommendations,
          clarificationDecision: (orch?.clarificationDecision ??
            null) as ClarificationDecision | null,
          approvalPacket: (orch?.approvalPacket ?? null) as OrderApprovalPacket | null,
          placedOrder:
            orch?.orderResult && typeof orch.orderResult.id === "string"
              ? (orch.orderResult as unknown as OrderView)
              : null,
        },
      ]);

      if (autoSpeak) {
        speakGenieText(res.speechReplyText, {
          locale: payload.locale,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Voice turn failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
    router.refresh();
  };

  const leftPanelNode = (
    <GenieLeftPanel
      conversations={conversations}
      activeConversationId={activeConversationId}
      recentOrders={recentOrders}
      userName={user?.name}
      userEmail={user?.email}
      profile={profile}
      profileComplete={profileComplete}
      onNewConversation={() => void handleNewConversation()}
      onSelectConversation={(cid) => void handleSelectConversation(cid)}
      onTrackOrderInChat={(orderId) => {
        setLeftDrawerOpen(false);
        void handleSendMessage(`Track my order ${orderId}`);
      }}
      onLogout={() => void handleLogout()}
    />
  );

  const rightPanelNode = (
    <GenieRightPanel
      cart={cart}
      preview={preview}
      mutating={cartBusy}
      placingOrder={placingOrder}
      onUpdateQuantity={(id, qty) => void handleCartQty(id, qty)}
      onRemoveItem={(id) => void handleCartRemove(id)}
      onClearCart={() => void handleClearCart()}
      onPreviewCheckout={() => void handlePreviewCheckout()}
      onConfirmCheckout={(p) => void handleApproveOrder(p)}
      onClosePreview={() => setPreview(null)}
    />
  );

  const interactionMeta = resolveGenieInteractionState({
    messages,
    sending,
    addingDishId,
    previewLoading: cartBusy,
    placingOrder,
    cart,
    activePreview: preview,
    recentOrders,
  });

  return (
    <div className="flex h-screen flex-col bg-twiggy-cream text-twiggy-charcoal">
      <Header
        activePath="/genie"
        cartItemCount={cart?.totalUnits ?? 0}
        userName={user?.name ?? null}
      />

      {/* Mobile Drawer Controls Bar (< xl) */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 xl:hidden">
        <button
          type="button"
          onClick={() => setLeftDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream px-3 py-1.5 text-xs font-semibold text-twiggy-charcoal"
        >
          <History className="h-3.5 w-3.5 text-twiggy-forest" />
          History & Profile
        </button>

        <button
          type="button"
          onClick={() => setRightDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-3 py-1.5 text-xs font-semibold text-white tabular-nums"
        >
          <ShoppingBag className="h-3.5 w-3.5 text-twiggy-mint" />
          Live Cart ({cart?.totalUnits ?? 0} · {formatInr(cart?.pricing.total ?? 0)})
        </button>
      </div>

      {/* Signature 3-Panel Desktop Workspace */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1">
        {/* LEFT PANEL (Desktop >= lg) */}
        <div className="hidden w-[272px] shrink-0 border-r border-slate-200 lg:block">
          {leftPanelNode}
        </div>

        {/* MIDDLE PANEL — Streaming & Orchestrated Chat Workspace */}
        <section
          aria-label="Genie AI conversation workspace"
          className="flex min-w-0 flex-1 flex-col bg-twiggy-cream"
        >
          {/* Status & Mode Header */}
          <div className="space-y-2 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[11px] font-bold text-twiggy-forest">
                  <Sparkles className="h-3.5 w-3.5 text-twiggy-fresh" />
                  Twiggy Genie Workspace
                </span>
                <LanguageModeBadge language="hinglish" compact />
              </div>

              <div className="inline-flex rounded-twiggy-sm border border-slate-200 bg-twiggy-cream p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMode("orchestrated")}
                  className={
                    mode === "orchestrated"
                      ? "rounded-lg bg-twiggy-forest px-2.5 py-1 text-white"
                      : "px-2.5 py-1 text-slate-600"
                  }
                >
                  7-Component Orchestrated
                </button>
                <button
                  type="button"
                  onClick={() => setMode("stream")}
                  className={
                    mode === "stream"
                      ? "inline-flex items-center gap-1 rounded-lg bg-twiggy-forest px-2.5 py-1 text-white"
                      : "inline-flex items-center gap-1 px-2.5 py-1 text-slate-600"
                  }
                >
                  <Zap className="h-3 w-3" />
                  Live SSE Stream
                </button>
              </div>
            </div>

            <ModelStatusBar status={modelStatus} lastUsage={lastUsage} />
            <GenieStateProgressBar
              meta={interactionMeta}
              isBusy={sending || Boolean(addingDishId) || cartBusy || placingOrder}
              onRecover={handleNewConversation}
            />
            {convState && convState.turnCount > 0 && (
              <MultiTurnContextBar state={convState} resolution={lastResolution} />
            )}
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.length <= 2 && (
              <ContextualCravingsBar
                city={profile?.city ?? "Bengaluru"}
                compact
                onSelectPrompt={(prompt) => void handleSendMessage(prompt)}
              />
            )}
            {usualSuggestions.length > 0 && messages.length <= 2 && (
              <UsualOrderCard
                suggestion={usualSuggestions[0]!}
                reordering={reorderingRestId === usualSuggestions[0]!.restaurantId}
                onReorder={(rid) => void handleReorderUsual(rid)}
              />
            )}
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                role={msg.role}
                content={msg.content}
                timestamp={msg.timestamp}
                streaming={msg.streaming}
                traces={msg.traces}
                attachmentSlot={
                  msg.role === "assistant" ? (
                    <div className="space-y-3">
                      {msg.extracted && (
                        <ExtractedConstraintsBar
                          extracted={msg.extracted}
                          safetyConflicts={msg.safetyConflicts}
                        />
                      )}

                      {msg.clarificationDecision?.shouldAsk && (
                        <ClarificationPromptCard
                          decision={msg.clarificationDecision}
                          disabled={sending}
                          onSelectOption={handleSelectClarification}
                        />
                      )}

                      {msg.recommendations && msg.recommendations.length > 0 && (
                        <GenieRecommendationStrip
                          recommendations={msg.recommendations}
                          addingDishId={addingDishId}
                          onAddDish={(rec) => void handleAddRecommendation(rec)}
                          onAskNewProposals={() =>
                            void handleSendMessage("Find another restaurant with fresh proposals")
                          }
                        />
                      )}

                      {msg.approvalPacket && (
                        <OrderApprovalCard
                          packet={msg.approvalPacket}
                          submitting={placingOrder}
                          onApprove={(p) => void handleApproveOrder(p)}
                          onDecline={(cid) => void handleDeclineApproval(cid)}
                        />
                      )}

                      {msg.placedOrder && (
                        <div className="space-y-2 rounded-card border border-emerald-200 bg-white p-3.5 shadow-surface">
                          <OrderStatus
                            status={msg.placedOrder.status}
                            etaMinutes={msg.placedOrder.estimatedMinutes}
                            isCancellable={msg.placedOrder.isCancellable}
                          />
                          <Link
                            href={`/orders/${msg.placedOrder.id}`}
                            className="inline-flex text-xs font-semibold text-twiggy-forest hover:underline"
                          >
                            Open full live tracking page →
                          </Link>
                        </div>
                      )}
                    </div>
                  ) : undefined
                }
              />
            ))}
            <NeuralThinkingBeam active={sending} />
            <div ref={endRef} />
          </div>

          {/* Sticky Composer (Text + Voice STT/TTS sharing identical approval workflow) */}
          <div className="border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
            <VoiceControlBar
              disabled={sending}
              locale={voiceLocale}
              onLocaleChange={setVoiceLocale}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
              speaking={isSpeaking}
              onStopSpeaking={() => {
                stopGenieSpeech();
                setIsSpeaking(false);
              }}
              onTranscriptReady={(p) => void handleVoiceTranscript(p)}
            />
            <ChatInput
              loading={sending}
              onSend={(t) => void handleSendMessage(t)}
              onStop={() => {
                abortRef.current?.abort();
                setSending(false);
              }}
              quickPrompts={
                messages.length <= 2
                  ? GENIE_STARTER_PROMPTS
                  : [
                      "Make it two",
                      "Something less spicy",
                      "Keep it under ₹300",
                      "Preview my order",
                    ]
              }
            />
          </div>
        </section>

        {/* RIGHT PANEL (Desktop >= xl) */}
        <div className="hidden w-[360px] shrink-0 border-l border-slate-200 bg-twiggy-cream/40 xl:block">
          {rightPanelNode}
        </div>
      </div>

      {/* Mobile Accessible Drawers */}
      <GenieDrawer
        open={leftDrawerOpen}
        onClose={() => setLeftDrawerOpen(false)}
        side="left"
        title="Conversations & Profile"
      >
        {leftPanelNode}
      </GenieDrawer>

      <GenieDrawer
        open={rightDrawerOpen}
        onClose={() => setRightDrawerOpen(false)}
        side="right"
        title="Live Cart & Preview"
      >
        {rightPanelNode}
      </GenieDrawer>

      <ToastViewport
        toasts={toasts}
        onDismiss={(tid) => setToasts((prev) => prev.filter((x) => x.id !== tid))}
      />
    </div>
  );
}
