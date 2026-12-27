"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  UtensilsCrossed,
} from "lucide-react";
import { DATASET_CITIES, MCP_TOOL_CATALOG_NAMES } from "@twiggy/contracts";
import {
  AppShell,
  ContextualCravingsBar,
  FutureAiShowcase,
  MotionCard,
  MotionSection,
  TwiggyImage,
} from "../components";
import { useAuth } from "../components/auth/AuthProvider";
import { resolveDishImage, resolveHeroImage, resolveIllustration } from "../design-system";

const HERO_MOSAIC_DISHES = [
  {
    id: "D0694",
    restaurantId: "R028",
    name: "Hyderabadi Chicken Biryani (Combo)",
    subtitle: "Urban Express 28 ? Hyderabad",
    cuisine: "Biryani",
    price: 409,
    rating: "4.9",
    eta: "30 min",
  },
  {
    id: "D2114",
    restaurantId: "R085",
    name: "Mysore Masala Dosa (Regular)",
    subtitle: "Sweet Corner 85 ? Bengaluru",
    cuisine: "South Indian",
    price: 272,
    rating: "4.7",
    eta: "12 min",
  },
  {
    id: "D0210",
    restaurantId: "R009",
    name: "Paneer Butter Masala (Combo)",
    subtitle: "Dragon Express 9 ? Delhi",
    cuisine: "North Indian",
    price: 341,
    rating: "4.7",
    eta: "10 min",
  },
  {
    id: "D0169",
    restaurantId: "R007",
    name: "Gulab Jamun (Regular)",
    subtitle: "Dosa Junction 7 ? Bengaluru",
    cuisine: "Desserts",
    price: 148,
    rating: "4.8",
    eta: "10 min",
  },
] as const;

const FEATURED_GOURMET_DISHES = [
  {
    id: "D2133",
    restaurantId: "R086",
    restaurantName: "Tadka Co 86",
    name: "Quinoa Salad (Large)",
    cuisine: "Healthy",
    city: "Mumbai",
    price: 483,
    rating: "4.7",
    tag: "HIGH PROTEIN",
  },
  {
    id: "D1917",
    restaurantId: "R077",
    restaurantName: "Green Cafe 77",
    name: "Pav Bhaji (Special)",
    cuisine: "Street Food",
    city: "Pune",
    price: 114,
    rating: "4.7",
    tag: "EVENING FAV",
  },
  {
    id: "D1195",
    restaurantId: "R048",
    restaurantName: "Chaat House 48",
    name: "Prawn Curry (Special)",
    cuisine: "Seafood",
    city: "Chennai",
    price: 319,
    rating: "4.8",
    tag: "COASTAL SPECIAL",
  },
  {
    id: "D0053",
    restaurantId: "R003",
    restaurantName: "Royal Point 3",
    name: "Chilli Paneer",
    cuisine: "Chinese",
    city: "Delhi",
    price: 184,
    rating: "4.9",
    tag: "TOP RATED",
  },
] as const;

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Understand & Extract",
    description:
      "Speak naturally in English or Hinglish. Genie extracts budget, ETA, spice, diet, and allergens while merging monotonically with your saved safety profile.",
  },
  {
    step: "02",
    title: "Search & Policy Validate",
    description:
      "Every restaurant and dish across 120 kitchens and 3,000 dishes is validated in backend PolicyEngine code — never trusting raw catalog text.",
  },
  {
    step: "03",
    title: "Preview & Backend Confirm",
    description:
      "Genie presents an itemized 10-point preview with an expiring single-use confirmationId, requiring renewed approval strictly above ₹2,000.",
  },
  {
    step: "04",
    title: "Place & Track Live",
    description:
      "Orders progress deterministically through PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED with live SSE updates.",
  },
] as const;

const PLATFORM_BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Guardrails Enforced in Code",
    body: "Vegetarian, Jain-certified, Eggetarian, and 7 canonical allergens are validated inside @twiggy/policy-engine — never just prompt instructions.",
  },
  {
    icon: Lock,
    title: "Zero-TOCTOU Confirmations",
    body: "Backend confirmation IDs bind authenticated userId, cartVersion, timing-safe SHA-256 cartHash, and a 300-second TTL inside Serializable transactions.",
  },
  {
    icon: Bot,
    title: "Multi-Turn Genie Intelligence",
    body: "Say 'make it two', 'remove the starter', 'replace paneer', or 'something less spicy' — Genie tracks conversation state and asks at most 1 clarifying question.",
  },
  {
    icon: Terminal,
    title: "Remote Streamable HTTP MCP",
    body: "Connect Claude Desktop, Cursor, ChatGPT, Gemini, or MCP Inspector directly to /mcp using isolated HS256 Bearer tokens.",
  },
] as const;

export default function HomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedCity, setSelectedCity] = useState<string>("Bengaluru");
  const [heroQuery, setHeroQuery] = useState<string>("");

  const heroBanner = resolveHeroImage("homepage");
  const safetyIllustration = resolveIllustration("safety-shield");

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCity) params.set("city", selectedCity);
    if (heroQuery.trim()) params.set("query", heroQuery.trim());
    router.push(`/restaurants?${params.toString()}`);
  };

  return (
    <AppShell activePath="/" userName={user?.name ?? null}>
      <div className="space-y-12 pb-8">
        {/* A1: Editorial Split Hero (Aahaaram + Gastronomie + Spicy Vihaar inspiration) */}
        <MotionSection className="relative overflow-hidden rounded-twiggy-xl bg-twiggy-navy text-white shadow-elevated">
          <div className="absolute inset-0 opacity-65">
            <TwiggyImage
              visual={heroBanner}
              fill
              priority
              sizes="100vw"
              className="h-full w-full"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-twiggy-navy/92 via-twiggy-navy/65 to-twiggy-navy/30" />

          <div className="relative grid items-center gap-10 p-7 sm:p-10 lg:grid-cols-12 lg:p-12">
            {/* Left Editorial Headline + Search + Primary CTAs */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-orange-400/35 bg-twiggy-orange/15 px-3.5 py-1 text-xs font-bold tracking-wide text-orange-200">
                <Sparkles className="h-3.5 w-3.5 text-twiggy-orange" aria-hidden="true" />
                AI-NATIVE FOOD COMMERCE · 6 CITIES · REMOTE MCP
              </span>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
                Your food. Your preferences. <span className="text-orange-400">Your AI.</span>
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Order from <strong>120 partner kitchens</strong> and{" "}
                <strong>3,000 curated dishes</strong> across India via natural-language Genie chat
                or any external MCP assistant — backed by strict dietary, allergen, and
                confirmation-ID safety in backend code.
              </p>

              {/* FoodGo / Aahaaram Integrated Location + Search Bar */}
              <form
                onSubmit={handleQuickSearch}
                className="mt-6 flex flex-col gap-2 rounded-twiggy-lg border border-white/15 bg-white p-2 text-twiggy-charcoal shadow-elevated sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2 border-b border-slate-200 px-2.5 py-1.5 sm:border-b-0 sm:border-r">
                  <MapPin className="h-4 w-4 shrink-0 text-twiggy-orange" aria-hidden="true" />
                  <select
                    aria-label="Select delivery city"
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="bg-transparent text-xs font-bold text-twiggy-charcoal focus:outline-none"
                  >
                    {DATASET_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-1 items-center gap-2 px-2.5 py-1">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder="Search biryani, masala dosa, Jain thali, or restaurant..."
                    className="w-full bg-transparent text-xs text-twiggy-charcoal placeholder:text-slate-400 focus:outline-none sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-twiggy-sm bg-twiggy-orange px-5 py-2.5 text-xs font-bold text-white transition hover:bg-twiggy-orange-hover"
                >
                  Find Food
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href="/genie"
                  className="inline-flex items-center gap-2 rounded-twiggy-md bg-twiggy-forest px-5 py-2.5 text-xs font-bold text-white shadow-card transition hover:bg-twiggy-forest-hover sm:text-sm"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  Open Genie AI Workspace
                </Link>
                <Link
                  href="/dishes"
                  className="inline-flex items-center gap-2 rounded-twiggy-md bg-twiggy-orange px-4 py-2.5 text-xs font-bold text-white shadow-card transition hover:bg-twiggy-orange-hover sm:text-sm"
                >
                  <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                  Browse All 3,000 Dishes
                </Link>
                <Link
                  href="/restaurants"
                  className="inline-flex items-center gap-2 rounded-twiggy-md border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 sm:text-sm"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Explore 120 Kitchens
                </Link>
                <Link
                  href="/developer"
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-orange-300 hover:text-orange-200"
                >
                  <Code2 className="h-4 w-4" aria-hidden="true" />
                  MCP Developer Centre
                </Link>
              </div>
            </div>

            {/* Right Floating Culinary Dish Mosaic (Aahaaram Reference) */}
            <div className="grid grid-cols-2 gap-3.5 lg:col-span-5">
              {HERO_MOSAIC_DISHES.map((dish, idx) => {
                const visual = resolveDishImage(dish.name, dish.cuisine);
                return (
                  <Link
                    key={dish.name}
                    href={`/restaurants/${dish.restaurantId}`}
                    className={`group overflow-hidden rounded-card border border-white/15 bg-white/95 p-3 text-twiggy-charcoal shadow-elevated transition hover:-translate-y-1 ${
                      idx % 2 === 1 ? "sm:translate-y-3" : ""
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden rounded-twiggy-sm">
                      <TwiggyImage
                        visual={visual}
                        fill
                        sizes="(max-width: 768px) 45vw, 220px"
                        className="h-full w-full"
                        imageClassName="group-hover:scale-105"
                      />
                      <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-twiggy-charcoal tabular-nums">
                        <Star
                          className="h-2.5 w-2.5 fill-amber-400 text-amber-500"
                          aria-hidden="true"
                        />
                        {dish.rating}
                      </span>
                    </div>
                    <h3 className="mt-2.5 truncate text-xs font-bold text-twiggy-charcoal">
                      {dish.name}
                    </h3>
                    <p className="truncate text-[11px] text-slate-500">{dish.subtitle}</p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-extrabold text-twiggy-orange tabular-nums">
                        ₹{dish.price}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 tabular-nums">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        {dish.eta}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </MotionSection>

        {/* Weather & Time-of-Day Contextual Suggestions Bonus Widget */}
        <FutureAiShowcase city={selectedCity} />

        <ContextualCravingsBar city={selectedCity} />

        {/* Featured Gourmet Dishes Strip (Gastronomie 4-Column Photo Cards) */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-twiggy-orange">
                Curated From 3,000 Verified Dishes
              </p>
              <h2 className="mt-1 text-2xl font-bold text-twiggy-charcoal">
                Featured Gourmet Dishes Across India
              </h2>
            </div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-twiggy-forest hover:underline"
            >
              Browse all cuisines
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED_GOURMET_DISHES.map((item) => {
              const visual = resolveDishImage(item.name, item.cuisine);
              return (
                <MotionCard
                  key={item.name}
                  className="group flex flex-col overflow-hidden rounded-card border border-slate-200 bg-white shadow-card"
                >
                  <div className="relative h-44 w-full overflow-hidden">
                    <TwiggyImage
                      visual={visual}
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      className="h-full w-full"
                      imageClassName="group-hover:scale-105"
                      showRepresentativePill
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-twiggy-navy/85 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-300 backdrop-blur-sm">
                      {item.tag}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-twiggy-fresh">
                          {item.cuisine} · {item.city}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-twiggy-charcoal tabular-nums">
                          <Star
                            className="h-3 w-3 fill-amber-400 text-amber-500"
                            aria-hidden="true"
                          />
                          {item.rating}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-twiggy-charcoal">{item.name}</h3>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-base font-extrabold text-twiggy-charcoal tabular-nums">
                        ₹{item.price}
                      </span>
                      <Link
                        href={`/restaurants/${item.restaurantId}`}
                        className="rounded-twiggy-sm bg-twiggy-orange px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-twiggy-orange-hover"
                      >
                        Order Now
                      </Link>
                    </div>
                  </div>
                </MotionCard>
              );
            })}
          </div>
        </section>

        {/* A2: How Twiggy Works */}
        <section id="how-it-works" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-twiggy-fresh">
                Intelligent Commerce Pipeline
              </p>
              <h2 className="mt-1 text-2xl font-bold text-twiggy-charcoal">
                How Twiggy Genie Works
              </h2>
            </div>
            <p className="max-w-md text-xs text-slate-600">
              One authoritative backend powers both the Genie web workspace and every external MCP
              assistant with deterministic guardrails.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-card border border-slate-200 bg-white p-5 shadow-card"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-twiggy-sm bg-twiggy-orange-surface font-mono text-xs font-bold text-twiggy-orange">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-twiggy-charcoal">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* A3: Features & Benefits */}
        <section
          id="features"
          className="rounded-twiggy-xl border border-slate-200 bg-white p-6 shadow-card sm:p-8"
        >
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="mx-auto max-w-[220px]">
                <TwiggyImage visual={safetyIllustration} className="rounded-twiggy-lg" />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-wider text-twiggy-fresh">
                Engineering-Grade Safety
              </p>
              <h2 className="mt-1 text-2xl font-bold text-twiggy-charcoal">
                Built Like a Real Food Commerce Platform
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Verified across 40 official intents (100% pass, 0 constraint violations) and 15
                adversarial security traps.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
              {PLATFORM_BENEFITS.map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.title}
                    className="rounded-card border border-slate-200/80 bg-twiggy-cream/65 p-4"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-twiggy-sm bg-twiggy-mint text-twiggy-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-twiggy-charcoal">{b.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{b.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* A4: Restaurant Discovery Introduction (6 Cities) */}
        <section id="discovery" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-twiggy-orange">
                Real Verified Dataset
              </p>
              <h2 className="mt-1 text-2xl font-bold text-twiggy-charcoal">
                Explore Partner Kitchens Across 6 Indian Cities
              </h2>
            </div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1.5 rounded-twiggy-sm border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-twiggy-charcoal transition hover:border-twiggy-orange"
            >
              <UtensilsCrossed className="h-3.5 w-3.5 text-twiggy-orange" aria-hidden="true" />
              Open Full Discovery
            </Link>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {DATASET_CITIES.map((city, idx) => {
              const cityDishes = [
                { dish: "Idli Sambar", cuisine: "South Indian" },
                { dish: "Veg Dum Biryani", cuisine: "Biryani" },
                { dish: "Pav Bhaji", cuisine: "Street Food" },
                { dish: "Butter Chicken", cuisine: "North Indian" },
                { dish: "Veg Hakka Noodles", cuisine: "Chinese" },
                { dish: "Fish Fry", cuisine: "Seafood" },
              ];
              const pick = cityDishes[idx % cityDishes.length]!;
              const cuisine = pick.cuisine;
              const visual = resolveDishImage(pick.dish, pick.cuisine);
              return (
                <Link
                  key={city}
                  href={`/restaurants?city=${encodeURIComponent(city)}`}
                  className="group flex items-center gap-4 overflow-hidden rounded-card border border-slate-200 bg-white p-3.5 shadow-surface transition hover:border-twiggy-orange/50 hover:shadow-card"
                >
                  <TwiggyImage
                    visual={visual}
                    fill
                    sizes="96px"
                    className="h-20 w-24 shrink-0 rounded-twiggy-sm"
                    imageClassName="group-hover:scale-105"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-twiggy-charcoal group-hover:text-twiggy-orange">
                      {city}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      20 curated kitchens · Haversine ETA
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-twiggy-forest">
                      Explore {cuisine} & more →
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* A5: Developer / Remote MCP Introduction */}
        <section
          id="mcp"
          className="rounded-twiggy-xl border border-slate-800 bg-twiggy-navy p-6 text-white shadow-elevated sm:p-8"
        >
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                STREAMABLE HTTP MCP · /mcp
              </span>
              <h2 className="mt-3 text-2xl font-bold text-white">
                Order From Claude, Cursor, ChatGPT or Gemini
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                Twiggy exposes all 8 core commerce tools over official Streamable HTTP MCP with
                strict HS256 Bearer JWT authentication and identical backend PolicyEngine checks.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/developer"
                  className="inline-flex items-center gap-2 rounded-twiggy-md bg-twiggy-orange px-4 py-2.5 text-xs font-bold text-white transition hover:bg-twiggy-orange-hover"
                >
                  Open MCP Developer Centre
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/evaluation"
                  className="inline-flex items-center gap-2 rounded-twiggy-md border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  55 / 55 Evaluation Dashboard
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:col-span-6">
              {MCP_TOOL_CATALOG_NAMES.map((tool, i) => (
                <div
                  key={tool}
                  className="rounded-twiggy-sm border border-white/10 bg-white/5 px-3.5 py-2.5 font-mono text-xs text-slate-200"
                >
                  <span className="mr-2 text-orange-400">0{i + 1}</span>
                  {tool}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
