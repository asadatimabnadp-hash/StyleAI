"use client";

import React, { useSyncExternalStore, useState } from "react";
import {
  Sparkles,
  Upload,
  Shirt,
  ShieldCheck,
  Bookmark,
  Zap,
  CheckCircle2,
  AlertCircle,
  Loader2,
  UserCheck,
  Trash2,
  Layers
} from "lucide-react";
import { CURATED_CATALOG } from "@/lib/catalog";
import { SAMPLE_MODELS } from "@/lib/sample-models";
import {
  GarmentCategory,
  GarmentItem,
  LookbookEntry,
  SampleModel,
  StylistRecommendation,
  TryOnResponse
} from "@/types/fashion";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { TagSelector } from "@/components/TagSelector";
import {
  OCCASION_QUICK_TAGS,
  OCCASION_GROUPS,
  WEATHER_QUICK_TAGS,
  WEATHER_GROUPS,
  VIBE_QUICK_TAGS,
  VIBE_GROUPS
} from "@/lib/stylist-tags";

const CLOSET_STORAGE_KEY = "styleai_custom_closet_v1";
const LOOKBOOK_STORAGE_KEY = "styleai_saved_lookbook_v1";
const STORAGE_CHANGE_EVENT = "styleai-storage-update";

let cachedClosetRaw: string | null = null;
let cachedClosetSnapshot: GarmentItem[] = [];
const EMPTY_CLOSET: GarmentItem[] = [];

let cachedLookbookRaw: string | null = null;
let cachedLookbookSnapshot: LookbookEntry[] = [];
const EMPTY_LOOKBOOK: LookbookEntry[] = [];

function subscribeStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_CHANGE_EVENT, callback);
  };
}

function getClosetSnapshot(): GarmentItem[] {
  try {
    const raw = window.localStorage.getItem(CLOSET_STORAGE_KEY);
    if (raw === cachedClosetRaw) return cachedClosetSnapshot;
    cachedClosetRaw = raw;
    if (!raw) {
      cachedClosetSnapshot = EMPTY_CLOSET;
      return cachedClosetSnapshot;
    }
    const parsed = JSON.parse(raw) as unknown;
    cachedClosetSnapshot = Array.isArray(parsed) ? (parsed as GarmentItem[]) : EMPTY_CLOSET;
    return cachedClosetSnapshot;
  } catch {
    return EMPTY_CLOSET;
  }
}

function getLookbookSnapshot(): LookbookEntry[] {
  try {
    const raw = window.localStorage.getItem(LOOKBOOK_STORAGE_KEY);
    if (raw === cachedLookbookRaw) return cachedLookbookSnapshot;
    cachedLookbookRaw = raw;
    if (!raw) {
      cachedLookbookSnapshot = EMPTY_LOOKBOOK;
      return cachedLookbookSnapshot;
    }
    const parsed = JSON.parse(raw) as unknown;
    cachedLookbookSnapshot = Array.isArray(parsed) ? (parsed as LookbookEntry[]) : EMPTY_LOOKBOOK;
    return cachedLookbookSnapshot;
  } catch {
    return EMPTY_LOOKBOOK;
  }
}

function writeClosetStorage(next: GarmentItem[]): void {
  try {
    window.localStorage.setItem(CLOSET_STORAGE_KEY, JSON.stringify(next.slice(0, 12)));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function writeLookbookStorage(next: LookbookEntry[]): void {
  try {
    window.localStorage.setItem(LOOKBOOK_STORAGE_KEY, JSON.stringify(next.slice(0, 16)));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export default function StyleAIStudioPage() {
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const customCloset = useSyncExternalStore(
    subscribeStorage,
    getClosetSnapshot,
    () => EMPTY_CLOSET
  );
  const [selectedGarment, setSelectedGarment] = useState<GarmentItem>(CURATED_CATALOG[0]);
  const [activeCategory, setActiveCategory] = useState<"all" | "closet" | GarmentCategory>("all");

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
  const [chainedFromRender, setChainedFromRender] = useState(false);

  const lookbook = useSyncExternalStore(
    subscribeStorage,
    getLookbookSnapshot,
    () => EMPTY_LOOKBOOK
  );

  const garments = [...customCloset, ...CURATED_CATALOG];

  const handleSelectSampleModel = (model: SampleModel) => {
    setPersonImage(model.imageUrl);
    setSelectedSampleId(model.id);
    setConsentConfirmed(true);
    setChainedFromRender(false);
    setTryOnResult(null);
    setErrorMessage(null);
  };

  const handlePersonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPersonImage(reader.result);
        setSelectedSampleId(null);
        setChainedFromRender(false);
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
          brand: "My Closet",
          category: "tops",
          color: "Custom",
          season: "All-Season",
          price: 0,
          imageUrl: reader.result,
          tags: ["custom", "wardrobe", "closet"],
          description: "Saved in your personal digital closet."
        };
        writeClosetStorage([customItem, ...customCloset]);
        setSelectedGarment(customItem);
        setActiveCategory("closet");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomGarment = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    writeClosetStorage(customCloset.filter((item) => item.id !== id));
    if (selectedGarment.id === id) {
      setSelectedGarment(CURATED_CATALOG[0]);
    }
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
      setErrorMessage("Please upload your photo or choose a 1-click sample model first.");
      return;
    }
    if (!consentConfirmed) {
      setErrorMessage("Please confirm explicit consent and no minors before running try-on.");
      return;
    }

    setTryOnLoading(true);
    setErrorMessage(null);
    try {
      const isCustomPersonDataUrl = personImage.startsWith("data:");
      const isCustomDataUrl = selectedGarment.imageUrl.startsWith("data:");
      const res = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImageUrl: isCustomPersonDataUrl ? undefined : personImage,
          personImageBase64: isCustomPersonDataUrl ? personImage : undefined,
          garmentImageUrl: isCustomDataUrl ? undefined : selectedGarment.imageUrl,
          garmentImageBase64: isCustomDataUrl ? selectedGarment.imageUrl : undefined,
          garmentId: selectedGarment.id,
          garmentTitle: selectedGarment.name,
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

  const handleChainAsBasePhoto = () => {
    if (!tryOnResult?.resultImageUrl) return;
    setPersonImage(tryOnResult.resultImageUrl);
    setSelectedSampleId(null);
    setChainedFromRender(true);
    setTryOnResult(null);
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
    writeLookbookStorage([entry, ...lookbook]);
  };

  const handleDeleteLookbookEntry = (id: string) => {
    writeLookbookStorage(lookbook.filter((item) => item.id !== id));
  };

  const filteredGarments =
    activeCategory === "all"
      ? garments
      : activeCategory === "closet"
      ? customCloset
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

          <div className="flex items-center gap-2.5">
            {customCloset.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-xs text-neutral-300">
                <Shirt className="h-3.5 w-3.5 text-fuchsia-400" />
                My Closet: {customCloset.length}
              </span>
            )}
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
          {/* Left Column: Person Upload / Sample Models + AI Stylist Agent */}
          <div className="space-y-6 lg:col-span-4">
            {/* Step 1: Person Upload, 1-Click Sample Models & Consent */}
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                  1. Model or Your Photo
                </h2>
                <span className="text-xs text-neutral-400">JPEG / PNG &le; 4MB</span>
              </div>

              {/* 1-Click Sample Models */}
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300">
                    <UserCheck className="h-3.5 w-3.5 text-violet-400" />
                    Quick-Test Consented Models
                  </span>
                  <span className="text-[11px] text-neutral-500">1-click ready</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SAMPLE_MODELS.map((model) => {
                    const isActive = selectedSampleId === model.id && personImage === model.imageUrl;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => handleSelectSampleModel(model)}
                        className={`group overflow-hidden rounded-xl border text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                          isActive
                            ? "border-violet-500 bg-violet-500/15 ring-2 ring-violet-500/40"
                            : "border-neutral-800 bg-neutral-950/70 hover:border-neutral-700"
                        }`}
                      >
                        <div className="aspect-[3/4] w-full overflow-hidden bg-neutral-950">
                          <img
                            src={model.imageUrl}
                            alt={model.name}
                            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="px-1 py-1.5">
                          <p className="truncate text-[11px] font-medium text-neutral-200">
                            {model.name}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-neutral-700 bg-neutral-950/60 p-4 text-center transition hover:border-violet-500/60">
                <Upload className="mb-1.5 h-5 w-5 text-violet-400" />
                <span className="text-xs font-medium text-neutral-200">
                  {personImage && !selectedSampleId
                    ? "Change uploaded photo"
                    : "Or upload your own photo"}
                </span>
                <span className="mt-0.5 text-[11px] text-neutral-500">
                  Front-facing, well-lit half or full-body portrait
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handlePersonUpload}
                  className="hidden"
                />
              </label>

              {chainedFromRender && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-[11px] text-fuchsia-200">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />
                  <span>
                    Multi-piece layering active: using your previous try-on render as the base photo.
                  </span>
                </div>
              )}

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
                  quickTags={OCCASION_QUICK_TAGS}
                  tagGroups={OCCASION_GROUPS}
                  selectedTags={occasionTags}
                  onChange={setOccasionTags}
                  placeholder="Add custom occasion..."
                />
                <TagSelector
                  label="Weather"
                  quickTags={WEATHER_QUICK_TAGS}
                  tagGroups={WEATHER_GROUPS}
                  selectedTags={weatherTags}
                  onChange={setWeatherTags}
                  placeholder="Add custom weather..."
                />
                <TagSelector
                  label="Style Vibe"
                  quickTags={VIBE_QUICK_TAGS}
                  tagGroups={VIBE_GROUPS}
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-violet-200">
                      {recommendation.headline}
                    </span>
                    <span className="shrink-0 rounded-full bg-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">
                      {recommendation.confidenceScore}% match
                    </span>
                  </div>
                  <p className="text-neutral-300 leading-relaxed">{recommendation.reasoning}</p>
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Color Harmony:</strong>{" "}
                    {recommendation.colorHarmony}
                  </p>
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Fit &amp; Silhouette:</strong>{" "}
                    {recommendation.fitAdvice}
                  </p>
                  {recommendation.returnRiskNote && (
                    <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-2 text-emerald-200">
                      <strong className="text-emerald-300">Buyer Confidence &amp; Return Check:</strong>{" "}
                      {recommendation.returnRiskNote}
                    </p>
                  )}
                  <p className="text-neutral-400">
                    <strong className="text-neutral-200">Wardrobe Gap:</strong>{" "}
                    {recommendation.wardrobeGapTip}
                  </p>
                  <div className="flex items-center justify-between border-t border-violet-500/20 pt-2 text-[11px] text-neutral-400">
                    <span>
                      Engine:{" "}
                      {recommendation.source === "gemini" ? "Gemini 2.5 Flash" : "Smart Rule Engine"}
                    </span>
                    {typeof recommendation.latencyMs === "number" && (
                      <span>
                        {recommendation.latencyMs}ms {recommendation.cached ? "(Cached)" : ""}
                      </span>
                    )}
                  </div>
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
                    3. Select Garment or My Closet
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(["all", "outerwear", "tops", "dresses", "closet"] as const).map((cat) => (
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
                      {cat === "closet" ? `My Closet (${customCloset.length})` : cat}
                    </button>
                  ))}

                  <label className="cursor-pointer rounded-full border border-neutral-700 bg-neutral-950 px-3 py-1 text-xs font-medium text-neutral-200 hover:border-violet-500">
                    + Add to Closet
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleCustomGarmentUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {filteredGarments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-800 bg-neutral-950/50 p-6 text-center text-xs text-neutral-400">
                  Your personal closet is empty. Click <strong className="text-neutral-200">+ Add to Closet</strong> to upload and save your own garments in your browser.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {filteredGarments.map((item) => {
                    const isSelected = selectedGarment.id === item.id;
                    const isRecommended = recommendation?.selectedGarmentIds.includes(item.id);
                    const isCustom = item.id.startsWith("custom-");
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedGarment(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedGarment(item);
                          }
                        }}
                        className={`group relative cursor-pointer overflow-hidden rounded-xl border text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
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
                        {isCustom && (
                          <button
                            type="button"
                            onClick={(e) => handleRemoveCustomGarment(item.id, e)}
                            title="Remove from My Closet"
                            className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-neutral-300 backdrop-blur-sm transition hover:bg-red-500/80 hover:text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                        <div className="p-2.5">
                          <p className="truncate text-xs font-medium text-white">{item.name}</p>
                          <p className="truncate text-[11px] text-neutral-400">
                            {item.brand} &middot; {item.color}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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

                <div className="flex flex-wrap items-center gap-2">
                  {tryOnResult && tryOnResult.mode === "live" && (
                    <button
                      type="button"
                      onClick={handleChainAsBasePhoto}
                      title="Use this rendered outfit as the base photo to layer another garment"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 px-3.5 py-2 text-xs font-medium text-fuchsia-200 hover:border-fuchsia-400"
                    >
                      <Layers className="h-3.5 w-3.5 text-fuchsia-400" />
                      Layer Next Piece
                    </button>
                  )}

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
                        : "Demo Preview Mode (Add CLOTHSY_API_KEY in Environment Variables for live render)"}
                    </span>
                    <span>
                      Latency: {tryOnResult.latencyMs}ms{" "}
                      {tryOnResult.cached ? "(Cached · 0 credits used)" : ""}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-800 bg-neutral-950/60 p-8 text-center">
                  {personImage ? (
                    <img
                      src={personImage}
                      alt="Selected model preview"
                      className="mb-4 h-52 w-40 rounded-xl border border-neutral-800 object-cover object-top"
                    />
                  ) : (
                    <Sparkles className="mb-3 h-8 w-8 text-neutral-600" />
                  )}
                  <p className="text-sm font-medium text-neutral-300">
                    {personImage
                      ? "Ready to render! Click 'Run Virtual Try-On' above."
                      : "Pick a 1-click sample model or upload your photo on the left to start."}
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
                  className="group relative overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950"
                >
                  <img
                    src={entry.resultImageUrl}
                    alt={entry.garment.name}
                    className="aspect-[3/4] w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteLookbookEntry(entry.id)}
                    title="Remove from Lookbook"
                    className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-neutral-300 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:bg-red-500/80 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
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
