/**
 * Phase 09 · Step 9.3 — Complete Page Inventory Registry.
 * Maps all 8 navigation areas (A–H) and all 41 screen targets across dedicated Next.js
 * App Router routes and tabbed/sectioned area shells.
 */

export interface ScreenTargetSpec {
  id: string;
  name: string;
  route: string;
  mode: "route" | "section" | "tab" | "modal";
  authRequired: boolean;
}

export interface NavigationAreaSpec {
  code: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
  name: string;
  primaryRoute: string;
  routeFiles: readonly string[];
  screens: readonly ScreenTargetSpec[];
}

export const TWIGGY_PAGE_INVENTORY: readonly NavigationAreaSpec[] = [
  {
    code: "A",
    name: "Public Website",
    primaryRoute: "/",
    routeFiles: [
      "apps/web/src/app/page.tsx",
      "apps/web/src/app/login/page.tsx",
      "apps/web/src/app/register/page.tsx",
      "apps/web/src/app/signup/page.tsx",
    ],
    screens: [
      { id: "A1", name: "Landing page", route: "/", mode: "route", authRequired: false },
      {
        id: "A2",
        name: "How Twiggy works",
        route: "/#how-it-works",
        mode: "section",
        authRequired: false,
      },
      {
        id: "A3",
        name: "Features and benefits",
        route: "/#features",
        mode: "section",
        authRequired: false,
      },
      {
        id: "A4",
        name: "Restaurant discovery introduction",
        route: "/#discovery",
        mode: "section",
        authRequired: false,
      },
      {
        id: "A5",
        name: "Developer/MCP introduction",
        route: "/#mcp",
        mode: "section",
        authRequired: false,
      },
      { id: "A6", name: "Login", route: "/login", mode: "route", authRequired: false },
      { id: "A7", name: "Signup", route: "/signup", mode: "route", authRequired: false },
    ],
  },
  {
    code: "B",
    name: "Onboarding and Account",
    primaryRoute: "/profile",
    routeFiles: ["apps/web/src/app/onboarding/page.tsx", "apps/web/src/app/profile/page.tsx"],
    screens: [
      {
        id: "B1",
        name: "Profile onboarding",
        route: "/onboarding",
        mode: "route",
        authRequired: true,
      },
      {
        id: "B2",
        name: "Address management",
        route: "/profile?tab=addresses",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "B3",
        name: "Dietary preferences",
        route: "/profile?tab=dietary",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "B4",
        name: "Allergen settings",
        route: "/profile?tab=allergens",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "B5",
        name: "Budget settings",
        route: "/profile?tab=budget",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "B6",
        name: "Account settings",
        route: "/profile?tab=security",
        mode: "tab",
        authRequired: true,
      },
    ],
  },
  {
    code: "C",
    name: "Genie AI Workspace",
    primaryRoute: "/genie",
    routeFiles: ["apps/web/src/app/genie/page.tsx"],
    screens: [
      { id: "C1", name: "Genie home", route: "/genie", mode: "route", authRequired: true },
      {
        id: "C2",
        name: "New conversation",
        route: "/genie?new=1",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "C3",
        name: "Conversation history",
        route: "/genie?panel=history",
        mode: "tab",
        authRequired: true,
      },
      { id: "C4", name: "Chat workspace", route: "/genie", mode: "route", authRequired: true },
      {
        id: "C5",
        name: "Tool execution detail",
        route: "/genie?panel=traces",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "C6",
        name: "Recommendation results",
        route: "/genie?panel=recommendations",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "C7",
        name: "Cart preview",
        route: "/genie?panel=cart",
        mode: "tab",
        authRequired: true,
      },
    ],
  },
  {
    code: "D",
    name: "Restaurant and Food Discovery",
    primaryRoute: "/restaurants",
    routeFiles: [
      "apps/web/src/app/restaurants/page.tsx",
      "apps/web/src/app/restaurants/[id]/page.tsx",
      "apps/web/src/app/search/page.tsx",
    ],
    screens: [
      {
        id: "D1",
        name: "Restaurant listing",
        route: "/restaurants",
        mode: "route",
        authRequired: false,
      },
      {
        id: "D2",
        name: "Restaurant details",
        route: "/restaurants/[id]",
        mode: "route",
        authRequired: false,
      },
      {
        id: "D3",
        name: "Menu explorer",
        route: "/restaurants/[id]#menu",
        mode: "section",
        authRequired: false,
      },
      {
        id: "D4",
        name: "Dish details",
        route: "/restaurants/[id]?dish=",
        mode: "modal",
        authRequired: false,
      },
      { id: "D5", name: "Search results", route: "/search", mode: "route", authRequired: false },
    ],
  },
  {
    code: "E",
    name: "Shopping and Checkout",
    primaryRoute: "/cart",
    routeFiles: ["apps/web/src/app/cart/page.tsx", "apps/web/src/app/checkout/page.tsx"],
    screens: [
      { id: "E1", name: "Cart", route: "/cart", mode: "route", authRequired: true },
      { id: "E2", name: "Order preview", route: "/checkout", mode: "route", authRequired: true },
      {
        id: "E3",
        name: "Confirmation",
        route: "/checkout?step=confirm",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "E4",
        name: "Order placed",
        route: "/checkout?step=placed",
        mode: "tab",
        authRequired: true,
      },
    ],
  },
  {
    code: "F",
    name: "Orders",
    primaryRoute: "/orders",
    routeFiles: ["apps/web/src/app/orders/page.tsx", "apps/web/src/app/orders/[id]/page.tsx"],
    screens: [
      {
        id: "F1",
        name: "Active orders",
        route: "/orders?tab=active",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "F2",
        name: "Order tracking",
        route: "/orders/[id]",
        mode: "route",
        authRequired: true,
      },
      {
        id: "F3",
        name: "Order history",
        route: "/orders?tab=history",
        mode: "tab",
        authRequired: true,
      },
      {
        id: "F4",
        name: "Order details",
        route: "/orders/[id]#details",
        mode: "section",
        authRequired: true,
      },
    ],
  },
  {
    code: "G",
    name: "Developer Centre",
    primaryRoute: "/developer",
    routeFiles: ["apps/web/src/app/developer/page.tsx"],
    screens: [
      {
        id: "G1",
        name: "MCP overview",
        route: "/developer?tab=overview",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "G2",
        name: "Authentication guide",
        route: "/developer?tab=auth",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "G3",
        name: "Tool documentation",
        route: "/developer?tab=tools",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "G4",
        name: "Integration examples",
        route: "/developer?tab=integrations",
        mode: "tab",
        authRequired: false,
      },
    ],
  },
  {
    code: "H",
    name: "Internal Evaluation Dashboard",
    primaryRoute: "/evaluation",
    routeFiles: ["apps/web/src/app/evaluation/page.tsx"],
    screens: [
      {
        id: "H1",
        name: "Evaluation overview",
        route: "/evaluation?tab=overview",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "H2",
        name: "Evaluation runs",
        route: "/evaluation?tab=runs",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "H3",
        name: "Individual intent results",
        route: "/evaluation?tab=intents",
        mode: "tab",
        authRequired: false,
      },
      {
        id: "H4",
        name: "Tool execution logs",
        route: "/evaluation?tab=logs",
        mode: "tab",
        authRequired: false,
      },
    ],
  },
] as const;

export const TOTAL_INVENTORY_SCREENS = TWIGGY_PAGE_INVENTORY.reduce(
  (sum, area) => sum + area.screens.length,
  0,
);
