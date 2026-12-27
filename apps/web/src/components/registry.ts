/**
 * Phase 09 · Step 9.2 — Authoritative Reusable Component Architecture Registry.
 * Catalogs all 9 mandatory roadmap component groups & 29 canonical reusable components
 * (plus domain safety & developer centre components) so pages compose instead of duplicating UI.
 */

export interface ComponentGroupSpec {
  id: string;
  group: string;
  directory: string;
  components: readonly string[];
  purpose: string;
}

export const TWIGGY_COMPONENT_GROUPS: readonly ComponentGroupSpec[] = [
  {
    id: "layout",
    group: "Layout",
    directory: "apps/web/src/components/layout",
    components: ["AppShell", "Sidebar", "Header", "Footer"],
    purpose: "Unified consumer & AI workspace application chrome with responsive mobile drawers",
  },
  {
    id: "navigation",
    group: "Navigation",
    directory: "apps/web/src/components/navigation",
    components: ["Breadcrumb", "Tabs", "MobileNav"],
    purpose: "Accessible hierarchical orientation, tab switching, and slide-over mobile navigation",
  },
  {
    id: "forms",
    group: "Forms",
    directory: "apps/web/src/components/forms",
    components: ["Input", "Select", "Checkbox", "Radio"],
    purpose:
      "Validation-aware accessible form primitives with Forest focus rings and ARIA descriptions",
  },
  {
    id: "feedback",
    group: "Feedback",
    directory: "apps/web/src/components/feedback",
    components: ["Toast", "Alert", "Modal", "Tooltip"],
    purpose: "Status notifications, policy alerts, accessible dialogs, and hover/focus tooltips",
  },
  {
    id: "food",
    group: "Food",
    directory: "apps/web/src/components/food",
    components: ["RestaurantCard", "DishCard", "FoodBadge"],
    purpose: "Dataset-grounded consumer restaurant & dish cards with honest allergen notices & ETA",
  },
  {
    id: "ai",
    group: "AI",
    directory: "apps/web/src/components/ai",
    components: ["ChatMessage", "ChatInput", "ToolTrace"],
    purpose: "Conversational Genie bubbles, multi-line composer & live collapsible MCP tool traces",
  },
  {
    id: "commerce",
    group: "Commerce",
    directory: "apps/web/src/components/commerce",
    components: ["CartItem", "PriceSummary", "CheckoutPreview"],
    purpose: "Server-verified cart lines, transparent INR pricing breakdown & confirmation preview",
  },
  {
    id: "orders",
    group: "Orders",
    directory: "apps/web/src/components/orders",
    components: ["OrderTimeline", "OrderStatus"],
    purpose:
      "Deterministic 5-stage order progress timeline, status badge & cancellation eligibility",
  },
  {
    id: "data",
    group: "Data",
    directory: "apps/web/src/components/data",
    components: ["Table", "Pagination", "EmptyState"],
    purpose: "Structured tabular data views, accessible page controls & zero-result guidance",
  },
] as const;

export const TOTAL_CANONICAL_COMPONENTS = TWIGGY_COMPONENT_GROUPS.reduce(
  (sum, g) => sum + g.components.length,
  0,
);
