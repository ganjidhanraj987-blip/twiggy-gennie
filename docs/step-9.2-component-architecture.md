# Twiggy Genie — Phase 09 · Step 9.2: Reusable Component Architecture

## Overview

Delivers Twiggy Genie's complete reusable React component library inside `apps/web/src/components/`, organized into all **9 mandatory roadmap component groups** (`29` canonical named components + barrel exports + `registry.ts` + interactive `/components` showcase), eliminating duplicated per-page UI ahead of the 30-screen page inventory (`Step 9.3`).

## All 9 Component Groups (29 Canonical Components)

| Group          | Directory                | Canonical Components                                                                                     | Key Capabilities                                                                                              |
| :------------- | :----------------------- | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Layout**     | `components/layout/`     | `AppShell`, `Sidebar`, `Header`, `Footer`                                                                | Sticky consumer header, collapsible sidebar, mobile drawer integration, safety pill                           |
| **Navigation** | `components/navigation/` | `Breadcrumb`, `Tabs`, `MobileNav`                                                                        | `aria-current="page"`, keyboard `role="tablist"`, Escape-dismissible mobile drawer                            |
| **Forms**      | `components/forms/`      | `Input`, `Select`, `Checkbox`, `Radio` (+ `RadioGroup`)                                                  | Validation alerts (`role="alert"`), Forest focus rings, accessible `useId()` wiring                           |
| **Feedback**   | `components/feedback/`   | `Toast` (+ `ToastViewport`), `Alert`, `Modal`, `Tooltip`                                                 | Accessible `role="dialog"` / `role="tooltip"` / `role="status"`, Escape close                                 |
| **Food**       | `components/food/`       | `RestaurantCard`, `DishCard`, `FoodBadge`                                                                | Cuisine hero frames, Haversine ETA, grounded veg/Jain/spice/allergen notices (never fabricates allergen-free) |
| **AI**         | `components/ai/`         | `ChatMessage`, `ChatInput`, `ToolTrace` (+ 7 Phase 08 AI widgets)                                        | Streaming message bubbles, quick-prompt composer & collapsible tool-call trace accordion                      |
| **Commerce**   | `components/commerce/`   | `CartItem`, `PriceSummary`, `CheckoutPreview` (+ `LiveCartPanel`)                                        | Server-calculated subtotal/delivery/GST totals & confirmation-gated checkout                                  |
| **Orders**     | `components/orders/`     | `OrderTimeline`, `OrderStatus` (+ `OrderStatusBadge`, `OrderHistoryList`, `OrderLifecycleSimulatorCard`) | Deterministic 5-stage progress bar, ETA & cancellation window feedback                                        |
| **Data**       | `components/data/`       | `Table`, `Pagination`, `EmptyState`                                                                      | Typed generic `Table<T>` with tabular numerals, accessible pagination & zero-result guidance                  |

## Component Architecture Map

![Step 9.2 Component Architecture](assets/step_9_2_component_architecture.png)
