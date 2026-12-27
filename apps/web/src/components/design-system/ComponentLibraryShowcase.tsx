"use client";

import React, { useState } from "react";
import { Layers, Sparkles } from "lucide-react";
import {
  Alert,
  AppShell,
  Breadcrumb,
  ChatInput,
  ChatMessage,
  Checkbox,
  DishCard,
  EmptyState,
  FoodBadge,
  Input,
  Modal,
  OrderStatus,
  Pagination,
  RadioGroup,
  RestaurantCard,
  Select,
  Table,
  Tabs,
  Toast,
  Tooltip,
  TOTAL_CANONICAL_COMPONENTS,
  TWIGGY_COMPONENT_GROUPS,
} from "../index";

export function ComponentLibraryShowcase() {
  const [activeGroup, setActiveGroup] = useState("all");
  const [dietRadio, setDietRadio] = useState("veg");
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(1);

  return (
    <AppShell activePath="/components" cartItemCount={2} userName="Demo User">
      <div className="space-y-8">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Design System", href: "/design-system" },
            { label: "Component Library" },
          ]}
        />

        <header className="rounded-twiggy-xl border border-emerald-200 bg-white p-7 shadow-card">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
            <Layers className="h-3.5 w-3.5 text-twiggy-fresh" />
            PHASE 09 · STEP 9.2 · REUSABLE COMPONENT ARCHITECTURE
          </span>
          <h1 className="mt-3 text-2xl font-bold text-twiggy-charcoal">
            Twiggy Genie Component Library ({TWIGGY_COMPONENT_GROUPS.length} Groups ·{" "}
            {TOTAL_CANONICAL_COMPONENTS} Canonical Components)
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Every screen composes from one shared library across Layout, Navigation, Forms,
            Feedback, Food, AI, Commerce, Orders, and Data — grounded strictly in backend contracts
            and design-system tokens.
          </p>

          <div className="mt-4">
            <Tabs
              activeId={activeGroup}
              onChange={setActiveGroup}
              tabs={[
                { id: "all", label: "All Groups", badge: TWIGGY_COMPONENT_GROUPS.length },
                ...TWIGGY_COMPONENT_GROUPS.map((g) => ({
                  id: g.id,
                  label: g.group,
                  badge: g.components.length,
                })),
              ]}
            />
          </div>
        </header>

        {/* Forms & Feedback Preview */}
        {(activeGroup === "all" || activeGroup === "forms" || activeGroup === "feedback") && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <h2 className="text-sm font-bold text-twiggy-charcoal">Forms Group</h2>
              <Input
                label="Search dishes or restaurants"
                placeholder="e.g. spicy paneer under ₹300"
              />
              <Select
                label="Delivery City"
                defaultValue="Hyderabad"
                options={[
                  { value: "Hyderabad", label: "Hyderabad" },
                  { value: "Bengaluru", label: "Bengaluru" },
                  { value: "Mumbai", label: "Mumbai" },
                ]}
              />
              <Checkbox
                label="Open restaurants only"
                description="Hide kitchens outside operating hours"
                defaultChecked
              />
              <RadioGroup
                name="demo-diet"
                legend="Dietary Mode"
                value={dietRadio}
                onChange={setDietRadio}
                options={[
                  { value: "veg", label: "Vegetarian", description: "Strict veg dishes only" },
                  {
                    value: "jain",
                    label: "Jain",
                    description: "Requires certified jainFriendly=true",
                  },
                ]}
              />
            </div>

            <div className="space-y-4 rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <h2 className="text-sm font-bold text-twiggy-charcoal">Feedback Group</h2>
              <Alert variant="success" title="PolicyEngine Active">
                Vegetarian & peanut-avoidance guardrails are enforced on every cart mutation.
              </Alert>
              <Toast
                toast={{
                  id: "demo-toast",
                  variant: "info",
                  title: "Cart updated",
                  description: "Added 1× Mysore Masala Dosa from Spice House.",
                }}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Tooltip content="Opens accessible dialog with Escape-key support">
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="rounded-twiggy-sm bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white hover:bg-twiggy-forest-hover"
                  >
                    Open Modal Preview
                  </button>
                </Tooltip>
                <FoodBadge kind="jain" />
                <FoodBadge kind="spice" spiceLevel={4} />
                <FoodBadge kind="open" />
              </div>
            </div>
          </section>
        )}

        {/* Food & AI Preview */}
        {(activeGroup === "all" || activeGroup === "food" || activeGroup === "ai") && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <RestaurantCard
                restaurant={{
                  id: "R001",
                  name: "Chaat Hub 1",
                  city: "Bengaluru",
                  cuisine: "South Indian",
                  rating: 4.7,
                  priceBand: 2,
                  lat: 13.04221,
                  lng: 77.61355,
                  isOpen: true,
                  openHours: "10:00-23:00",
                  description: "South Indian favourites in Bengaluru, cooked fresh.",
                  hasUntrustedInjectionFlag: false,
                  distanceKm: 2.8,
                  travelMinutes: 7,
                  minPrepMinutes: 17,
                  etaMinutes: 24,
                  startingPrice: 228,
                  matchingDishCount: 25,
                  hasVegOptions: true,
                  hasJainOptions: true,
                  topMatchingDishes: [],
                }}
              />
              <DishCard
                dish={{
                  id: "D0001",
                  name: "Mysore Masala Dosa",
                  price: 343,
                  vegType: "veg",
                  jainFriendly: false,
                  spiceLevel: 4,
                  allergens: [],
                  allergenNotice: "No listed allergens in dataset",
                  prepMinutes: 10,
                  available: true,
                  isEligibleForUser: true,
                }}
                onAdd={() => undefined}
              />
            </div>

            <div className="space-y-4 rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-twiggy-charcoal">
                <Sparkles className="h-4 w-4 text-twiggy-fresh" />
                AI Chat & Tool Trace Group
              </h2>
              <ChatMessage
                role="user"
                content="Order something spicy under ₹300 in 30 mins, no peanuts, veg."
                timestamp="07:55"
              />
              <ChatMessage
                role="assistant"
                content="I found 3 spicy vegetarian, peanut-free options arriving within 30 minutes under ₹300."
                timestamp="07:55"
                traces={[
                  {
                    stepIndex: 0,
                    toolCallId: "tc_demo_1",
                    toolName: "search_restaurants",
                    args: { city: "Hyderabad", diet: "veg", maxBudget: 257, maxEtaMinutes: 30 },
                    ok: true,
                    errorCode: null,
                    durationMs: 18,
                    timestamp: "2026-12-24T07:55:00.000Z",
                  },
                ]}
              />
              <ChatInput onSend={() => undefined} quickPrompts={["Make it two", "Preview order"]} />
            </div>
          </section>
        )}

        {/* Orders & Data Preview */}
        {(activeGroup === "all" || activeGroup === "orders" || activeGroup === "data") && (
          <section className="space-y-4">
            <OrderStatus status="PREPARING" etaMinutes={18} isCancellable={false} />
            <Table
              caption="Component architecture groups"
              rows={TWIGGY_COMPONENT_GROUPS}
              rowKey={(g) => g.id}
              columns={[
                {
                  key: "group",
                  header: "Group",
                  render: (g) => <span className="font-bold">{g.group}</span>,
                },
                {
                  key: "components",
                  header: "Canonical Components",
                  render: (g) => (
                    <span className="font-mono text-[11px]">{g.components.join(", ")}</span>
                  ),
                },
                {
                  key: "count",
                  header: "Count",
                  align: "right",
                  tabular: true,
                  render: (g) => g.components.length,
                },
              ]}
            />
            <Pagination
              page={page}
              totalPages={5}
              totalItems={50}
              pageSize={10}
              onPageChange={setPage}
            />
            <EmptyState
              title="No matching dishes under ₹100"
              description="Try increasing your budget or relaxing the spice filter while keeping safety guardrails active."
            />
          </section>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reusable Accessible Modal"
        description="Supports Escape dismissal, backdrop click, and Forest focus ring."
        footer={
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="rounded-twiggy-sm bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white"
          >
            Got it
          </button>
        }
      >
        <p className="text-xs leading-relaxed text-slate-600">
          Shared modal primitive used across cart confirmation, restaurant switch dialogs, and tool
          inspection.
        </p>
      </Modal>
    </AppShell>
  );
}
