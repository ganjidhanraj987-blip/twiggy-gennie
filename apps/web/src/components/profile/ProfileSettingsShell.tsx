"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  IndianRupee,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
} from "lucide-react";
import {
  ALLERGEN_LABELS,
  BUDGET_PRESETS_INR,
  CANONICAL_ALLERGENS,
  ChangePasswordRequestSchema,
  CreateAddressRequestSchema,
  DATASET_CITIES,
  DATASET_CUISINES,
  DIET_DESCRIPTIONS,
  DIET_TYPES,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  PREFERENCE_CATEGORIES,
  PROFILE_SETTINGS_TABS,
  type CanonicalAllergen,
  type DatasetCity,
  type DietType,
  type McpTokenResponse,
  type PreferenceCategoryType,
  type UserAddressView,
  type UserPreferenceView,
  type UserProfileView,
} from "@twiggy/contracts";
import { ApiClientError, addressApi, authApi, preferenceApi, profileApi } from "../../lib/api";
import { useAuth } from "../auth/AuthProvider";
import { resolveAvatar } from "../../design-system";
import { PasswordStrengthMeter } from "../auth/PasswordStrengthMeter";
import { TwiggyImage } from "../media/TwiggyImage";

type SettingsTabId = (typeof PROFILE_SETTINGS_TABS)[number]["id"];

export function ProfileSettingsShell() {
  const router = useRouter();
  const { user, setAuthenticatedSession, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<SettingsTabId>("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Loaded data
  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [addresses, setAddresses] = useState<UserAddressView[]>([]);
  const [preferences, setPreferences] = useState<UserPreferenceView[]>([]);

  // General & Budget form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultBudget, setDefaultBudget] = useState(500);

  // Dietary & Allergens state
  const [diet, setDiet] = useState<DietType>("veg");
  const [allergens, setAllergens] = useState<CanonicalAllergen[]>([]);

  // New Address form state
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrCity, setAddrCity] = useState<DatasetCity>("Bengaluru");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrPostal, setAddrPostal] = useState("");
  const [addrMakeDefault, setAddrMakeDefault] = useState(false);

  // New Preference form state
  const [prefCategory, setPrefCategory] = useState<PreferenceCategoryType>("cuisine");
  const [prefValue, setPrefValue] = useState("South Indian");

  // Account Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [mcpTokenData, setMcpTokenData] = useState<McpTokenResponse | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const loadAllSettings = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [prof, addrRes, prefRes] = await Promise.all([
        profileApi.get(),
        addressApi.list(),
        preferenceApi.list(),
      ]);
      setProfile(prof);
      setName(prof.name);
      setPhone(prof.phone ?? "");
      setDefaultBudget(prof.defaultBudget);
      setDiet(prof.diet);
      setAllergens(
        prof.allergens.filter((a): a is CanonicalAllergen =>
          (CANONICAL_ALLERGENS as readonly string[]).includes(a),
        ),
      );
      setAddrCity(prof.city);
      setAddresses(addrRes.addresses);
      setPreferences(prefRes.preferences);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to load profile settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllSettings();
  }, [loadAllSettings]);

  function clearBanners() {
    setErrorMsg(null);
    setStatusMsg(null);
  }

  function toggleAllergen(item: CanonicalAllergen) {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item].sort(),
    );
  }

  async function handleSaveGeneral(e: React.FormEvent) {
    e.preventDefault();
    clearBanners();
    setSaving(true);
    try {
      const res = await profileApi.update({
        name: name.trim(),
        phone: phone.trim() || undefined,
        defaultBudget,
      });
      setProfile(res.profile);
      if (user) {
        setAuthenticatedSession(
          { ...user, name: res.profile.name, phone: res.profile.phone },
          res.profile.onboardingCompleted,
        );
      }
      setStatusMsg(
        res.invalidatedConfirmations > 0
          ? `Profile & budget saved (${res.invalidatedConfirmations} pending checkout preview invalidated for safety).`
          : "Profile & default budget saved.",
      );
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDietary(e: React.FormEvent) {
    e.preventDefault();
    clearBanners();
    setSaving(true);
    try {
      const res = await profileApi.update({ diet, allergens });
      setProfile(res.profile);
      setStatusMsg(
        res.invalidatedConfirmations > 0
          ? `Dietary & allergen guardrails updated (${res.invalidatedConfirmations} pending preview invalidated).`
          : "Dietary & allergen guardrails updated.",
      );
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to save dietary rules.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    clearBanners();
    const parsed = CreateAddressRequestSchema.safeParse({
      label: addrLabel,
      line1: addrLine1,
      city: addrCity,
      postalCode: addrPostal.trim() || undefined,
      isDefault: addrMakeDefault,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Please complete the address fields.");
      return;
    }

    setSaving(true);
    try {
      await addressApi.create(parsed.data);
      setAddrLine1("");
      setAddrPostal("");
      setAddrMakeDefault(false);
      await loadAllSettings();
      setStatusMsg("Delivery address saved.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to add address.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefaultAddress(id: string) {
    clearBanners();
    setSaving(true);
    try {
      const res = await addressApi.setDefault(id);
      await loadAllSettings();
      setStatusMsg(
        res.invalidatedConfirmations > 0
          ? "Default delivery address updated and pending checkout previews refreshed."
          : "Default delivery address updated.",
      );
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to set default address.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    clearBanners();
    setSaving(true);
    try {
      await addressApi.remove(id);
      await loadAllSettings();
      setStatusMsg("Address removed.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to delete address.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPreference(e: React.FormEvent) {
    e.preventDefault();
    clearBanners();
    if (!prefValue.trim()) {
      setErrorMsg("Enter a preference value to save.");
      return;
    }
    setSaving(true);
    try {
      await preferenceApi.save({
        category: prefCategory,
        value: prefValue.trim(),
        confirmedByUser: true,
      });
      setPrefValue("");
      const prefRes = await preferenceApi.list();
      setPreferences(prefRes.preferences);
      setStatusMsg("Explicit preference added to Genie memory.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to save preference.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePreference(id: string) {
    clearBanners();
    setSaving(true);
    try {
      await preferenceApi.remove(id);
      setPreferences((prev) => prev.filter((p) => p.id !== id));
      setStatusMsg("Preference removed from Genie memory.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to delete preference.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    clearBanners();
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    const parsed = ChangePasswordRequestSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Please check your password fields.");
      return;
    }

    setSaving(true);
    try {
      await authApi.changePassword(parsed.data);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setStatusMsg("Password updated and active session cookie rotated securely.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to update password.");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateMcpToken() {
    clearBanners();
    setSaving(true);
    try {
      const tokenRes = await authApi.issueMcpToken();
      setMcpTokenData(tokenRes);
      setCopiedToken(false);
      setStatusMsg("Generated a personal MCP Bearer token. Store it safely.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Unable to issue MCP token.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyToken() {
    if (!mcpTokenData) return;
    await navigator.clipboard.writeText(mcpTokenData.token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  }

  async function handleSignOut() {
    await logout();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-12">
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/genie"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Genie
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-twiggy-charcoal">
              Profile & Account Settings
            </h1>
            <p className="text-xs text-slate-500">
              Manage dietary guardrails, allergens, delivery addresses, preference memory, and
              security.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
        {PROFILE_SETTINGS_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                clearBanners();
                setActiveTab(tab.id);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                isActive
                  ? "bg-twiggy-forest text-white shadow-sm"
                  : "text-slate-600 hover:bg-twiggy-cream hover:text-twiggy-charcoal"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-coral" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-fresh" />
          <span>{statusMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-card border border-slate-200 bg-white py-20 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-twiggy-forest" />
          Loading profile settings...
        </div>
      ) : (
        <div className="rounded-card border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
          {/* TAB 1: Profile Editing & Default Budget */}
          {activeTab === "general" && (
            <form
              onSubmit={handleSaveGeneral}
              className="space-y-6"
              aria-label="Profile Editing and Default Budget"
            >
              <div className="flex items-center gap-2.5">
                <User className="h-5 w-5 text-twiggy-forest" />
                <h2 className="text-lg font-bold text-twiggy-charcoal">
                  Personal details & default budget
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">
                    Full name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-twiggy-forest"
                  />
                </div>
                <div>
                  <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700">
                    Phone number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-twiggy-forest"
                  />
                </div>
              </div>

              {profile && (
                <div className="rounded-xl bg-twiggy-cream px-4 py-3 text-xs text-slate-600">
                  Account email: <strong className="text-twiggy-charcoal">{profile.email}</strong> ·
                  Active city: <strong className="text-twiggy-charcoal">{profile.city}</strong>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-twiggy-cream/60 p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-twiggy-charcoal">
                    <IndianRupee className="h-4 w-4 text-twiggy-forest" />
                    Default per-order budget
                  </span>
                  <span className="tabular-nums text-2xl font-bold text-twiggy-forest">
                    ₹{defaultBudget.toLocaleString("en-IN")}
                  </span>
                </div>

                <input
                  type="range"
                  min={150}
                  max={2500}
                  step={50}
                  value={Math.min(2500, Math.max(150, defaultBudget))}
                  onChange={(e) => setDefaultBudget(Number(e.target.value))}
                  className="mt-4 w-full accent-twiggy-forest"
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  {BUDGET_PRESETS_INR.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDefaultBudget(amt)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold tabular-nums ${
                        defaultBudget === amt
                          ? "border-twiggy-forest bg-twiggy-forest text-white"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>

                <p className="mt-3 text-xs text-slate-600">
                  Orders above{" "}
                  <strong className="tabular-nums">
                    ₹{HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")}
                  </strong>{" "}
                  always enforce renewed explicit confirmation in backend code.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save profile & budget
              </button>
            </form>
          )}

          {/* TAB 2: Dietary & Allergen Preferences */}
          {activeTab === "dietary" && (
            <form
              onSubmit={handleSaveDietary}
              className="space-y-6"
              aria-label="Dietary and Allergen Preferences"
            >
              {/* CookUnity-Inspired Taste Profile Header Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-twiggy-lg bg-twiggy-navy p-4 text-white">
                <div className="flex items-center gap-3">
                  <TwiggyImage
                    visual={resolveAvatar("customer")}
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-twiggy-orange"
                  />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                      Taste Profile & Safety Guardrails
                    </p>
                    <h2 className="text-lg font-bold text-white">Dietary & allergen protection</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAllergens([])}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    allergens.length === 0
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                      : "border-white/25 bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {allergens.length === 0 ? "No allergies selected" : "Clear all (No allergies)"}
                </button>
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
                      className={`rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-twiggy-forest bg-twiggy-mint/40 ring-2 ring-twiggy-forest/15"
                          : "border-slate-200 bg-white hover:border-emerald-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-twiggy-charcoal">{info.label}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                          {d}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{info.summary}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-citrus" />
                <span>
                  Updating your diet or allergens immediately invalidates any unconsumed checkout
                  confirmation previews.
                </span>
              </div>

              <div>
                <div className="mb-3 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-twiggy-coral" />
                  <h3 className="text-sm font-bold text-twiggy-charcoal">
                    Allergens strictly blocked
                  </h3>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {CANONICAL_ALLERGENS.map((alg) => {
                    const meta = ALLERGEN_LABELS[alg];
                    const selected = allergens.includes(alg);
                    return (
                      <button
                        key={alg}
                        type="button"
                        onClick={() => toggleAllergen(alg)}
                        aria-pressed={selected}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition ${
                          selected
                            ? "border-twiggy-coral bg-red-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-twiggy-charcoal">{meta.label}</p>
                          <p className="text-xs text-slate-500">{meta.examples}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            selected ? "bg-twiggy-coral text-white" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {selected ? "Avoid" : "Allow"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save dietary & allergen rules
              </button>
            </form>
          )}

          {/* TAB 3: Saved Delivery Addresses */}
          {activeTab === "addresses" && (
            <div className="space-y-6" aria-label="Address Management">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 text-twiggy-forest" />
                <h2 className="text-lg font-bold text-twiggy-charcoal">Saved delivery addresses</h2>
              </div>

              <div className="space-y-3">
                {addresses.length === 0 ? (
                  <p className="rounded-xl bg-twiggy-cream p-4 text-sm text-slate-600">
                    No saved delivery addresses yet. Add one below to anchor Haversine delivery ETA
                    calculations.
                  </p>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-twiggy-charcoal">
                            {addr.label}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            {addr.city}
                          </span>
                          {addr.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-xs font-semibold text-twiggy-forest">
                              <Star className="h-3 w-3" /> Default
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {addr.line1}
                          {addr.postalCode ? ` — ${addr.postalCode}` : ""}
                        </p>
                        <p className="mt-0.5 tabular-nums text-xs text-slate-400">
                          Coords: {addr.lat.toFixed(4)}, {addr.lng.toFixed(4)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSetDefaultAddress(addr.id)}
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-twiggy-forest hover:bg-emerald-100"
                          >
                            Set default
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDeleteAddress(addr.id)}
                          aria-label={`Delete ${addr.label} address`}
                          className="rounded-xl border border-red-200 p-2 text-twiggy-coral hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="space-y-4 rounded-2xl border border-slate-200 bg-twiggy-cream/60 p-5"
              >
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-twiggy-charcoal">
                  <Plus className="h-4 w-4 text-twiggy-forest" />
                  Add a new delivery address
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="addr-label"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Label
                    </label>
                    <input
                      id="addr-label"
                      type="text"
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Work"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-twiggy-forest"
                    />
                  </div>
                  <div>
                    <label htmlFor="addr-city" className="block text-xs font-medium text-slate-600">
                      City
                    </label>
                    <select
                      id="addr-city"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value as DatasetCity)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-twiggy-forest"
                    >
                      {DATASET_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="addr-pin" className="block text-xs font-medium text-slate-600">
                      PIN code
                    </label>
                    <input
                      id="addr-pin"
                      type="text"
                      value={addrPostal}
                      onChange={(e) => setAddrPostal(e.target.value)}
                      placeholder="500081"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-twiggy-forest"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="addr-line1" className="block text-xs font-medium text-slate-600">
                    Street address
                  </label>
                  <input
                    id="addr-line1"
                    type="text"
                    value={addrLine1}
                    onChange={(e) => setAddrLine1(e.target.value)}
                    placeholder="Tower B, Cyber Towers, HITEC City"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-twiggy-forest"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={addrMakeDefault}
                    onChange={(e) => setAddrMakeDefault(e.target.checked)}
                    className="rounded border-slate-300 accent-twiggy-forest"
                  />
                  Make this my default delivery address
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save address
                </button>
              </form>
            </div>
          )}

          {/* TAB 4: Explicit Preference History */}
          {activeTab === "preferences" && (
            <div className="space-y-6" aria-label="Preference History">
              <div className="flex items-center gap-2.5">
                <Heart className="h-5 w-5 text-twiggy-forest" />
                <div>
                  <h2 className="text-lg font-bold text-twiggy-charcoal">
                    Confirmed preference memory
                  </h2>
                  <p className="text-xs text-slate-500">
                    Only user-approved tastes (cuisines, dishes, restaurants, spice levels) are
                    stored here — never silently inferred medical or allergy assumptions.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {preferences.length === 0 ? (
                  <p className="rounded-xl bg-twiggy-cream p-4 text-sm text-slate-600">
                    No saved preferences yet. Add your favourite cuisines, dishes, or spice levels
                    below.
                  </p>
                ) : (
                  preferences.map((pref) => (
                    <div
                      key={pref.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[11px] font-semibold uppercase text-twiggy-forest">
                          {pref.category.replace("_", " ")}
                        </span>
                        <span className="text-sm font-semibold text-twiggy-charcoal">
                          {pref.value}
                        </span>
                        <span className="text-xs text-slate-400">
                          ·{" "}
                          {pref.source === "explicit_user"
                            ? "Confirmed by you"
                            : "From order history"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDeletePreference(pref.id)}
                        aria-label={`Remove ${pref.value}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-twiggy-coral"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddPreference}
                className="space-y-3 rounded-2xl border border-slate-200 bg-twiggy-cream/60 p-5"
              >
                <h3 className="text-sm font-bold text-twiggy-charcoal">
                  Add explicit food preference
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={prefCategory}
                    onChange={(e) => setPrefCategory(e.target.value as PreferenceCategoryType)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-twiggy-forest"
                  >
                    {PREFERENCE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={prefValue}
                    onChange={(e) => setPrefValue(e.target.value)}
                    placeholder={
                      prefCategory === "cuisine"
                        ? DATASET_CUISINES.slice(0, 3).join(", ")
                        : prefCategory === "spice_level"
                          ? "Mild, Medium, Spicy, or 0–5"
                          : "e.g. Mysore Masala Dosa"
                    }
                    className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-twiggy-forest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Confirm & save preference
                </button>
              </form>
            </div>
          )}

          {/* TAB 5: Account Security & Personal MCP Token */}
          {activeTab === "security" && (
            <div className="space-y-8" aria-label="Account Security">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-5 w-5 text-twiggy-forest" />
                  <h2 className="text-lg font-bold text-twiggy-charcoal">
                    Change account password
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="sec-cur" className="block text-xs font-medium text-slate-600">
                      Current password
                    </label>
                    <input
                      id="sec-cur"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-twiggy-forest"
                    />
                  </div>
                  <div>
                    <label htmlFor="sec-new" className="block text-xs font-medium text-slate-600">
                      New password
                    </label>
                    <input
                      id="sec-new"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-twiggy-forest"
                    />
                    <PasswordStrengthMeter password={newPassword} />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-confirm"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Confirm new password
                    </label>
                    <input
                      id="sec-confirm"
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      autoComplete="new-password"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-twiggy-forest"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-twiggy-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Update password & rotate session
                </button>
              </form>

              {/* Personal External MCP Bearer Token Generator */}
              <div className="border-t border-slate-100 pt-6">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="h-5 w-5 text-twiggy-forest" />
                  <div>
                    <h3 className="text-base font-bold text-twiggy-charcoal">
                      External MCP Assistant Token
                    </h3>
                    <p className="text-xs text-slate-500">
                      Generate a dedicated Bearer JWT for Claude Desktop, Cursor, ChatGPT, or MCP
                      Inspector — completely separate from your browser session cookie.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleGenerateMcpToken()}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-twiggy-forest bg-twiggy-mint/40 px-4 py-2 text-xs font-semibold text-twiggy-forest hover:bg-twiggy-mint"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Generate personal MCP Bearer token
                </button>

                {mcpTokenData && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-twiggy-charcoal p-4 text-xs text-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-twiggy-mint">
                        Endpoint: {mcpTokenData.mcpEndpointHint} (expires in{" "}
                        {mcpTokenData.expiresIn})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyToken()}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-white hover:bg-white/20"
                      >
                        {copiedToken ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedToken ? "Copied" : "Copy token"}
                      </button>
                    </div>
                    <code className="mt-2 block break-all rounded-lg bg-black/30 p-2.5 font-mono text-[11px] text-emerald-200">
                      Authorization: Bearer {mcpTokenData.token}
                    </code>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
