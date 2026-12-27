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
import type { CartView } from "@twiggy/contracts";
import {
  CART_UPDATED_EVENT,
  cartApi,
  type CartUpdatedEventDetail,
} from "../../lib/api";
import { useAuth } from "../auth/AuthProvider";

export interface CartContextValue {
  cart: CartView | null;
  totalUnits: number;
  subtotal: number;
  loading: boolean;
  justUpdated: boolean;
  refreshCart: () => Promise<void>;
}

const DEFAULT_CART_CONTEXT: CartContextValue = {
  cart: null,
  totalUnits: 0,
  subtotal: 0,
  loading: false,
  justUpdated: false,
  refreshCart: async () => undefined,
};

const CartContext = createContext<CartContextValue>(DEFAULT_CART_CONTEXT);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);

  const prevUnitsRef = useRef<number>(0);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyCartSnapshot = useCallback((nextCart: CartView | null, animate: boolean) => {
    const nextUnits = nextCart?.totalUnits ?? 0;
    const prevUnits = prevUnitsRef.current;
    prevUnitsRef.current = nextUnits;
    setCart(nextCart);

    if (animate && nextUnits !== prevUnits) {
      setJustUpdated(true);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => setJustUpdated(false), 650);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      applyCartSnapshot(null, false);
      return;
    }
    setLoading(true);
    try {
      const next = await cartApi.get();
      applyCartSnapshot(next, false);
    } catch {
      // Keep previous cart snapshot on transient network hiccups
    } finally {
      setLoading(false);
    }
  }, [user, applyCartSnapshot]);

  useEffect(() => {
    if (!user) {
      applyCartSnapshot(null, false);
      return;
    }
    void refreshCart();
  }, [user, refreshCart, applyCartSnapshot]);

  useEffect(() => {
    const onCartEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<CartUpdatedEventDetail>).detail;
      if (detail?.cart) {
        applyCartSnapshot(detail.cart, true);
      } else if (detail?.refresh) {
        void cartApi
          .get()
          .then((next) => applyCartSnapshot(next, true))
          .catch(() => undefined);
      }
    };

    const onWindowFocus = () => {
      if (user) void refreshCart();
    };

    window.addEventListener(CART_UPDATED_EVENT, onCartEvent);
    window.addEventListener("focus", onWindowFocus);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onCartEvent);
      window.removeEventListener("focus", onWindowFocus);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, [user, refreshCart, applyCartSnapshot]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      totalUnits: cart?.totalUnits ?? 0,
      subtotal: cart?.pricing?.subtotal ?? 0,
      loading,
      justUpdated,
      refreshCart,
    }),
    [cart, loading, justUpdated, refreshCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
