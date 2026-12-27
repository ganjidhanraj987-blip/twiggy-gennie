# Twiggy Genie — Phase 10 · Step 10.1: Live Order Tracking (SSE)

## Overview

Implements real-time Server-Sent Events (SSE) order lifecycle streaming backed by a strictly user-scoped event bus (`packages/commerce/src/liveOrderEventBus.ts`), pushing deterministic order transitions (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` / `CANCELLED`) simultaneously into all **four required surfaces**:

1. **Active Order Page (`/orders/[id]`):** Connects to `GET /api/orders/:id/stream`, shows a live SSE indicator pill, updates `OrderStatus`, `OrderTimeline`, and `OrderLifecycleSimulatorCard` instantly, displays stage transition toasts, and closes cleanly on terminal status.
2. **Genie Chat Workspace (`/genie`):** Subscribes to `useLiveOrderTracking().subscribeToUpdates()`, injects formatted live order update messages + `OrderStatus` cards directly into the chat thread, refreshes Left Panel Saved Orders live, and fires toast notifications.
3. **Order History (`/orders`):** Subscribes to user-wide SSE updates via `mergeLiveOrderUpdateIntoList()`, updating active status badges in real time and automatically moving orders from **Active Orders** to **Order History** upon delivery or cancellation.
4. **Notification Interface (`Header` → `NotificationBell.tsx`):** Global header bell with live green SSE dot, unread counter badge, accessible popover feed, mark-all-read, clear, and 1-click navigation straight to `/orders/[id]`.

## Real-Time SSE Fan-Out Architecture

![Step 10.1 Live Order Tracking](assets/step_10_1_live_order_tracking.png)
