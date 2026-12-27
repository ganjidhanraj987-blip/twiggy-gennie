'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { OrderNotificationItem, OrderTrackingSsePayload } from "@twiggy/contracts";
import { useAuth } from "../auth/AuthProvider";
import {
  buildNotificationFromLivePayload,
  connectOrderSseStream,
} from "./orderSseClient";

export type LiveConnectionState = "idle" | "connecting" | "connected" | "reconnecting";

type LiveUpdateListener = (payload: OrderTrackingSsePayload) => void;

interface LiveOrderTrackingContextValue {
  connectionState: LiveConnectionState;
  notifications: readonly OrderNotificationItem[];
  unreadCount: number;
  latestByOrderId: Readonly<Record<string, OrderTrackingSsePayload>>;
  markAllRead: () => void;
  markRead: (notificationId: string) => void;
  clearNotifications: () => void;
  subscribeToUpdates: (listener: LiveUpdateListener) => () => void;
}

const LiveOrderTrackingContext = createContext<LiveOrderTrackingContextValue>({
  connectionState: "idle",
  notifications: [],
  unreadCount: 0,
  latestByOrderId: {},
  markAllRead: () => undefined,
  markRead: () => undefined,
  clearNotifications: () => undefined,
  subscribeToUpdates: () => () => undefined,
});

/**
 * Step 10.1 — App-Wide Real-Time Order SSE Provider.
 * Maintains a single authenticated `/api/orders/stream` connection whenever a user is
 * signed in, fanning live status transitions out simultaneously to:
 *   1. Active Order page (`/orders/[id]`)
 *   2. Genie Chat workspace (`/genie`)
 *   3. Order History (`/orders`)
 *   4. Global Notification Bell (`Header` -> `NotificationBell`)
 */
export function LiveOrderTrackingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [connectionState, setConnectionState] = useState<LiveConnectionState>("idle");
  const [notifications, setNotifications] = useState<OrderNotificationItem[]>([]);
  const [latestByOrderId, setLatestByOrderId] = useState<
    Record<string, OrderTrackingSsePayload>
  >({});

  const listenersRef = useRef<Set<LiveUpdateListener>>(new Set());
  const seenEventsRef = useRef<Set<string>>(new Set());

  const fanOut = useCallback((payload: OrderTrackingSsePayload, notifyUser: boolean) => {
    setLatestByOrderId((prev) => ({ ...prev, [payload.orderId]: payload }));

    if (notifyUser && !seenEventsRef.current.has(payload.eventId)) {
      seenEventsRef.current.add(payload.eventId);
      const item = buildNotificationFromLivePayload(payload);
      setNotifications((prev) => [item, ...prev].slice(0, 25));

      for (const listener of [...listenersRef.current]) {
        try {
          listener(payload);
        } catch {
          // ignore listener errors
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setConnectionState("idle");
      setNotifications([]);
      setLatestByOrderId({});
      seenEventsRef.current.clear();
      return;
    }

    let cancelled = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const startStream = async () => {
      if (cancelled) return;
      activeController = new AbortController();
      setConnectionState(attempt === 0 ? "connecting" : "reconnecting");

      try {
        await connectOrderSseStream(
          { signal: activeController.signal },
          {
            onConnected: () => {
              attempt = 0;
              setConnectionState("connected");
            },
            onSnapshot: (snap) => {
              seenEventsRef.current.add(snap.eventId);
              fanOut(snap, false);
            },
            onStatusUpdate: (evt) => {
              fanOut(evt, true);
            },
          },
        );
      } catch {
        // Reconnect with bounded exponential backoff unless unmounted/logged out
      }

      if (!cancelled && attempt < 5) {
        attempt += 1;
        setConnectionState("reconnecting");
        const delayMs = Math.min(15000, 1500 * Math.pow(1.6, Math.min(attempt, 5)));
        retryTimer = setTimeout(() => {
          void startStream();
        }, delayMs);
      } else if (!cancelled) {
        setConnectionState("idle");
      }
    };

    void startStream();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      activeController?.abort();
    };
  }, [user, fanOut]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
    );
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const subscribeToUpdates = useCallback((listener: LiveUpdateListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const value = useMemo<LiveOrderTrackingContextValue>(
    () => ({
      connectionState,
      notifications,
      unreadCount,
      latestByOrderId,
      markAllRead,
      markRead,
      clearNotifications,
      subscribeToUpdates,
    }),
    [
      connectionState,
      notifications,
      unreadCount,
      latestByOrderId,
      markAllRead,
      markRead,
      clearNotifications,
      subscribeToUpdates,
    ],
  );

  return (
    <LiveOrderTrackingContext.Provider value={value}>
      {children}
    </LiveOrderTrackingContext.Provider>
  );
}

export function useLiveOrderTracking(): LiveOrderTrackingContextValue {
  return useContext(LiveOrderTrackingContext);
}
