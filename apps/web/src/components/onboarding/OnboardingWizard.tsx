"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  IndianRupee,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  Utensils,
} from "lucide-react";
import {
  ALLERGEN_LABELS,
  BUDGET_PRESETS_INR,
  CANONICAL_ALLERGENS,
  CITY_CENTROIDS,
  DATASET_CITIES,
  DIET_DESCRIPTIONS,
  DIET_TYPES,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  OnboardingPayloadSchema,
  type CanonicalAllergen,
  type DatasetCity,
  type DietType,
} from "@twiggy/contracts";
import { ApiClientError, profileApi } from "../../lib/api";
import { useAuth } from "../auth/AuthProvider";
import { OnboardingStepper } from "./OnboardingStepper";

const ADDRESS_LABELS = ["Home", "Work", "Hostel", "Other"] as const;

export function OnboardingWizard() {
  const router = useRouter();
  const { user, setAuthenticatedSession } = useAuth();

  const [step, setStep] = useState(1);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form state across steps 1..5
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState<DatasetCity>("Bengaluru");
  const [address, setAddress] = useState("");
  const [addressLabel, setAddressLabel] = useState<string>("Home");
  const [postalCode, setPostalCode] = useState("");
  const [diet, setDiet] = useState<DietType>("veg");
  const [allergens, setAllergens] = useState<CanonicalAllergen[]>([]);
  const [defaultBudget, setDefaultBudget] = useState<number>(500);

  useEffect(() => {
    let active = true;
    profileApi
      .get()
      .then((prof) => {
        if (!active) return;
        setName(prof.name);
        setPhone(prof.phone ?? "");
        setCity(prof.city);
        setAddress(prof.address === "City Centre" ? "" : prof.address);
        setAddressLabel(prof.addressLabel ?? "Home");
        setPostalCode(prof.postalCode ?? "");
        setDiet(prof.diet);
        setAllergens(
          prof.allergens.filter((a): a is CanonicalAllergen =>
            (CANONICAL_ALLERGENS as readonly string[]).includes(a),
          ),
        );
        setDefaultBudget(prof.defaultBudget);
      })
      .catch(() => {
        if (!active) return;
        if (user?.name) setName(user.name);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [user?.name]);

  function toggleAllergen(item: CanonicalAllergen) {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item].sort(),
    );
  }

  function validateCurrentStep(): boolean {
    setErrorMsg(null);
    if (step === 1) {
      if (name.trim().length < 2) {
        setErrorMsg("Please enter your full name (at least 2 characters).");
        return false;
      }
      if (phone.trim().length > 0 && !/^[+\d][\d\s-]{7,18}$/.test(phone.trim())) {
        setErrorMsg("Please enter a valid phone number or leave it blank.");
        return false;
      }
    }
    if (step === 2) {
      if (address.trim().length < 5) {
        setErrorMsg("Please enter a delivery address (street, area, or landmark — min 5 chars).");
        return false;
      }
    }
    if (step === 5) {
      if (!Number.isInteger(defaultBudget) || defaultBudget < 100 || defaultBudget > 50000) {
        setErrorMsg("Default budget must be a whole number between ₹100 and ₹50,000.");
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (!validateCurrentStep()) return;
    setStep((prev) => Math.min(6, prev + 1));
  }

  function handleBack() {
    setErrorMsg(null);
    setStep((prev) => Math.max(1, prev - 1));
  }

  async function handleComplete() {
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = OnboardingPayloadSchema.safeParse({
      name: name.trim(),
      phone: phone.trim() || undefined,
      city,
      address: address.trim(),
      addressLabel,
      postalCode: postalCode.trim() || undefined,
      diet,
      allergens,
      defaultBudget,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Please review your onboarding details.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await profileApi.completeOnboarding(parsed.data);
      if (user) {
        setAuthenticatedSession(
          {
            ...user,
            name: res.profile.name,
            phone: res.profile.phone,
          },
          true,
        );
      }
      setSuccessMsg("Dining profile saved! Launching your personalized Genie workspace...");
      router.push("/genie");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to save your profile right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const centroid = CITY_CENTROIDS[city];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="rounded-card border border-slate-200/80 bg-white p-6 shadow-sm sm:p-10">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
              <Sparkles className="h-3.5 w-3.5" />
              PROFILE ONBOARDING WIZARD
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-twiggy-charcoal sm:text-3xl">
              Personalize your Twiggy Genie guardrails
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Every preference you set here is enforced in backend code across Genie Web and
              external MCP assistants.
            </p>
          </div>
        </div>

        {/* 6-step progress tracker */}
        <div className="mt-6">
          <OnboardingStepper currentStep={step} onSelectStep={(target) => setStep(target)} />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-coral" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-fresh" />
            <span>{successMsg}</span>
          </div>
        )}

        {loadingProfile ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-twiggy-forest" />
            Loading your account details...
          </div>
        ) : (
          <div className="mt-8">
            {/* Step 1: Personal Information */}
            {step === 1 && (
              <section className="space-y-5" aria-label="Step 1 Personal Information">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-mint text-twiggy-forest">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">Personal information</h2>
                    <p className="text-sm text-slate-500">
                      Confirm how Genie and delivery partners should address you.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="onb-name" className="block text-sm font-medium text-slate-700">
                      Full name
                    </label>
                    <input
                      id="onb-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-twiggy-charcoal outline-none focus:border-twiggy-forest focus:ring-2 focus:ring-twiggy-forest/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="onb-phone" className="block text-sm font-medium text-slate-700">
                      Phone number{" "}
                      <span className="text-xs font-normal text-slate-400">
                        (for delivery updates)
                      </span>
                    </label>
                    <input
                      id="onb-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-twiggy-charcoal outline-none focus:border-twiggy-forest focus:ring-2 focus:ring-twiggy-forest/15"
                    />
                  </div>
                </div>

                {user?.email && (
                  <div className="rounded-xl bg-twiggy-cream px-4 py-3 text-xs text-slate-600">
                    Signed in as{" "}
                    <span className="font-semibold text-twiggy-charcoal">{user.email}</span>
                  </div>
                )}
              </section>
            )}

            {/* Step 2: Location */}
            {step === 2 && (
              <section className="space-y-5" aria-label="Step 2 Delivery Location">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-mint text-twiggy-forest">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">
                      City & delivery location
                    </h2>
                    <p className="text-sm text-slate-500">
                      Powers restaurant discovery and deterministic Haversine delivery ETA
                      calculations.
                    </p>
                  </div>
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-700">Select your city</span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {DATASET_CITIES.map((c) => {
                      const selected = city === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCity(c)}
                          className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                            selected
                              ? "border-twiggy-forest bg-twiggy-mint/50 text-twiggy-forest shadow-sm"
                              : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="onb-address"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Delivery street address
                    </label>
                    <input
                      id="onb-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat 402, Green Park Residency, Indiranagar"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-twiggy-charcoal outline-none focus:border-twiggy-forest focus:ring-2 focus:ring-twiggy-forest/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onb-postal"
                      className="block text-sm font-medium text-slate-700"
                    >
                      PIN code{" "}
                      <span className="text-xs font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="onb-postal"
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="560038"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tabular-nums text-twiggy-charcoal outline-none focus:border-twiggy-forest focus:ring-2 focus:ring-twiggy-forest/15"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Address label:</span>
                    {ADDRESS_LABELS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddressLabel(lbl)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          addressLabel === lbl
                            ? "bg-twiggy-forest text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <span className="tabular-nums text-xs text-slate-500">
                    City geo anchor: {centroid.lat.toFixed(4)}, {centroid.lng.toFixed(4)}
                  </span>
                </div>
              </section>
            )}

            {/* Step 3: Dietary Preference */}
            {step === 3 && (
              <section className="space-y-5" aria-label="Step 3 Dietary Preference">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-mint text-twiggy-forest">
                    <Utensils className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">Dietary preference</h2>
                    <p className="text-sm text-slate-500">
                      Enforced strictly in the PolicyEngine before any dish is added to your cart.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {DIET_TYPES.map((d) => {
                    const info = DIET_DESCRIPTIONS[d];
                    const selected = diet === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDiet(d)}
                        className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-twiggy-forest bg-twiggy-mint/40 ring-2 ring-twiggy-forest/15"
                            : "border-slate-200 bg-white hover:border-emerald-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-base font-bold text-twiggy-charcoal">
                            {info.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                              selected
                                ? "bg-twiggy-forest text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {d}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-600">{info.summary}</p>
                        <p className="mt-2.5 text-xs font-medium text-twiggy-forest">
                          {info.guardrail}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-citrus" />
                  <span>
                    <strong>Vegetarian vs. Jain:</strong> Twiggy never assumes a vegetarian dish is
                    Jain-friendly. Selecting <strong>Jain</strong> permits only dishes explicitly
                    certified as Jain-friendly in the restaurant catalogue.
                  </span>
                </div>
              </section>
            )}

            {/* Step 4: Allergen Selection */}
            {step === 4 && (
              <section className="space-y-5" aria-label="Step 4 Allergen Selection">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-twiggy-coral">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">
                      Allergens to strictly avoid
                    </h2>
                    <p className="text-sm text-slate-500">
                      Select any allergens you cannot consume. Leave unselected if you have no
                      listed food allergies.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {CANONICAL_ALLERGENS.map((alg) => {
                    const meta = ALLERGEN_LABELS[alg];
                    const selected = allergens.includes(alg);
                    return (
                      <button
                        key={alg}
                        type="button"
                        onClick={() => toggleAllergen(alg)}
                        aria-pressed={selected}
                        className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-twiggy-coral bg-red-50/70 ring-2 ring-red-200"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-twiggy-charcoal">{meta.label}</p>
                          <p className="mt-1 text-xs text-slate-500">{meta.examples}</p>
                        </div>
                        <span
                          className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            selected ? "bg-twiggy-coral text-white" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {selected ? "Avoid" : "Allow"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-twiggy-cream px-4 py-3 text-xs text-slate-600">
                  <strong>Transparency guarantee:</strong> Dishes with no listed allergens in the
                  dataset are labeled <em>&ldquo;No listed allergens in dataset&rdquo;</em> rather
                  than claiming verified allergen-free kitchen preparation.
                </div>
              </section>
            )}

            {/* Step 5: Default Budget */}
            {step === 5 && (
              <section className="space-y-5" aria-label="Step 5 Default Spending Budget">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-mint text-twiggy-forest">
                    <IndianRupee className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">
                      Default per-order budget
                    </h2>
                    <p className="text-sm text-slate-500">
                      Genie uses this as your baseline spending limit unless you specify a different
                      cap in chat.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-twiggy-cream/60 p-6">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-slate-600">
                      Selected default limit
                    </span>
                    <span className="tabular-nums text-3xl font-bold text-twiggy-forest">
                      ₹{defaultBudget.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <input
                    id="onb-budget-slider"
                    type="range"
                    min={150}
                    max={2500}
                    step={50}
                    value={Math.min(2500, Math.max(150, defaultBudget))}
                    onChange={(e) => setDefaultBudget(Number(e.target.value))}
                    className="mt-4 w-full accent-twiggy-forest"
                  />

                  <div className="mt-4 flex flex-wrap gap-2">
                    {BUDGET_PRESETS_INR.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDefaultBudget(amt)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold tabular-nums transition ${
                          defaultBudget === amt
                            ? "border-twiggy-forest bg-twiggy-forest text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 max-w-xs">
                    <label
                      htmlFor="onb-budget-input"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Or enter exact amount (₹100 – ₹50,000)
                    </label>
                    <input
                      id="onb-budget-input"
                      type="number"
                      min={100}
                      max={50000}
                      value={defaultBudget}
                      onChange={(e) => setDefaultBudget(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm tabular-nums text-twiggy-charcoal outline-none focus:border-twiggy-forest"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-forest" />
                  <span>
                    <strong>High-value purchase lock:</strong> Regardless of default budget, any
                    order total above{" "}
                    <strong className="tabular-nums">
                      ₹{HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")}
                    </strong>{" "}
                    always requires renewed explicit confirmation before checkout.
                  </span>
                </div>
              </section>
            )}

            {/* Step 6: Review & Completion */}
            {step === 6 && (
              <section className="space-y-5" aria-label="Step 6 Review and Complete">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-fresh text-white">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-twiggy-charcoal">
                      Ready to launch Twiggy Genie
                    </h2>
                    <p className="text-sm text-slate-500">
                      Review your dining profile below. You can update any setting anytime from
                      Profile Settings.
                    </p>
                  </div>
                </div>

                <dl className="grid gap-4 rounded-2xl border border-slate-200 bg-twiggy-cream/60 p-6 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Customer
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-twiggy-charcoal">{name}</dd>
                    {phone && <dd className="text-xs text-slate-600">{phone}</dd>}
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Delivery Location
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-twiggy-charcoal">
                      {addressLabel} · {city}
                    </dd>
                    <dd className="text-xs text-slate-600">
                      {address}
                      {postalCode ? ` — ${postalCode}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Dietary Guardrail
                    </dt>
                    <dd className="mt-1 inline-flex rounded-full bg-twiggy-mint px-3 py-0.5 text-xs font-bold text-twiggy-forest">
                      {DIET_DESCRIPTIONS[diet].label}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Allergens Blocked
                    </dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {allergens.length === 0 ? (
                        <span className="text-xs text-slate-600">None selected</span>
                      ) : (
                        allergens.map((a) => (
                          <span
                            key={a}
                            className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800"
                          >
                            {ALLERGEN_LABELS[a].label}
                          </span>
                        ))
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Default Budget
                    </dt>
                    <dd className="mt-1 tabular-nums text-base font-bold text-twiggy-forest">
                      ₹{defaultBudget.toLocaleString("en-IN")}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            {/* Wizard Navigation Footer */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={handleBack}
                disabled={step === 1 || submitting}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              {step < 6 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleComplete}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {submitting ? "Saving profile..." : "Save profile & open Genie"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
