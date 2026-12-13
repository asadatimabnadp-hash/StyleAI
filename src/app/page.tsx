"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Upload,
  Shirt,
  ShieldCheck,
  Bookmark,
  Zap,
  CheckCircle2,
  AlertCircle,
  Loader2
} from "lucide-react";
import { CURATED_CATALOG } from "@/lib/catalog";
import {
  GarmentCategory,
  GarmentItem,
  LookbookEntry,
  StylistRecommendation,
  TryOnResponse
} from "@/types/fashion";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { TagSelector } from "@/components/TagSelector";

const OCCASION_PRESETS = [
  "Gallery Opening",
  "Dinner Date",
  "Office Meeting",
  "Weekend Brunch",
  "Cocktail Party"
];

const WEATHER_PRESETS = [
  "Cool 16°C",
  "Sunny 25°C",
  "Rainy",
  "Cold 8°C",
  "Breezy Evening"
];

const VIBE_PRESETS = [
  "Minimalist",
  "Editorial",
  "Streetwear",
  "Classic",
  "Evening Glam"
];

export default function StyleAIStudioPage() {
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [garments, setGarments] = useState<GarmentItem[]>(CURATED_CATALOG);
  const [selectedGarment, setSelectedGarment] = useState<GarmentItem>(CURATED_CATALOG[0]);
  const [activeCategory, setActiveCategory] = useState<"all" | GarmentCategory>("all");

  const [occasionTags, setOccasionTags] = useState<string[]>(["Gallery Opening"]);
  const [weatherTags, setWeatherTags] = useState<string[]>(["Cool 16°C", "Breezy Evening"]);
  const [styleVibeTags, setStyleVibeTags] = useState<string[]>(["Minimalist", "Editorial"]);

  const occasion = occasionTags.join(", ") || "Smart Casual";
  const weather = weatherTags.join(", ") || "Mild 18°C";
  const styleVibe = styleVibeTags.join(", ") || "Minimalist";

  const [stylistLoading, setStylistLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<StylistRecommendation | null>(null);

  const [tryOnLoading, setTryOnLoading] = useState(false);
  const [tryOnResult, setTryOnResult] = useState<TryOnResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [lookbook, setLookbook] = useState<LookbookEntry[]>([]);

  const handlePersonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPersonImage(reader.result);
        setTryOnResult(null);
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCustomGarmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const customItem: GarmentItem = {
          id: `custom-${Date.now()}`,
          name: file.name.replace(/\.[^/.]+$/, ""),
          brand: "Your Wardrobe",
          category: "tops",
          color: "Custom",
          season: "All-Season",
          price: 0,
          imageUrl: reader.result,
          tags: ["custom", "wardrobe"],
          description: "Uploaded from your personal wardrobe."
        };
        setGarments((prev) => [customItem, ...prev]);
        setSelectedGarment(customItem);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAskStylist = async () => {
    setStylistLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occasion, weather, styleVibe, garments })
      });
      const data = (await res.json()) as StylistRecommendation & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Stylist request failed");
      }
      setRecommendation(data);
      const firstMatch = garments.find((g) => data.selectedGarmentIds.includes(g.id));
      if (firstMatch) {
        setSelectedGarment(firstMatch);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to reach AI Stylist.");
    } finally {
      setStylistLoading(false);
    }
  };

  const handleRunTryOn = async () => {
    if (!personImage) {
      setErrorMessage("Please upload a person photo first.");
      return;
    }
    if (!consentConfirmed) {
      setErrorMessage("Please confirm explicit consent and no minors before running try-on.");
      return;
    }

    setTryOnLoading(true);
    setErrorMessage(null);
    try {
      const isCustomDataUrl = selectedGarment.imageUrl.startsWith("data:");
      const res = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImageBase64: personImage,
          garmentImageUrl: isCustomDataUrl ? undefined : selectedGarment.imageUrl,
          garmentImageBase64: isCustomDataUrl ? selectedGarment.imageUrl : undefined,
          garmentId: selectedGarment.id,
          consentConfirmed
        })
      });
      const data = (await res.json()) as TryOnResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Virtual try-on failed");
      }
      setTryOnResult(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Virtual try-on failed.");
    } finally {
      setTryOnLoading(false);
    }
  };

  const handleSaveToLookbook = () => {
    if (!personImage || !tryOnResult) return;
    const entry: LookbookEntry = {
      id: `look-${Date.now()}`,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      occasion,
      personImageUrl: personImage,
      resultImageUrl: tryOnResult.resultImageUrl,
      garment: selectedGarment,
      stylistNote: recommendation?.headline
    };
    setLookbook((prev) => [entry, ...prev]);
  };

  const filteredGarments =
    activeCategory === "all"
      ? garments
      : garments.filter((g) => g.category === activeCategory);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-neutral-800/80 bg-neutral-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                StyleAI Studio
              </h1>
              <p className="text-xs text-neutral-400">
                Agentic AI Stylist &amp; Clothsy Virtual Try-On
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-xs text-neutral-300">
              <Bookmark className="h-3.5 w-3.5 text-violet-400" />
              Lookbook: {lookbook.length}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {errorMessage && (
          <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Person Upload + AI Stylist Agent */}
          <div className="space-y-6 lg:col-span-4">
            {/* Step 1: Person Upload & Consent */}
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                  1. Your Photo
                </h2>
                <span className="text-xs text-neutral-400">JPEG / PNG &le; 4MB</span>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-neutral-700 bg-neutral-950/60 p-5 text-center transition hover:border-violet-500/60">
                <Upload className="mb-2 h-6 w-6 text-violet-400" />
                <span className="text-sm font-medium text-neutral-200">
                  {personImage ? "Change person photo" : "Upload your photo"}
                </span>
                <span className="mt-1 text-xs text-neutral-500">
                  Front-facing, well-lit portrait works best
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handlePersonUpload}
                  className="hidden"
                />
              </label>

              {/* Responsible AI Consent Gate */}
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 text-xs text-neutral-300">
                <input
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-neutral-700 accent-violet-500"
                />
                <span>
                  <strong className="inline-flex items-center gap-1 text-neutral-100">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Responsible AI Consent:
                  </strong>{" "}
                  I confirm I have explicit consent to use this photo and it does not depict any minor.
                </span>
              </label>
            </section>

            {/* Step 2: Agentic AI Stylist */}
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                  2. AI Stylist Agent
                </h2>
              </div>

              <div className="space-y-4">
                <TagSelector
                  label="Occasion"
                  presetTags={OCCASION_PRESETS}
                  selectedTags={occasionTags}
                  onChange={setOccasionTags}
                  placeholder="Add custom occasion..."
                />
                <TagSelector
                  label="Weather"
                  presetTags={WEATHER_PRESETS}
                  selectedTags={weatherTags}
                  onChange={setWeatherTags}
                  placeholder="Add custom weather..."
                />
                <TagSelector
                  label="Style Vibe"
                  presetTags={VIBE_PRESETS}
                  selectedTags={styleVibeTags}
                  onChange={setStyleVibeTags}
                  placeholder="Add custom style vibe..."
                />

                <button
                  type="button"
                  onClick={handleAskStylist}
                  disabled={stylistLoading}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-white disabled:opacity-60"
                >
                  {stylistLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Styling...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Ask AI Stylist
                    </>
                  )}
                </button>
              </div>

              {recommendation && (
                <div className="mt-4 space-y-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-violet-200">
                      {recommendation.headline}
                    </span>
                    <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">
                      {recommendation.confidenceScore}% match
                    </span>
                  </div>
                  <p className="text-neutral-300 leading-relaxed">{recommendation.reasoning}</p>
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Color:</strong> {recommendation.colorHarmony}
                  </p>
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Fit:</strong> {recommendation.fitAdvice}
                  </p>
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Wardrobe Gap:</strong>{" "}
                    {recommendation.wardrobeGapTip}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Center/Right: Garment Catalog + Try-On Canvas */}
          <div className="space-y-6 lg:col-span-8">
            {/* Garment Selector */}
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-violet-400" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                    3. Select or Upload Garment
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(["all", "outerwear", "tops", "dresses"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                        activeCategory === cat
                          ? "bg-violet-600 text-white"
                          : "bg-neutral-800 text-neutral-400 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}

                  <label className="cursor-pointer rounded-full border border-neutral-700 bg-neutral-950 px-3 py-1 text-xs font-medium text-neutral-200 hover:border-violet-500">
                    + Upload Garment
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleCustomGarmentUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {filteredGarments.map((item) => {
                  const isSelected = selectedGarment.id === item.id;
                  const isRecommended = recommendation?.selectedGarmentIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedGarment(item)}
                      className={`group relative overflow-hidden rounded-xl border text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                        isSelected
                          ? "border-violet-500 ring-2 ring-violet-500/40"
                          : "border-neutral-800 hover:border-neutral-700"
                      }`}
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-950">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                      {isRecommended && (
                        <span className="absolute top-2 left-2 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          AI Pick
                        </span>
                      )}
                      <div className="p-2.5">
                        <p className="truncate text-xs font-medium text-white">{item.name}</p>
                        <p className="truncate text-[11px] text-neutral-400">
                          {item.brand} &middot; {item.color}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Virtual Try-On Stage */}
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                    4. Virtual Try-On Studio
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Selected: <span className="text-neutral-200">{selectedGarment.name}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {tryOnResult && (
                    <button
                      type="button"
                      onClick={handleSaveToLookbook}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-950 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:border-violet-500"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-violet-400" />
                      Save Look
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRunTryOn}
                    disabled={tryOnLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:opacity-95 disabled:opacity-60"
                  >
                    {tryOnLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Rendering...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" />
                        Run Virtual Try-On
                      </>
                    )}
                  </button>
                </div>
              </div>

              {tryOnResult && personImage ? (
                <div className="space-y-3">
                  <BeforeAfterSlider
                    beforeUrl={personImage}
                    afterUrl={tryOnResult.resultImageUrl}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {tryOnResult.mode === "live"
                        ? "Clothsy AI Live Render"
                        : "Demo Preview Mode (Add CLOTHSY_API_KEY in .env.local for live render)"}
                    </span>
                    <span>
                      Latency: {tryOnResult.latencyMs}ms{" "}
                      {tryOnResult.cached ? "(Cached)" : ""}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-800 bg-neutral-950/60 p-8 text-center">
                  {personImage ? (
                    <img
                      src={personImage}
                      alt="Uploaded person preview"
                      className="mb-4 h-48 w-36 rounded-xl object-cover border border-neutral-800"
                    />
                  ) : (
                    <Sparkles className="mb-3 h-8 w-8 text-neutral-600" />
                  )}
                  <p className="text-sm font-medium text-neutral-300">
                    {personImage
                      ? "Ready to render! Click 'Run Virtual Try-On' above."
                      : "Upload your photo on the left to start your virtual try-on."}
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Lookbook Gallery */}
        {lookbook.length > 0 && (
          <section className="mt-10 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-200">
              Saved Lookbook ({lookbook.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {lookbook.map((entry) => (
                <div
                  key={entry.id}
                  className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950"
                >
                  <img
                    src={entry.resultImageUrl}
                    alt={entry.garment.name}
                    className="aspect-[3/4] w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-white">
                      {entry.garment.name}
                    </p>
                    <p className="truncate text-[11px] text-neutral-400">
                      {entry.occasion} &middot; {entry.createdAt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
