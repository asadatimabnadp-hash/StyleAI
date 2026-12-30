"use client";

import React, { useEffect, useRef, useSyncExternalStore, useState } from "react";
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
  Layers,
  Plus,
  Check,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  RefreshCw,
  X,
  ArrowRight,
  Compass,
  ShoppingBag,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Tag,
  Store,
  Columns3
} from "lucide-react";
import { CURATED_CATALOG } from "@/lib/catalog";
import { SAMPLE_MODELS } from "@/lib/sample-models";
import { VERIFIED_SHOWCASE_ITEMS, VerifiedShowcaseItem } from "@/lib/verified-showcase";
import {
  CartItem,
  GarmentCategory,
  GarmentItem,
  GarmentSize,
  LookbookEntry,
  SampleModel,
  StylistRecommendation,
  TryOnResponse
} from "@/types/fashion";
import {
  ExifStripResult,
  applyOnDeviceFaceBlur,
  stripExifWithStats
} from "@/lib/privacy-shield";
import {
  clearIdbImageCache,
  getAllCachedImagesFromIdb,
  putCachedImageToIdb
} from "@/lib/tryon-idb-cache";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { BrandsModal } from "@/components/BrandsModal";
import { CartDrawer } from "@/components/CartDrawer";
import { ComparableLook, CompareLooksModal } from "@/components/CompareLooksModal";
import { PrivacyPerfReceipt, PrivacyPerfStats } from "@/components/PrivacyPerfReceipt";
import {
  PhotoQualityReport,
  RenderFidelityMetrics,
  analyzePhotoQuality,
  computeRenderFidelityMetrics
} from "@/lib/photo-quality";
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
const TRYON_CACHE_STORAGE_KEY = "styleai_tryon_cache_v1";
const CART_STORAGE_KEY = "styleai_shopping_bag_v1";
const STORAGE_CHANGE_EVENT = "styleai-storage-update";
const CLIENT_TRYON_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days (persisted offline in IndexedDB)
const AVAILABLE_SIZES: GarmentSize[] = ["XS", "S", "M", "L", "XL"];

interface ClientCachedRender {
  pairKey: string;
  resultImageUrl: string;
  jobId: string;
  expiresAt: number;
}

type CopilotActionDescriptor =
  | { kind: "select_model"; model: SampleModel }
  | { kind: "confirm_consent" }
  | { kind: "ask_stylist" }
  | { kind: "run_tryon" }
  | { kind: "chain_piece"; garment: GarmentItem }
  | { kind: "select_garment"; garment: GarmentItem }
  | { kind: "add_to_bag" };

interface CopilotSuggestion {
  stageLabel: string;
  message: string;
  actionLabel?: string;
  action?: CopilotActionDescriptor;
  secondaryLabel?: string;
  secondaryAction?: CopilotActionDescriptor;
}

let cachedClosetRaw: string | null = null;
let cachedClosetSnapshot: GarmentItem[] = [];
const EMPTY_CLOSET: GarmentItem[] = [];

let cachedLookbookRaw: string | null = null;
let cachedLookbookSnapshot: LookbookEntry[] = [];
const EMPTY_LOOKBOOK: LookbookEntry[] = [];

let cachedTryOnRaw: string | null = null;
let cachedTryOnSnapshot: ClientCachedRender[] = [];
const EMPTY_TRYON_CACHE: ClientCachedRender[] = [];

let cachedCartRaw: string | null = null;
let cachedCartSnapshot: CartItem[] = [];
const EMPTY_CART: CartItem[] = [];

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

function getTryOnCacheSnapshot(): ClientCachedRender[] {
  try {
    const raw = window.localStorage.getItem(TRYON_CACHE_STORAGE_KEY);
    if (raw === cachedTryOnRaw) return cachedTryOnSnapshot;
    cachedTryOnRaw = raw;
    if (!raw) {
      cachedTryOnSnapshot = EMPTY_TRYON_CACHE;
      return cachedTryOnSnapshot;
    }
    const parsed = JSON.parse(raw) as unknown;
    const now = Date.now();
    cachedTryOnSnapshot = Array.isArray(parsed)
      ? (parsed as ClientCachedRender[]).filter((item) => item.expiresAt > now)
      : EMPTY_TRYON_CACHE;
    return cachedTryOnSnapshot;
  } catch {
    return EMPTY_TRYON_CACHE;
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
    window.localStorage.setItem(LOOKBOOK_STORAGE_KEY, JSON.stringify(next.slice(0, 20)));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function getCartSnapshot(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedCartRaw) return cachedCartSnapshot;
    cachedCartRaw = raw;
    if (!raw) {
      cachedCartSnapshot = EMPTY_CART;
      return cachedCartSnapshot;
    }
    const parsed = JSON.parse(raw) as unknown;
    cachedCartSnapshot = Array.isArray(parsed) ? (parsed as CartItem[]) : EMPTY_CART;
    return cachedCartSnapshot;
  } catch {
    return EMPTY_CART;
  }
}

function writeCartStorage(next: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next.slice(0, 24)));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function autoSaveLookToStorage(
  entryInput: Omit<LookbookEntry, "id" | "createdAt">,
  existing: LookbookEntry[]
): void {
  if (existing.some((item) => item.resultImageUrl === entryInput.resultImageUrl)) {
    return;
  }
  const entry: LookbookEntry = {
    ...entryInput,
    id: `look-${Date.now()}`,
    createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  writeLookbookStorage([entry, ...existing]);
}

function fingerprintImage(src: string): string {
  if (!src.startsWith("data:")) return src;
  return `data:${src.length}:${src.slice(0, 120)}:${src.slice(-120)}`;
}

function buildPairKey(personSrc: string, garmentSrc: string): string {
  return `${fingerprintImage(personSrc)}||${fingerprintImage(garmentSrc)}`;
}

function saveClientTryOnCache(
  input: Omit<ClientCachedRender, "expiresAt">,
  existing: ClientCachedRender[]
): void {
  try {
    const now = Date.now();
    const entry: ClientCachedRender = {
      ...input,
      expiresAt: now + CLIENT_TRYON_TTL_MS
    };
    const valid = existing.filter((item) => item.expiresAt > now && item.pairKey !== entry.pairKey);
    const next = [entry, ...valid].slice(0, 30);
    window.localStorage.setItem(TRYON_CACHE_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function handleCardMouseMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
}

export default function StyleAIStudioPage() {
  const studioSectionRef = useRef<HTMLElement | null>(null);
  const inlinePersonInputRef = useRef<HTMLInputElement | null>(null);
  const inlineGarmentInputRef = useRef<HTMLInputElement | null>(null);
  const modelCarouselRef = useRef<HTMLDivElement | null>(null);
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const isDraggingModelsRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const didDragModelsRef = useRef(false);

  const [personImage, setPersonImage] = useState<string | null>(null);
  const [rawPersonImage, setRawPersonImage] = useState<string | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [faceBlurEnabled, setFaceBlurEnabled] = useState(false);
  const [faceBlurLoading, setFaceBlurLoading] = useState(false);
  const [faceBlurMethod, setFaceBlurMethod] = useState<"face-detector" | "portrait-region" | null>(
    null
  );
  const [exifStripped, setExifStripped] = useState(false);
  const [incognitoMode, setIncognitoMode] = useState(false);
  const [purgeNotice, setPurgeNotice] = useState(false);
  const [brokenLookbookIds, setBrokenLookbookIds] = useState<Record<string, boolean>>({});
  const [previewModel, setPreviewModel] = useState<SampleModel | null>(null);
  const [previewGarment, setPreviewGarment] = useState<GarmentItem | null>(null);
  const [idbImages, setIdbImages] = useState<Record<string, string>>({});
  const [isBrandsModalOpen, setIsBrandsModalOpen] = useState(false);
  const [compareSelectedIds, setCompareSelectedIds] = useState<string[]>([]);
  const [compareModalLooks, setCompareModalLooks] = useState<ComparableLook[] | null>(null);
  const [uploadStats, setUploadStats] = useState<ExifStripResult | null>(null);
  const [renderMetaByPair, setRenderMetaByPair] = useState<
    Record<
      string,
      { cacheSource: PrivacyPerfStats["cacheSource"]; latencyMs: number; jobId: string }
    >
  >({});

  useEffect(() => {
    void getAllCachedImagesFromIdb().then((cached) => {
      if (Object.keys(cached).length > 0) {
        setIdbImages(cached);
      }
    });
  }, []);

  const customCloset = useSyncExternalStore(
    subscribeStorage,
    getClosetSnapshot,
    () => EMPTY_CLOSET
  );
  const lookbook = useSyncExternalStore(
    subscribeStorage,
    getLookbookSnapshot,
    () => EMPTY_LOOKBOOK
  );
  const clientTryOnCache = useSyncExternalStore(
    subscribeStorage,
    getTryOnCacheSnapshot,
    () => EMPTY_TRYON_CACHE
  );
  const cart = useSyncExternalStore(subscribeStorage, getCartSnapshot, () => EMPTY_CART);

  const [selectedGarment, setSelectedGarment] = useState<GarmentItem>(CURATED_CATALOG[0]);
  const [selectedSize, setSelectedSize] = useState<GarmentSize>("M");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [justAddedToCart, setJustAddedToCart] = useState(false);
  const [activeCategory, setActiveCategory] = useState<"all" | "closet" | GarmentCategory>("all");

  // Inline quick-swap drawers inside Section 4 pairing cards
  const [openInlinePicker, setOpenInlinePicker] = useState<"model" | "garment" | null>(null);

  const [occasionTags, setOccasionTags] = useState<string[]>(["Gallery Opening"]);
  const [weatherTags, setWeatherTags] = useState<string[]>(["Cool 16°C", "Breezy Evening"]);
  const [styleVibeTags, setStyleVibeTags] = useState<string[]>(["Minimalist", "Editorial"]);

  const occasion = occasionTags.join(", ") || "Smart Casual";
  const weather = weatherTags.join(", ") || "Mild 18°C";
  const styleVibe = styleVibeTags.join(", ") || "Minimalist";

  const [stylistLoading, setStylistLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<StylistRecommendation | null>(null);
  const [isStylistExpanded, setIsStylistExpanded] = useState(true);
  const [isStylistPanelOpen, setIsStylistPanelOpen] = useState(false);

  const [tryOnLoading, setTryOnLoading] = useState(false);
  const [activeRender, setActiveRender] = useState<{
    pairKey: string;
    response: TryOnResponse;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [chainedFromRender, setChainedFromRender] = useState(false);
  const [layerBaseSnapshot, setLayerBaseSnapshot] = useState<{
    personImage: string;
    rawPersonImage: string | null;
    selectedSampleId: string | null;
    baseGarmentName: string;
  } | null>(null);
  const [photoQualityEntry, setPhotoQualityEntry] = useState<{
    src: string;
    report: PhotoQualityReport | null;
  } | null>(null);
  const [fidelityEntry, setFidelityEntry] = useState<{
    key: string;
    metrics: RenderFidelityMetrics | null;
  } | null>(null);
  const [justAutoSaved, setJustAutoSaved] = useState(false);

  const garments = [...customCloset, ...CURATED_CATALOG];

  const currentPairKey = personImage ? buildPairKey(personImage, selectedGarment.imageUrl) : null;

  const cachedForCurrentPair = currentPairKey
    ? clientTryOnCache.find((item) => item.pairKey === currentPairKey)
    : undefined;

  const verifiedShowcaseMatch: VerifiedShowcaseItem | null =
    selectedSampleId && !faceBlurEnabled
      ? VERIFIED_SHOWCASE_ITEMS.find(
          (item) =>
            item.modelId === selectedSampleId && item.garmentId === selectedGarment.id
        ) ?? null
      : null;

  const tryOnResult: TryOnResponse | null =
    currentPairKey && activeRender?.pairKey === currentPairKey
      ? activeRender.response
      : cachedForCurrentPair
      ? {
          resultImageUrl:
            idbImages[currentPairKey ?? ""] ??
            idbImages[cachedForCurrentPair.resultImageUrl] ??
            cachedForCurrentPair.resultImageUrl,
          jobId: cachedForCurrentPair.jobId,
          latencyMs: 0,
          cached: true,
          mode: "live"
        }
      : verifiedShowcaseMatch
      ? {
          resultImageUrl: verifiedShowcaseMatch.resultImageUrl,
          jobId: verifiedShowcaseMatch.jobId,
          latencyMs: 0,
          cached: true,
          mode: "live"
        }
      : null;

  const isCurrentLookSaved = Boolean(
    tryOnResult &&
      lookbook.some((entry) => entry.resultImageUrl === tryOnResult.resultImageUrl)
  );

  const selectedModelMeta = SAMPLE_MODELS.find((m) => m.id === selectedSampleId);

  const applyPrivacyMaskIfNeeded = async (sourceUrl: string, shouldBlur: boolean) => {
    if (!shouldBlur) {
      setPersonImage(sourceUrl);
      setFaceBlurMethod(null);
      return;
    }

    setFaceBlurLoading(true);
    try {
      const { maskedDataUrl, method } = await applyOnDeviceFaceBlur(sourceUrl);
      setPersonImage(maskedDataUrl);
      setFaceBlurMethod(method);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "On-device face blur could not process this photo."
      );
      setPersonImage(sourceUrl);
      setFaceBlurEnabled(false);
      setFaceBlurMethod(null);
    } finally {
      setFaceBlurLoading(false);
    }
  };

  const handleToggleFaceBlur = () => {
    const next = !faceBlurEnabled;
    setFaceBlurEnabled(next);
    setErrorMessage(null);
    if (rawPersonImage) {
      void applyPrivacyMaskIfNeeded(rawPersonImage, next);
    }
  };

  const handlePurgePrivacySession = () => {
    setPersonImage(null);
    setRawPersonImage(null);
    setSelectedSampleId(null);
    setChainedFromRender(false);
    setActiveRender(null);
    setRecommendation(null);
    setConsentConfirmed(false);
    setFaceBlurEnabled(false);
    setFaceBlurMethod(null);
    setExifStripped(false);
    setUploadStats(null);
    setRenderMetaByPair({});
    setCompareSelectedIds([]);
    setOpenInlinePicker(null);
    setErrorMessage(null);
    try {
      window.localStorage.removeItem(LOOKBOOK_STORAGE_KEY);
      window.localStorage.removeItem(TRYON_CACHE_STORAGE_KEY);
      window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
    } catch {
      // Ignore storage errors
    }
    void clearIdbImageCache();
    setIdbImages({});
    setBrokenLookbookIds({});
    setPurgeNotice(true);
    setTimeout(() => setPurgeNotice(false), 3000);
  };

  const handleSelectSampleModel = (model: SampleModel) => {
    setRawPersonImage(model.imageUrl);
    setExifStripped(false);
    setUploadStats(null);
    setSelectedSampleId(model.id);
    setConsentConfirmed(true);
    setChainedFromRender(false);
    setLayerBaseSnapshot(null);
    setOpenInlinePicker(null);
    setErrorMessage(null);
    void applyPrivacyMaskIfNeeded(model.imageUrl, faceBlurEnabled);
  };

  const handlePersonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setSelectedSampleId(null);
    setChainedFromRender(false);
    setLayerBaseSnapshot(null);
    setPhotoQualityEntry(null);
    setFidelityEntry(null);
    setOpenInlinePicker(null);
    setErrorMessage(null);

    try {
      const stats = await stripExifWithStats(file);
      setRawPersonImage(stats.cleanDataUrl);
      setUploadStats(stats);
      setExifStripped(true);
      await applyPrivacyMaskIfNeeded(stats.cleanDataUrl, faceBlurEnabled);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to process uploaded photo safely."
      );
    }
  };

  const handleSelectGarment = (item: GarmentItem) => {
    setSelectedGarment(item);
    setOpenInlinePicker(null);
    setErrorMessage(null);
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
        setOpenInlinePicker(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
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
      setIsStylistExpanded(true);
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

  const triggerAutoSaveFeedback = (resultUrl: string, basePersonUrl: string) => {
    autoSaveLookToStorage(
      {
        occasion,
        personImageUrl: basePersonUrl,
        resultImageUrl: resultUrl,
        garment: selectedGarment,
        stylistNote: recommendation?.headline
      },
      lookbook
    );
    setJustAutoSaved(true);
    window.setTimeout(() => setJustAutoSaved(false), 2600);
  };

  const handleRunTryOn = async () => {
    if (!personImage) {
      setOpenInlinePicker("model");
      setErrorMessage("Pick a 1-click sample model or upload your photo in the left slot first.");
      studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    if (!consentConfirmed) {
      setErrorMessage("Please confirm Responsible AI Consent on the left before running try-on.");
      return;
    }

    setOpenInlinePicker(null);
    if (recommendation) {
      setIsStylistExpanded(false);
    }
    const pairKey = buildPairKey(personImage, selectedGarment.imageUrl);

    if (verifiedShowcaseMatch) {
      setActiveRender({
        pairKey,
        response: {
          resultImageUrl: verifiedShowcaseMatch.resultImageUrl,
          jobId: verifiedShowcaseMatch.jobId,
          latencyMs: 0,
          cached: true,
          mode: "live"
        }
      });
      setRenderMetaByPair((prev) => ({
        ...prev,
        [pairKey]: {
          cacheSource: "showcase-static",
          latencyMs: 0,
          jobId: verifiedShowcaseMatch.jobId
        }
      }));
      studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    const existingCached = clientTryOnCache.find((item) => item.pairKey === pairKey);
    if (existingCached) {
      const resolvedUrl =
        idbImages[pairKey] ??
        idbImages[existingCached.resultImageUrl] ??
        existingCached.resultImageUrl;
      setActiveRender({
        pairKey,
        response: {
          resultImageUrl: resolvedUrl,
          jobId: existingCached.jobId,
          latencyMs: 0,
          cached: true,
          mode: "live"
        }
      });
      setRenderMetaByPair((prev) => ({
        ...prev,
        [pairKey]: {
          cacheSource: "indexeddb-hit",
          latencyMs: 0,
          jobId: existingCached.jobId
        }
      }));
      triggerAutoSaveFeedback(existingCached.resultImageUrl, personImage);
      studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    setTryOnLoading(true);
    setErrorMessage(null);
    studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });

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

      const displayResultUrl = data.resultDataUrl || data.resultImageUrl;
      setActiveRender({
        pairKey,
        response: {
          ...data,
          resultImageUrl: displayResultUrl
        }
      });
      setRenderMetaByPair((prev) => ({
        ...prev,
        [pairKey]: {
          cacheSource: data.cached ? "server-cache" : "live-api",
          latencyMs: data.latencyMs,
          jobId: data.jobId
        }
      }));

      if (data.mode === "live" && data.resultImageUrl && !incognitoMode) {
        if (data.resultDataUrl) {
          void putCachedImageToIdb(pairKey, data.resultDataUrl, CLIENT_TRYON_TTL_MS);
          void putCachedImageToIdb(data.resultImageUrl, data.resultDataUrl, CLIENT_TRYON_TTL_MS);
          setIdbImages((prev) => ({
            ...prev,
            [pairKey]: data.resultDataUrl as string,
            [data.resultImageUrl]: data.resultDataUrl as string
          }));
        }
        saveClientTryOnCache(
          {
            pairKey,
            resultImageUrl: data.resultImageUrl,
            jobId: data.jobId
          },
          clientTryOnCache
        );
        triggerAutoSaveFeedback(data.resultImageUrl, personImage);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Virtual try-on failed.");
    } finally {
      setTryOnLoading(false);
    }
  };

  const handleChainWithSuggestedPiece = (nextGarment?: GarmentItem) => {
    if (!tryOnResult?.resultImageUrl || !personImage) return;
    if (!chainedFromRender) {
      setLayerBaseSnapshot({
        personImage,
        rawPersonImage,
        selectedSampleId,
        baseGarmentName: selectedGarment.name
      });
    }
    setPersonImage(tryOnResult.resultImageUrl);
    setSelectedSampleId(null);
    setChainedFromRender(true);
    if (nextGarment) {
      setSelectedGarment(nextGarment);
    }
    setActiveRender(null);
    studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleResetLayerBase = () => {
    if (!layerBaseSnapshot) return;
    setPersonImage(layerBaseSnapshot.personImage);
    setRawPersonImage(layerBaseSnapshot.rawPersonImage);
    setSelectedSampleId(layerBaseSnapshot.selectedSampleId);
    setChainedFromRender(false);
    setLayerBaseSnapshot(null);
    setActiveRender(null);
    setErrorMessage(null);
  };

  const handleManualSaveToggle = () => {
    if (!personImage || !tryOnResult) return;
    if (isCurrentLookSaved) {
      writeLookbookStorage(
        lookbook.filter((item) => item.resultImageUrl !== tryOnResult.resultImageUrl)
      );
    } else {
      triggerAutoSaveFeedback(tryOnResult.resultImageUrl, personImage);
    }
  };

  const handleRestoreFromLookbook = (entry: LookbookEntry) => {
    setBrokenLookbookIds((prev) => {
      if (!prev[entry.id]) return prev;
      const next = { ...prev };
      delete next[entry.id];
      return next;
    });
    const resolvedResultUrl = idbImages[entry.resultImageUrl] ?? entry.resultImageUrl;
    setPersonImage(entry.personImageUrl);
    const matchingSample = SAMPLE_MODELS.find((m) => m.imageUrl === entry.personImageUrl);
    setSelectedSampleId(matchingSample?.id ?? null);
    setConsentConfirmed(true);
    setSelectedGarment(entry.garment);
    const pairKey = buildPairKey(entry.personImageUrl, entry.garment.imageUrl);
    setActiveRender({
      pairKey,
      response: {
        resultImageUrl: resolvedResultUrl,
        jobId: entry.id,
        latencyMs: 0,
        cached: true,
        mode: "live"
      }
    });
    studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handlePruneExpiredLookbookEntry = (entry: LookbookEntry) => {
    // Only auto-prune external CDN URLs that failed to load (not local data: URLs)
    if (entry.resultImageUrl.startsWith("data:") || idbImages[entry.resultImageUrl]) {
      return;
    }
    writeLookbookStorage(lookbook.filter((item) => item.id !== entry.id));
    const nextCache = clientTryOnCache.filter(
      (item) => item.resultImageUrl !== entry.resultImageUrl
    );
    if (nextCache.length !== clientTryOnCache.length) {
      try {
        window.localStorage.setItem(TRYON_CACHE_STORAGE_KEY, JSON.stringify(nextCache));
        window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
      } catch {
        // Ignore storage errors
      }
    }
  };
  const handleDeleteLookbookEntry = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    writeLookbookStorage(lookbook.filter((item) => item.id !== id));
    setCompareSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
  };

  const handleOpenVerifiedShowcase = (item: VerifiedShowcaseItem) => {
    const model = SAMPLE_MODELS.find((m) => m.id === item.modelId);
    const garment = CURATED_CATALOG.find((g) => g.id === item.garmentId);
    if (!model || !garment) return;
    setRawPersonImage(model.imageUrl);
    setPersonImage(model.imageUrl);
    setSelectedSampleId(model.id);
    setSelectedGarment(garment);
    setFaceBlurEnabled(false);
    setFaceBlurMethod(null);
    setExifStripped(false);
    setUploadStats(null);
    setConsentConfirmed(true);
    setChainedFromRender(false);
    setLayerBaseSnapshot(null);
    setOpenInlinePicker(null);
    setErrorMessage(null);
    const pairKey = buildPairKey(model.imageUrl, garment.imageUrl);
    setActiveRender({
      pairKey,
      response: {
        resultImageUrl: item.resultImageUrl,
        jobId: item.jobId,
        latencyMs: 0,
        cached: true,
        mode: "live"
      }
    });
    setRenderMetaByPair((prev) => ({
      ...prev,
      [pairKey]: {
        cacheSource: "showcase-static",
        latencyMs: 0,
        jobId: item.jobId
      }
    }));
    studioSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const currentResultUrl = tryOnResult?.resultImageUrl ?? null;
  const fidelityKey = personImage && currentResultUrl ? `${personImage}::${currentResultUrl}` : null;

  useEffect(() => {
    if (!rawPersonImage) return;
    let cancelled = false;
    void analyzePhotoQuality(rawPersonImage).then((report) => {
      if (!cancelled) setPhotoQualityEntry({ src: rawPersonImage, report });
    });
    return () => {
      cancelled = true;
    };
  }, [rawPersonImage]);

  useEffect(() => {
    if (!personImage || !currentResultUrl || !fidelityKey) return;
    let cancelled = false;
    void computeRenderFidelityMetrics(personImage, currentResultUrl).then((metrics) => {
      if (!cancelled) setFidelityEntry({ key: fidelityKey, metrics });
    });
    return () => {
      cancelled = true;
    };
  }, [personImage, currentResultUrl, fidelityKey]);

  const photoQuality =
    rawPersonImage && photoQualityEntry?.src === rawPersonImage
      ? photoQualityEntry.report
      : null;
  const fidelityMetrics =
    fidelityKey && fidelityEntry?.key === fidelityKey
      ? fidelityEntry.metrics
      : null;

  const toggleCompareSelection = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCompareSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((itemId) => itemId !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const openVerifiedComparison = () => {
    const mapped: ComparableLook[] = VERIFIED_SHOWCASE_ITEMS.map((item) => {
      const garment =
        CURATED_CATALOG.find((g) => g.id === item.garmentId) ?? CURATED_CATALOG[0];
      const { unitPrice, aiDiscountApplied } = getEffectiveGarmentPrice(garment);
      return {
        id: item.id,
        source: "verified",
        title: garment.name,
        modelLabel: item.modelName,
        occasion: item.occasion,
        imageUrl: item.resultImageUrl,
        personImageUrl: item.personImageUrl,
        garment,
        price: unitPrice,
        originalPrice: garment.price,
        aiDiscountApplied,
        metaLabel: `${(item.recordedLatencyMs / 1000).toFixed(1)}s live`,
        cacheBadge: `0ms · ${(item.recordedLatencyMs / 1000).toFixed(1)}s live`
      };
    });
    setCompareModalLooks(mapped);
  };

  const openSavedComparison = () => {
    const chosen = lookbook.filter((entry) => compareSelectedIds.includes(entry.id));
    if (chosen.length === 0) return;
    const mapped: ComparableLook[] = chosen.map((entry) => {
      const { unitPrice, aiDiscountApplied } = getEffectiveGarmentPrice(entry.garment);
      const modelMatch = SAMPLE_MODELS.find((m) => m.imageUrl === entry.personImageUrl);
      return {
        id: entry.id,
        source: "saved",
        title: entry.garment.name,
        modelLabel: modelMatch?.name ?? "Your Photo",
        occasion: entry.occasion,
        imageUrl: idbImages[entry.resultImageUrl] ?? entry.resultImageUrl,
        personImageUrl: entry.personImageUrl,
        garment: entry.garment,
        price: unitPrice,
        originalPrice: entry.garment.price,
        aiDiscountApplied,
        metaLabel: entry.createdAt,
        cacheBadge: "0ms · 14d Cache"
      };
    });
    setCompareModalLooks(mapped);
  };

  const handleOpenCompareLookInSlider = (look: ComparableLook) => {
    if (look.source === "verified") {
      const found = VERIFIED_SHOWCASE_ITEMS.find((v) => v.id === look.id);
      if (found) {
        handleOpenVerifiedShowcase(found);
        return;
      }
    }
    const foundSaved = lookbook.find((entry) => entry.id === look.id);
    if (foundSaved) {
      handleRestoreFromLookbook(foundSaved);
    }
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const getEffectiveGarmentPrice = (
    item: GarmentItem
  ): { unitPrice: number; aiDiscountApplied: boolean } => {
    const isAiPick = Boolean(
      item.price > 0 && recommendation?.selectedGarmentIds.includes(item.id)
    );
    if (!isAiPick) {
      return { unitPrice: item.price, aiDiscountApplied: false };
    }
    return {
      unitPrice: Math.round(item.price * 0.85),
      aiDiscountApplied: true
    };
  };

  const handleAddToBag = (
    garmentToAdd: GarmentItem = selectedGarment,
    sizeToAdd: GarmentSize = selectedSize,
    previewUrl?: string
  ) => {
    const lineId = `${garmentToAdd.id}-${sizeToAdd}`;
    const resolvedPreview =
      previewUrl ??
      (garmentToAdd.id === selectedGarment.id ? tryOnResult?.resultImageUrl : undefined);
    const { unitPrice, aiDiscountApplied } = getEffectiveGarmentPrice(garmentToAdd);
    const existingIndex = cart.findIndex((item) => item.id === lineId);

    if (existingIndex >= 0) {
      const updated = cart.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              quantity: item.quantity + 1,
              unitPrice,
              aiDiscountApplied,
              tryOnPreviewUrl: resolvedPreview ?? item.tryOnPreviewUrl
            }
          : item
      );
      writeCartStorage(updated);
    } else {
      const newItem: CartItem = {
        id: lineId,
        garment: garmentToAdd,
        size: sizeToAdd,
        quantity: 1,
        unitPrice,
        aiDiscountApplied,
        tryOnPreviewUrl: resolvedPreview
      };
      writeCartStorage([newItem, ...cart]);
    }

    setJustAddedToCart(true);
    window.setTimeout(() => setJustAddedToCart(false), 1800);
    setIsCartOpen(true);
  };

  const handleUpdateBagQuantity = (lineId: string, delta: number) => {
    const updated = cart
      .map((item) =>
        item.id === lineId ? { ...item, quantity: item.quantity + delta } : item
      )
      .filter((item) => item.quantity > 0);
    writeCartStorage(updated);
  };

  const handleUpdateBagSize = (lineId: string, newSize: GarmentSize) => {
    const target = cart.find((item) => item.id === lineId);
    if (!target || target.size === newSize) return;
    const newLineId = `${target.garment.id}-${newSize}`;
    const duplicate = cart.find((item) => item.id === newLineId && item.id !== lineId);
    if (duplicate) {
      const merged = cart
        .filter((item) => item.id !== lineId)
        .map((item) =>
          item.id === newLineId
            ? { ...item, quantity: item.quantity + target.quantity }
            : item
        );
      writeCartStorage(merged);
      return;
    }
    const updated = cart.map((item) =>
      item.id === lineId ? { ...item, id: newLineId, size: newSize } : item
    );
    writeCartStorage(updated);
  };

  const handleRemoveBagItem = (lineId: string) => {
    writeCartStorage(cart.filter((item) => item.id !== lineId));
  };

  const handleClearBag = () => {
    writeCartStorage([]);
  };

  const executeCopilotAction = (descriptor: CopilotActionDescriptor) => {
    switch (descriptor.kind) {
      case "select_model":
        handleSelectSampleModel(descriptor.model);
        break;
      case "confirm_consent":
        setConsentConfirmed(true);
        break;
      case "ask_stylist":
        void handleAskStylist();
        break;
      case "run_tryon":
        void handleRunTryOn();
        break;
      case "chain_piece":
        handleChainWithSuggestedPiece(descriptor.garment);
        break;
      case "select_garment":
        handleSelectGarment(descriptor.garment);
        break;
      case "add_to_bag":
        handleAddToBag();
        break;
    }
  };

  // Predictive Next-Best-Action AI Copilot State Machine
  const isCurrentPairCached = Boolean(cachedForCurrentPair);

  const buildCopilotSuggestion = (): CopilotSuggestion => {
    if (tryOnLoading) {
      return {
        stageLabel: "Tailoring Active",
        message: `Clothsy AI is mapping fabric drape, lighting, and shoulder alignment for ${selectedGarment.name}...`
      };
    }

    if (!personImage) {
      return {
        stageLabel: "Step 1 · Choose Model",
        message: `Start instantly with a consented editorial model to preview "${selectedGarment.name}", or upload your own photo.`,
        actionLabel: "Start with Maya",
        action: { kind: "select_model", model: SAMPLE_MODELS[0] },
        secondaryLabel: "Try Liam",
        secondaryAction: { kind: "select_model", model: SAMPLE_MODELS[1] }
      };
    }

    if (!consentConfirmed) {
      return {
        stageLabel: "Consent Required",
        message:
          "Confirm Responsible AI Consent for your uploaded photo so we can safely enable virtual try-on.",
        actionLabel: "Confirm Consent",
        action: { kind: "confirm_consent" }
      };
    }

    if (tryOnResult) {
      const { unitPrice: selectedUnitPrice, aiDiscountApplied: isSelectedAiDiscounted } =
        getEffectiveGarmentPrice(selectedGarment);
      const bagPriceLabel =
        selectedGarment.price > 0
          ? isSelectedAiDiscounted
            ? `$${selectedUnitPrice} · 15% OFF`
            : `$${selectedUnitPrice}`
          : "";

      // Predict next fashion move based on what the user just tried on!
      if (selectedGarment.category === "tops" && !chainedFromRender) {
        const layerPiece =
          garments.find(
            (g) =>
              g.category === "outerwear" &&
              (recommendation?.selectedGarmentIds.includes(g.id) ?? false)
          ) ??
          garments.find((g) => g.category === "outerwear") ??
          CURATED_CATALOG[0];

        return {
          stageLabel: "Smart Layering Tip",
          message: `Great base fit! Since the weather is "${weatherTags[0] ?? "Cool"}", layer "${layerPiece.name}" right over this rendered look — or add this tee to your bag.`,
          actionLabel: `Layer ${layerPiece.name.split(" ").slice(-2).join(" ")}`,
          action: { kind: "chain_piece", garment: layerPiece },
          secondaryLabel: bagPriceLabel ? `Add to Bag (${bagPriceLabel})` : "Add to Bag",
          secondaryAction: { kind: "add_to_bag" }
        };
      }

      const altRecommended = garments.find(
        (g) => g.id !== selectedGarment.id && recommendation?.selectedGarmentIds.includes(g.id)
      );
      const fallbackAlt =
        altRecommended ??
        garments.find(
          (g) => g.id !== selectedGarment.id && g.category === selectedGarment.category
        ) ??
        garments.find((g) => g.id !== selectedGarment.id);

      if (fallbackAlt) {
        return {
          stageLabel: "Fit Verified · Ready to Shop",
          message: altRecommended
            ? `Fit verified! Add "${selectedGarment.name}" to your bag${
                isSelectedAiDiscounted ? " with your 15% AI Stylist discount" : ""
              }, or compare your AI Stylist's next pick: "${fallbackAlt.name}".`
            : `Fit verified & auto-saved! Add "${selectedGarment.name}" to your bag or compare against "${fallbackAlt.name}".`,
          actionLabel: bagPriceLabel ? `Add to Bag · ${bagPriceLabel}` : "Add to Bag",
          action: { kind: "add_to_bag" },
          secondaryLabel: `Compare ${fallbackAlt.name.split(" ").slice(-2).join(" ")}`,
          secondaryAction: { kind: "select_garment", garment: fallbackAlt }
        };
      }
    }

    if (!recommendation && !stylistLoading) {
      return {
        stageLabel: "AI Stylist Suggestion",
        message: `Pair ready! Want Gemini AI Stylist to score your catalog for "${occasion}" (${weather}) before rendering, or jump straight into try-on?`,
        actionLabel: "Ask AI Stylist",
        action: { kind: "ask_stylist" },
        secondaryLabel: isCurrentPairCached ? "Instant Preview (Cached)" : "Run Try-On Now",
        secondaryAction: { kind: "run_tryon" }
      };
    }

    return {
      stageLabel: isCurrentPairCached ? "Instant Cache Ready" : "Ready to Render",
      message: isCurrentPairCached
        ? `This exact pairing (${selectedModelMeta?.name ?? "Model"} + ${selectedGarment.name}) is cached — open the comparison slider instantly with 0 credits!`
        : `Pairing locked: ${selectedModelMeta?.name ?? (chainedFromRender ? "Layered Look" : "Your Photo")} + ${selectedGarment.name}. Ready for Clothsy AI live try-on.`,
      actionLabel: isCurrentPairCached ? "Open Cached Render" : "Run Virtual Try-On",
      action: { kind: "run_tryon" }
    };
  };

  const copilot = buildCopilotSuggestion();

  // Compute progress step (1 to 4) for visual journey indicator
  const journeyStep = tryOnResult ? 4 : personImage && consentConfirmed ? (recommendation ? 3 : 2) : 1;

  const filteredGarments =
    activeCategory === "all"
      ? garments
      : activeCategory === "closet"
      ? customCloset
      : garments.filter((g) => g.category === activeCategory);

  const isReadyToPulseCta = Boolean(personImage && consentConfirmed && !tryOnResult && !tryOnLoading);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-neutral-950 text-neutral-100">
      {/* Ambient Living Background Mesh */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 overflow-hidden">
        <div className="mx-auto h-[420px] w-[760px] -translate-y-1/2 rounded-full bg-gradient-to-tr from-violet-600/20 via-fuchsia-600/15 to-indigo-500/10 blur-[120px] animate-ambient-drift" />
      </div>

      {/* Hidden inputs for inline pairing card quick-uploads */}
      <input
        ref={inlinePersonInputRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handlePersonUpload}
        className="hidden"
      />
      <input
        ref={inlineGarmentInputRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleCustomGarmentUpload}
        className="hidden"
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-neutral-800/80 bg-neutral-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/25 transition-transform duration-300 hover:scale-105 sm:h-10 sm:w-10">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="whitespace-nowrap text-sm font-semibold tracking-tight text-white sm:text-lg">
                  StyleAI Studio
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live AI Agents
                </span>
              </div>
              <p className="hidden text-xs text-neutral-400 sm:block">
                Agentic AI Stylist &amp; Clothsy Virtual Try-On
              </p>
            </div>
          </div>

          {/* Interactive 4-Step Progress Pill + Counters */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="hidden xl:flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-800/90 bg-neutral-900/75 px-3 py-1.5 text-[11px]">
              {[
                { step: 1, label: "Model" },
                { step: 2, label: "Stylist" },
                { step: 3, label: "Garment" },
                { step: 4, label: "Try-On" }
              ].map((s, idx) => {
                const active = journeyStep >= s.step;
                return (
                  <React.Fragment key={s.step}>
                    <span
                      className={`inline-flex items-center gap-1 font-medium transition-colors ${
                        active ? "text-violet-300" : "text-neutral-500"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] transition-all ${
                          active
                            ? "bg-violet-600 text-white shadow-sm shadow-violet-500/50"
                            : "bg-neutral-800 text-neutral-500"
                        }`}
                      >
                        {journeyStep > s.step ? "✓" : s.step}
                      </span>
                      {s.label}
                    </span>
                    {idx < 3 && <span className="text-neutral-700">/</span>}
                  </React.Fragment>
                );
              })}
            </div>

            {customCloset.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-xs text-neutral-300">
                <Shirt className="h-3.5 w-3.5 text-fuchsia-400" />
                My Closet: {customCloset.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => setIncognitoMode((prev) => !prev)}
              aria-label={incognitoMode ? "Zero-Trace Incognito ON" : "Incognito Mode"}
              title="Zero-Trace Incognito: renders stay in RAM only and never save to browser storage"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:py-1 ${
                incognitoMode
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200 shadow-sm shadow-emerald-500/20"
                  : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700 hover:text-white"
              }`}
            >
              <EyeOff className={`h-3.5 w-3.5 ${incognitoMode ? "text-emerald-400" : "text-neutral-400"}`} />
              <span className="hidden sm:inline">{incognitoMode ? "Zero-Trace" : "Incognito"}</span>
            </button>

            <button
              type="button"
              onClick={handlePurgePrivacySession}
              aria-label="Purge session data"
              title="Purge uploaded photos, lookbook, and local cache immediately"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:py-1 ${
                purgeNotice
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                  : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-200"
              }`}
            >
              {purgeNotice ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Purged!
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5 text-neutral-400" />
                  <span className="hidden md:inline">Purge</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsBrandsModalOpen(true)}
              aria-label="For Brands — Embed Widget and ROI Calculator"
              title="For Brands: Drop-in Embed Widget & ROI Calculator"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-800 bg-neutral-900 px-2 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-violet-500/50 hover:bg-violet-500/10 hover:text-violet-200 sm:px-3 sm:py-1"
            >
              <Store className="h-3.5 w-3.5 text-violet-400" />
              <span className="hidden md:inline">For Brands</span>
            </button>

            <span
              className={`hidden sm:inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs transition-all duration-300 ${
                justAutoSaved
                  ? "scale-105 border-emerald-500/60 bg-emerald-500/15 text-emerald-200 shadow-sm shadow-emerald-500/25"
                  : "border-neutral-800 bg-neutral-900 text-neutral-300"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 text-violet-400" />
              Lookbook: {lookbook.length}
            </span>

            <div className="relative shrink-0">
              <button
                ref={cartButtonRef}
                type="button"
                onClick={() => setIsCartOpen((prev) => !prev)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-300 sm:px-3.5 ${
                  justAddedToCart
                    ? "scale-105 border-violet-400 bg-violet-500/20 text-white shadow-md shadow-violet-500/30"
                    : totalBagCount > 0
                    ? "border-violet-500/40 bg-violet-500/15 text-violet-100 hover:border-violet-400"
                    : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700 hover:text-white"
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5 text-fuchsia-400" />
                <span>Bag: {totalBagCount}</span>
              </button>

              <CartDrawer
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                items={cart}
                onUpdateQuantity={handleUpdateBagQuantity}
                onUpdateSize={handleUpdateBagSize}
                onRemoveItem={handleRemoveBagItem}
                onClearCart={handleClearBag}
                triggerRef={cartButtonRef}
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Predictive Next-Best-Action AI Copilot Banner */}
        <div
          onMouseMove={handleCardMouseMove}
          className="spotlight-card mb-6 flex flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-950/35 via-neutral-900/85 to-fuchsia-950/25 px-4 py-3.5 shadow-lg shadow-violet-950/15 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3 sm:items-center">
            <div className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300 sm:mt-0">
              <Compass className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fuchsia-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-fuchsia-400" />
              </span>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  AI Style Copilot &middot; {copilot.stageLabel}
                </span>
              </div>
              <p className="text-xs text-neutral-200 leading-relaxed">{copilot.message}</p>
            </div>
          </div>

          {(copilot.actionLabel || copilot.secondaryLabel) && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {copilot.secondaryLabel && copilot.secondaryAction && (
                <button
                  type="button"
                  onClick={() =>
                    copilot.secondaryAction && executeCopilotAction(copilot.secondaryAction)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900/90 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:-translate-y-0.5 hover:border-violet-400 hover:text-white"
                >
                  {copilot.secondaryLabel}
                </button>
              )}
              {copilot.actionLabel && copilot.action && (
                <button
                  type="button"
                  onClick={() => copilot.action && executeCopilotAction(copilot.action)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-violet-600/25 transition hover:-translate-y-0.5 hover:opacity-95"
                >
                  <span>{copilot.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 animate-fade-slide-up">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Model/Photo + AI Stylist Agent + Compact Saved Lookbook */}
          <div className="flex flex-col gap-6 lg:col-span-4">
            {/* Step 1: Person Upload, 1-Click Sample Models & Consent */}
            <section
              onMouseMove={handleCardMouseMove}
              className="order-2 lg:order-1 spotlight-card rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 transition-colors hover:border-neutral-700/80"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                  1. Model or Your Photo
                </h2>
                <span className="shrink-0 text-xs text-neutral-400">JPEG / PNG &le; 4MB</span>
              </div>

              {/* 1-Click Sample Models Horizontal Draggable Carousel */}
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300">
                    <UserCheck className="h-3.5 w-3.5 text-violet-400" />
                    Quick-Test Models ({SAMPLE_MODELS.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        modelCarouselRef.current?.scrollBy({ left: -210, behavior: "smooth" })
                      }
                      aria-label="Scroll models left"
                      className="rounded-lg border border-neutral-800 bg-neutral-950 p-1 text-neutral-400 transition hover:border-violet-500/50 hover:text-white"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        modelCarouselRef.current?.scrollBy({ left: 210, behavior: "smooth" })
                      }
                      aria-label="Scroll models right"
                      className="rounded-lg border border-neutral-800 bg-neutral-950 p-1 text-neutral-400 transition hover:border-violet-500/50 hover:text-white"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div
                  ref={modelCarouselRef}
                  onMouseDown={(e) => {
                    const el = modelCarouselRef.current;
                    if (!el) return;
                    isDraggingModelsRef.current = true;
                    didDragModelsRef.current = false;
                    dragStartXRef.current = e.pageX - el.offsetLeft;
                    dragStartScrollRef.current = el.scrollLeft;
                  }}
                  onMouseMove={(e) => {
                    const el = modelCarouselRef.current;
                    if (!isDraggingModelsRef.current || !el) return;
                    e.preventDefault();
                    const x = e.pageX - el.offsetLeft;
                    const delta = x - dragStartXRef.current;
                    if (Math.abs(delta) > 5) {
                      didDragModelsRef.current = true;
                    }
                    el.scrollLeft = dragStartScrollRef.current - delta * 1.15;
                  }}
                  onMouseUp={() => {
                    isDraggingModelsRef.current = false;
                  }}
                  onMouseLeave={() => {
                    isDraggingModelsRef.current = false;
                  }}
                  onWheel={(e) => {
                    const el = modelCarouselRef.current;
                    if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
                    e.preventDefault();
                    el.scrollLeft += e.deltaY;
                  }}
                  className="model-carousel-scroll flex gap-2.5 overflow-x-auto pb-2 cursor-grab active:cursor-grabbing select-none"
                >
                  {SAMPLE_MODELS.map((model) => {
                    const isActive =
                      selectedSampleId === model.id && personImage === model.imageUrl;
                    return (
                      <div
                        key={model.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (didDragModelsRef.current) return;
                          handleSelectSampleModel(model);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectSampleModel(model);
                          }
                        }}
                        className={`group relative w-[82px] shrink-0 overflow-hidden rounded-xl border text-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                          isActive
                            ? "-translate-y-0.5 border-violet-500 bg-violet-500/15 shadow-md shadow-violet-500/20 ring-2 ring-violet-500/40"
                            : "border-neutral-800 bg-neutral-950/70 hover:-translate-y-0.5 hover:border-neutral-700"
                        }`}
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-950">
                          <img
                            src={model.imageUrl}
                            alt={model.name}
                            draggable={false}
                            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewModel(model);
                            }}
                            title={`Preview ${model.name}`}
                            aria-label={`Preview ${model.name}`}
                            className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-black/65 text-neutral-100 opacity-85 backdrop-blur-sm transition hover:scale-110 hover:border-violet-400 hover:bg-violet-600/90 hover:opacity-100"
                          >
                            <Maximize2 className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="px-1 py-1.5">
                          <p className="truncate text-[11px] font-medium text-neutral-200">
                            {model.name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-neutral-700 bg-neutral-950/60 p-4 text-center transition duration-200 hover:border-violet-500/60 hover:bg-neutral-950">
                <Upload className="mb-1.5 h-5 w-5 text-violet-400 transition-transform duration-200 group-hover:-translate-y-0.5" />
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
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-[11px] text-fuchsia-200 animate-fade-slide-up">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />
                  <span>
                    Multi-piece layering active: using your previous try-on render as the base photo.
                  </span>
                </div>
              )}

              {/* On-Device Privacy Shield Controls */}
              <div className="mt-3 rounded-xl border border-neutral-800/90 bg-neutral-950/75 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                    <div>
                      <p className="text-[11px] font-semibold text-neutral-100">
                        On-Device Privacy Shield
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        {faceBlurEnabled
                          ? "Local mosaic active (Clothsy AI still needs a clear face for try-on alignment)"
                          : "Local face mosaic for previews & saved screenshots (EXIF stripped pre-upload)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleFaceBlur}
                    disabled={faceBlurLoading}
                    aria-pressed={faceBlurEnabled}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                      faceBlurEnabled
                        ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200 shadow-sm shadow-emerald-500/20"
                        : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-emerald-500/40 hover:text-white"
                    }`}
                  >
                    {faceBlurLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <EyeOff className="h-3 w-3" />
                    )}
                    {faceBlurEnabled ? "Face Blurred" : "Blur Face"}
                  </button>
                </div>

                {(exifStripped || incognitoMode || faceBlurEnabled || photoQuality) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-neutral-800/80 pt-2">
                    {photoQuality && (
                      <span
                        role="status"
                        aria-live="polite"
                        title={photoQuality.detail}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
                          photoQuality.overall === "ready"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : "border-amber-500/35 bg-amber-500/10 text-amber-200"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            photoQuality.overall === "ready" ? "bg-emerald-400" : "bg-amber-400"
                          }`}
                        />
                        {photoQuality.label}
                      </span>
                    )}
                    {faceBlurEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                        <Check className="h-2.5 w-2.5" />
                        Zero-Identity Mode
                      </span>
                    )}
                    {exifStripped && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] text-teal-300">
                        <Check className="h-2.5 w-2.5" />
                        EXIF &amp; GPS Stripped
                      </span>
                    )}
                    {incognitoMode && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200">
                        <EyeOff className="h-2.5 w-2.5" />
                        RAM Only · 0 Trace
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Sleek Custom Responsible AI Consent Gate */}
              <label
                className={`mt-4 flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-all duration-200 ${
                  consentConfirmed
                    ? "border-emerald-500/40 bg-emerald-950/20 text-neutral-200 shadow-sm shadow-emerald-500/10"
                    : "border-neutral-800 bg-neutral-950/70 text-neutral-300 hover:border-violet-500/40"
                }`}
              >
                <input
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ${
                    consentConfirmed
                      ? "border-emerald-400 bg-gradient-to-br from-emerald-500 to-teal-500 text-neutral-950 shadow-md shadow-emerald-500/30 scale-105"
                      : "border-neutral-700 bg-neutral-900 text-transparent hover:border-violet-400"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
                <span className="leading-relaxed">
                  <ShieldCheck className="mr-1 -mt-0.5 inline h-3.5 w-3.5 align-middle text-emerald-400" />
                  <strong className="font-semibold text-neutral-100">
                    Responsible AI Consent:
                  </strong>{" "}
                  I confirm I have explicit consent to use this photo and it does not depict any minor.
                </span>
              </label>
            </section>

            {/* Step 2: Agentic AI Stylist (Accordion, closed by default) */}
            <section
              onMouseMove={handleCardMouseMove}
              className="order-3 lg:order-2 spotlight-card rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 transition-colors hover:border-neutral-700/80"
            >
              <button
                type="button"
                onClick={() => setIsStylistPanelOpen((prev) => !prev)}
                aria-expanded={isStylistPanelOpen}
                className="flex w-full items-center justify-between gap-2 text-left transition hover:opacity-90"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-400" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                    2. AI Stylist Agent
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-neutral-800 bg-neutral-950 px-2 py-0.5 text-[10px] text-neutral-400">
                    {occasionTags.length + weatherTags.length + styleVibeTags.length} tags
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-neutral-400 transition-transform duration-200 ${
                      isStylistPanelOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {isStylistPanelOpen && (
                <div className="mt-4 space-y-4">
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
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-950 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md disabled:opacity-60"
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
              )}

              {recommendation && (
                <div className="mt-4 overflow-hidden rounded-xl border border-violet-500/30 bg-violet-500/10 text-xs animate-fade-slide-up">
                  <button
                    type="button"
                    onClick={() => setIsStylistExpanded((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 p-3.5 text-left transition hover:bg-violet-500/10"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold text-violet-200">
                          {recommendation.headline}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/30">
                          <Tag className="h-2.5 w-2.5" />
                          15% OFF AI Picks
                        </span>
                      </div>
                      {!isStylistExpanded && (
                        <p className="mt-0.5 text-[11px] text-neutral-400">
                          {recommendation.confidenceScore}% match &middot; Click to expand stylist notes
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">
                        {recommendation.confidenceScore}%
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-violet-300 transition-transform duration-300 ${
                          isStylistExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {isStylistExpanded && (
                    <div className="space-y-2.5 border-t border-violet-500/20 px-3.5 pt-3 pb-3.5">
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
                          <strong className="text-emerald-300">
                            Buyer Confidence &amp; Return Check:
                          </strong>{" "}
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
                          {recommendation.source === "gemini"
                            ? "Gemini 2.5 Flash"
                            : "Smart Rule Engine"}
                        </span>
                        {typeof recommendation.latencyMs === "number" && (
                          <span>
                            {recommendation.latencyMs}ms {recommendation.cached ? "(Cached)" : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Instant Verified Showcase (0ms · Real Clothsy AI Renders) */}
            <section
              onMouseMove={handleCardMouseMove}
              className="order-1 lg:order-3 spotlight-card rounded-2xl border border-emerald-500/25 bg-neutral-900/60 p-4 transition-colors hover:border-emerald-500/40"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <h2 className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-neutral-200">
                      <span className="hidden sm:inline">Instant </span>Verified Showcase
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[10px] text-neutral-400">
                    Real Clothsy AI renders &middot; 0ms &middot; 0 credits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openVerifiedComparison}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-semibold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:py-1 sm:text-[10px]"
                >
                  <Columns3 className="h-3 w-3" />
                  Compare 3
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {VERIFIED_SHOWCASE_ITEMS.map((item) => {
                  const g = CURATED_CATALOG.find((c) => c.id === item.garmentId);
                  const isActive = tryOnResult?.resultImageUrl === item.resultImageUrl;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenVerifiedShowcase(item)}
                      title={`${item.modelName} + ${g?.name ?? "Look"} (${(item.recordedLatencyMs / 1000).toFixed(1)}s recorded)`}
                      className={`group relative overflow-hidden rounded-xl border bg-neutral-950 text-left transition-all duration-200 ${
                        isActive
                          ? "-translate-y-0.5 border-emerald-400 ring-2 ring-emerald-500/35"
                          : "border-neutral-800 hover:-translate-y-0.5 hover:border-emerald-500/50"
                      }`}
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden">
                        <img
                          src={item.resultImageUrl}
                          alt={`${item.modelName} wearing ${g?.name ?? "garment"}`}
                          className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                        />
                        <span className="absolute top-1 left-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 backdrop-blur-sm">
                          0ms
                        </span>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1.5 py-1">
                          <p className="truncate text-[10px] font-semibold text-white">
                            {item.modelName}
                          </p>
                          <p className="truncate text-[9px] text-neutral-300">
                            {g?.category}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact Saved Lookbook in Left Column (under AI Stylist Agent) */}
            {lookbook.length > 0 && (
              <section
                onMouseMove={handleCardMouseMove}
                className="spotlight-card rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 animate-fade-slide-up"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Bookmark className="h-3.5 w-3.5 text-violet-400" />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-200">
                      Saved Lookbook ({lookbook.length})
                    </h2>
                  </div>
                  {lookbook.length >= 2 ? (
                    <button
                      type="button"
                      onClick={openSavedComparison}
                      disabled={compareSelectedIds.length < 2}
                      title={
                        compareSelectedIds.length < 2
                          ? "Tick 2 or 3 saved looks to compare side by side"
                          : "Open side-by-side comparison"
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                        compareSelectedIds.length >= 2
                          ? "border-violet-400 bg-violet-600/20 text-violet-100 hover:bg-violet-600/35"
                          : "border-neutral-800 bg-neutral-950 text-neutral-500 cursor-not-allowed"
                      }`}
                    >
                      <Columns3 className="h-3 w-3" />
                      Compare ({compareSelectedIds.length}/3)
                    </button>
                  ) : (
                    <span className="text-[11px] text-neutral-500">Auto-saved &middot; click</span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {lookbook.map((entry) => {
                    const resolvedThumbUrl =
                      idbImages[entry.resultImageUrl] ?? entry.resultImageUrl;
                    const isCurrentlyViewing =
                      tryOnResult?.resultImageUrl === resolvedThumbUrl ||
                      tryOnResult?.resultImageUrl === entry.resultImageUrl;
                    const isExpiredImage = Boolean(brokenLookbookIds[entry.id]);
                    const isPickedForCompare = compareSelectedIds.includes(entry.id);
                    return (
                      <div
                        key={entry.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleRestoreFromLookbook(entry)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleRestoreFromLookbook(entry);
                          }
                        }}
                        title={`${entry.garment.name} (${entry.createdAt})`}
                        className={`group relative cursor-pointer overflow-hidden rounded-xl border bg-neutral-950 transition-all duration-200 ${
                          isCurrentlyViewing
                            ? "-translate-y-0.5 border-violet-500 ring-2 ring-violet-500/40"
                            : isPickedForCompare
                            ? "border-fuchsia-400 ring-2 ring-fuchsia-500/30"
                            : "border-neutral-800 hover:-translate-y-0.5 hover:border-violet-500/60"
                        }`}
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-950">
                          {isExpiredImage ? (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-[10px] text-neutral-500">
                              <Eye className="h-4 w-4 text-neutral-600" />
                              <span>24h CDN Expired</span>
                            </div>
                          ) : (
                            <img
                              src={resolvedThumbUrl}
                              alt={entry.garment.name}
                              onError={() => handlePruneExpiredLookbookEntry(entry)}
                              className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                            />
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1.5 py-1">
                            <p className="truncate text-[10px] font-medium text-neutral-100">
                              {entry.garment.name}
                            </p>
                          </div>
                          <span className="absolute bottom-6 left-1.5 hidden items-center gap-0.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[9px] text-violet-200 backdrop-blur-sm group-hover:inline-flex">
                            <Eye className="h-2.5 w-2.5" />
                            View
                          </span>
                        </div>
                        {lookbook.length >= 2 && (
                          <button
                            type="button"
                            onClick={(e) => toggleCompareSelection(entry.id, e)}
                            aria-label={`Select ${entry.garment.name} for comparison`}
                            title="Select to compare (up to 3)"
                            className={`absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-md border backdrop-blur-sm transition ${
                              isPickedForCompare
                                ? "border-fuchsia-300 bg-fuchsia-500 text-neutral-950"
                                : "border-white/25 bg-black/65 text-transparent hover:border-violet-400"
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteLookbookEntry(entry.id, e)}
                          title="Remove from Lookbook"
                          className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-neutral-300 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:bg-red-500/85 hover:text-white"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* Center/Right: Garment Catalog + Try-On Canvas */}
          <div className="flex flex-col gap-6 lg:col-span-8">
            {/* Garment Selector */}
            <section
              onMouseMove={handleCardMouseMove}
              className="order-2 lg:order-1 spotlight-card rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 transition-colors hover:border-neutral-700/80"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-violet-400" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                    3. Select Garment or My Closet
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      "all",
                      "outerwear",
                      "tailoring",
                      "tops",
                      "knitwear",
                      "streetwear",
                      "dresses",
                      "bottoms",
                      "loungewear",
                      "closet"
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-all duration-200 ${
                        activeCategory === cat
                          ? "bg-violet-600 text-white shadow-sm shadow-violet-500/30"
                          : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700/80 hover:text-white"
                      }`}
                    >
                      {cat === "closet" ? `My Closet (${customCloset.length})` : cat}
                    </button>
                  ))}

                  <label className="cursor-pointer rounded-full border border-neutral-700 bg-neutral-950 px-3 py-1 text-xs font-medium text-neutral-200 transition hover:border-violet-500 hover:text-white">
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
                  Your personal closet is empty. Click{" "}
                  <strong className="text-neutral-200">+ Add to Closet</strong> to upload and save
                  your own garments in your browser.
                </div>
              ) : (
                <div
                  className="grid max-h-[540px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3"
                  style={{ scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
                >
                  {filteredGarments.map((item) => {
                    const isSelected = selectedGarment.id === item.id;
                    const isRecommended = recommendation?.selectedGarmentIds.includes(item.id);
                    const isCustom = item.id.startsWith("custom-");
                    const { unitPrice, aiDiscountApplied } = getEffectiveGarmentPrice(item);
                    const isPairCached = Boolean(
                      personImage &&
                        clientTryOnCache.some(
                          (c) => c.pairKey === buildPairKey(personImage, item.imageUrl)
                        )
                    );
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectGarment(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectGarment(item);
                          }
                        }}
                        className={`group relative cursor-pointer overflow-hidden rounded-xl border text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                          isSelected
                            ? "-translate-y-0.5 border-violet-500 shadow-lg shadow-violet-500/15 ring-2 ring-violet-500/40"
                            : "border-neutral-800 hover:-translate-y-0.5 hover:border-neutral-700 hover:shadow-md"
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-950">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewGarment(item);
                            }}
                            title={`Preview ${item.name}`}
                            aria-label={`Preview ${item.name}`}
                            className="absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/65 text-neutral-100 opacity-85 backdrop-blur-sm transition hover:scale-110 hover:border-violet-400 hover:bg-violet-600/90 hover:opacity-100"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {isRecommended && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                            <Sparkles className="h-2.5 w-2.5" />
                            AI Pick &middot; 15% OFF
                          </span>
                        )}
                        {isPairCached && !isCustom && (
                          <span className="absolute top-2 right-2 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-neutral-950 shadow-sm">
                            Ready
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
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-medium text-white">{item.name}</p>
                            {item.price > 0 && (
                              <span className="shrink-0 text-xs font-semibold">
                                {aiDiscountApplied ? (
                                  <>
                                    <span className="mr-1 text-[10px] text-neutral-500 line-through">
                                      ${item.price}
                                    </span>
                                    <span className="text-emerald-300">${unitPrice}</span>
                                  </>
                                ) : (
                                  <span className="text-violet-300">${item.price}</span>
                                )}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <p className="truncate text-[11px] text-neutral-400">
                              {item.brand} &middot; {item.color}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToBag(item, selectedSize);
                              }}
                              title="Quick add to shopping bag"
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-neutral-700/80 bg-neutral-900 px-2 py-0.5 text-[10px] font-medium text-neutral-200 transition hover:border-violet-500 hover:bg-violet-600 hover:text-white"
                            >
                              <ShoppingBag className="h-2.5 w-2.5" />
                              + Bag
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Virtual Try-On Stage */}
            <section
              ref={studioSectionRef}
              onMouseMove={handleCardMouseMove}
              className="order-1 lg:order-2 spotlight-card rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 transition-colors hover:border-neutral-700/80"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-200">
                    4. Virtual Try-On Studio
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Pairing:{" "}
                    <span className="text-neutral-200">
                      {selectedModelMeta
                        ? selectedModelMeta.name
                        : chainedFromRender
                        ? "Layered Look"
                        : personImage
                        ? "Your Photo"
                        : "Choose Model"}
                    </span>{" "}
                    + <span className="text-violet-300">{selectedGarment.name}</span>
                  </p>
                  {chainedFromRender && layerBaseSnapshot && (
                    <div
                      className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px]"
                      role="status"
                      aria-live="polite"
                    >
                      <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-500/35 bg-fuchsia-500/10 px-2 py-0.5 font-medium text-fuchsia-200">
                        <Layers className="h-2.5 w-2.5" aria-hidden="true" />
                        Layer 1 ({layerBaseSnapshot.baseGarmentName}) &rarr; Layer 2
                      </span>
                      <button
                        type="button"
                        onClick={handleResetLayerBase}
                        className="rounded-md border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-neutral-300 transition hover:border-violet-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:px-2 sm:py-0.5"
                      >
                        Reset to Base
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {tryOnResult && tryOnResult.mode === "live" && (
                    <button
                      type="button"
                      onClick={() => handleChainWithSuggestedPiece()}
                      title="Use this rendered outfit as the base photo to layer another garment"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 px-3.5 py-2 text-xs font-medium text-fuchsia-200 transition hover:-translate-y-0.5 hover:border-fuchsia-400"
                    >
                      <Layers className="h-3.5 w-3.5 text-fuchsia-400" />
                      Layer Next Piece
                    </button>
                  )}

                  {tryOnResult && (
                    <button
                      type="button"
                      onClick={handleManualSaveToggle}
                      title={
                        isCurrentLookSaved
                          ? "Auto-saved to Lookbook (click to remove)"
                          : "Save to Lookbook"
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        isCurrentLookSaved
                          ? justAutoSaved
                            ? "animate-pulse border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-md shadow-emerald-500/20"
                            : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:border-emerald-400"
                          : "animate-pulse border-violet-500/60 bg-violet-500/15 text-violet-200 hover:border-violet-400"
                      }`}
                    >
                      {isCurrentLookSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          {justAutoSaved ? "Auto-Saved!" : "Saved"}
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5 text-violet-400" />
                          Save Look
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRunTryOn}
                    disabled={tryOnLoading}
                    className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 ${
                      isReadyToPulseCta ? "animate-cta-breath" : ""
                    }`}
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

              {errorMessage && (
                <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200 animate-fade-slide-up">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span className="leading-relaxed">{errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage(null)}
                    aria-label="Dismiss error"
                    className="rounded-md p-0.5 text-red-300/70 transition hover:bg-red-500/20 hover:text-red-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {tryOnResult && personImage ? (
                <div className="space-y-3">
                  <BeforeAfterSlider
                    beforeUrl={personImage}
                    afterUrl={tryOnResult.resultImageUrl}
                    isRendering={tryOnLoading}
                  />
                  <div className="mx-auto flex max-w-[460px] flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {tryOnResult.mode === "live"
                        ? verifiedShowcaseMatch
                          ? "Clothsy AI Verified Render"
                          : "Clothsy AI Live Render"
                        : "Demo Preview Mode (Add CLOTHSY_API_KEY in Environment Variables for live render)"}
                    </span>
                    <span>
                      Latency: {tryOnResult.latencyMs}ms{" "}
                      {tryOnResult.cached ? "(Cached · 0 credits used)" : ""}
                    </span>
                  </div>

                  {/* Fit-Verified Add to Shopping Bag Conversion Bar (immediately under slider) */}
                  {(() => {
                    const { unitPrice, aiDiscountApplied } =
                      getEffectiveGarmentPrice(selectedGarment);
                    return (
                      <div className="mx-auto flex max-w-[460px] flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-neutral-900/95 via-violet-950/25 to-neutral-900/95 p-3 shadow-lg">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-xs font-semibold text-white">
                              {selectedGarment.name}
                            </span>
                            {selectedGarment.price > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/20 px-1.5 py-0.5 text-xs font-semibold">
                                {aiDiscountApplied ? (
                                  <>
                                    <span className="text-[10px] text-neutral-400 line-through">
                                      ${selectedGarment.price}
                                    </span>
                                    <span className="text-emerald-300">${unitPrice}</span>
                                    <span className="ml-0.5 rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-300">
                                      -15% AI Pick
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-violet-200">${selectedGarment.price}</span>
                                )}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="mr-1 text-[11px] text-neutral-400">Size:</span>
                            {AVAILABLE_SIZES.map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setSelectedSize(sz)}
                                className={`h-6 min-w-[26px] rounded-md border px-1.5 text-[11px] font-semibold transition ${
                                  selectedSize === sz
                                    ? "border-violet-400 bg-violet-600 text-white"
                                    : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-700 hover:text-white"
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleAddToBag(
                              selectedGarment,
                              selectedSize,
                              tryOnResult.resultImageUrl
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-xs font-semibold text-neutral-950 shadow-md transition hover:-translate-y-0.5 hover:bg-white"
                        >
                          <ShoppingBag className="h-3.5 w-3.5 text-violet-700" />
                          <span>
                            Add to Bag
                            {selectedGarment.price > 0 ? ` · $${unitPrice}` : ""}
                          </span>
                        </button>
                      </div>
                    );
                  })()}

                  {/* Compact Toggleable Privacy Receipt & Honest AI Audit */}
                  {currentPairKey && (() => {
                    const pairMeta = renderMetaByPair[currentPairKey];
                    const cacheSource: PrivacyPerfStats["cacheSource"] = pairMeta
                      ? pairMeta.cacheSource
                      : verifiedShowcaseMatch
                      ? "showcase-static"
                      : tryOnResult.cached
                      ? "indexeddb-hit"
                      : "live-api";
                    return (
                      <PrivacyPerfReceipt
                        stats={{
                          exifStripped,
                          isUploadedPhoto: Boolean(uploadStats && !selectedSampleId),
                          originalBytes: uploadStats?.originalBytes,
                          cleanedBytes: uploadStats?.cleanedBytes,
                          savedPct: uploadStats?.savedPct,
                          latencyMs: pairMeta?.latencyMs ?? tryOnResult.latencyMs,
                          cacheSource,
                          incognitoMode,
                          jobId: pairMeta?.jobId ?? tryOnResult.jobId
                        }}
                        audit={
                          verifiedShowcaseMatch
                            ? {
                                recordedLatencyMs: verifiedShowcaseMatch.recordedLatencyMs,
                                data: verifiedShowcaseMatch.audit
                              }
                            : null
                        }
                        fidelityMetrics={fidelityMetrics}
                      />
                    );
                  })()}

                  {/* Smart Layer Next Piece Suggestions for Base Layers */}
                  {["tops", "knitwear", "loungewear"].includes(selectedGarment.category) && (
                    <div className="rounded-xl border border-fuchsia-500/25 bg-fuchsia-500/5 p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fuchsia-200">
                          <Layers className="h-3.5 w-3.5 text-fuchsia-400" />
                          Layer Next Piece (Complete the Look)
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          Uses this render as base
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {CURATED_CATALOG.filter(
                          (g) => g.category === "outerwear" || g.category === "tailoring"
                        )
                          .slice(0, 3)
                          .map((layerItem) => (
                            <button
                              key={layerItem.id}
                              type="button"
                              onClick={() => handleChainWithSuggestedPiece(layerItem)}
                              className="group flex items-center gap-2.5 rounded-lg border border-neutral-800 bg-neutral-950/75 p-1.5 text-left transition hover:border-fuchsia-500/50 hover:bg-neutral-900"
                            >
                              <img
                                src={layerItem.imageUrl}
                                alt={layerItem.name}
                                className="h-11 w-14 shrink-0 rounded-md object-cover object-top"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-medium text-neutral-100 group-hover:text-fuchsia-200">
                                  {layerItem.name}
                                </p>
                                <p className="text-[10px] text-fuchsia-300">
                                  + Layer · ${layerItem.price}
                                </p>
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-2xl border border-neutral-800/90 bg-neutral-950/70 p-6">
                  <div className="mx-auto max-w-2xl">
                    {/* Always-visible 2-Slot Pairing Canvas: [Model Slot] + [Garment Slot] */}
                    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
                      {/* Left Slot: Model / Person */}
                      <div className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/70 shadow-lg transition-all duration-300 hover:border-violet-500/60">
                        {personImage ? (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                              setOpenInlinePicker((prev) => (prev === "model" ? null : "model"))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setOpenInlinePicker((prev) =>
                                  prev === "model" ? null : "model"
                                );
                              }
                            }}
                            className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-neutral-950 animate-fade-slide-up"
                          >
                            <img
                              src={personImage}
                              alt="Selected person"
                              className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.04]"
                            />
                            <span className="absolute top-3 left-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-neutral-100 backdrop-blur-sm">
                              {selectedModelMeta
                                ? `Model · ${selectedModelMeta.name}`
                                : chainedFromRender
                                ? "Base · Layered Render"
                                : "Your Photo"}
                            </span>
                            <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-sm transition group-hover:bg-violet-600 group-hover:text-white">
                              <RefreshCw className="h-3 w-3" />
                              Swap
                            </span>
                          </div>
                        ) : (
                          <div className="flex aspect-[3/4] w-full flex-col justify-between border border-dashed border-neutral-700/80 bg-neutral-950/80 p-4">
                            <div className="text-center">
                              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-neutral-300">
                                <UserCheck className="h-3 w-3 text-violet-400" />
                                Model Slot Empty
                              </span>
                              <p className="mt-2 text-xs text-neutral-400">
                                Pick a model right here or upload your photo:
                              </p>
                            </div>

                            <div className="my-2 grid grid-cols-2 gap-2">
                              {SAMPLE_MODELS.map((model) => (
                                <button
                                  key={model.id}
                                  type="button"
                                  onClick={() => handleSelectSampleModel(model)}
                                  className="group flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/90 p-1.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-violet-500"
                                >
                                  <img
                                    src={model.imageUrl}
                                    alt={model.name}
                                    className="h-10 w-8 shrink-0 rounded-lg object-cover object-top"
                                  />
                                  <span className="truncate text-xs font-medium text-neutral-200 group-hover:text-white">
                                    {model.name}
                                  </span>
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => inlinePersonInputRef.current?.click()}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-700 bg-neutral-900/60 py-2.5 text-xs font-medium text-violet-300 transition hover:border-violet-500 hover:text-violet-200"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Upload Photo
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Center Animated Plus Connector */}
                      <div className="flex items-center justify-center">
                        <div
                          className={`relative flex h-11 w-11 items-center justify-center rounded-full border transition-all duration-300 ${
                            personImage
                              ? "border-violet-400/70 bg-gradient-to-br from-violet-600/40 to-fuchsia-600/40 text-white shadow-lg shadow-violet-500/30 animate-soft-float"
                              : "border-violet-500/30 bg-neutral-900 text-violet-300"
                          }`}
                        >
                          {personImage && (
                            <span className="pointer-events-none absolute inset-0 rounded-full border border-fuchsia-400/40 animate-ping opacity-30" />
                          )}
                          <Plus className="h-5 w-5" />
                        </div>
                      </div>

                      {/* Right Slot: Always shows Selected Garment */}
                      <div className="relative overflow-hidden rounded-2xl border border-violet-500/40 bg-neutral-900/70 shadow-lg transition-all duration-300 hover:border-violet-400">
                        <div
                          key={selectedGarment.id}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setOpenInlinePicker((prev) =>
                              prev === "garment" ? null : "garment"
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setOpenInlinePicker((prev) =>
                                prev === "garment" ? null : "garment"
                              );
                            }
                          }}
                          className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-neutral-950 animate-fade-slide-up"
                        >
                          <img
                            src={selectedGarment.imageUrl}
                            alt={selectedGarment.name}
                            className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.04]"
                          />
                          <span className="absolute top-3 left-3 rounded-full bg-violet-600/90 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                            Garment
                          </span>
                          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-sm transition group-hover:bg-violet-600 group-hover:text-white">
                            <RefreshCw className="h-3 w-3" />
                            Swap
                          </span>
                          <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3">
                            <p className="truncate text-xs font-semibold text-white">
                              {selectedGarment.name}
                            </p>
                            <p className="truncate text-[11px] text-neutral-300">
                              {selectedGarment.brand} &middot; {selectedGarment.color}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Inline Quick-Swap Popover Tray when clicking either pairing card */}
                    {openInlinePicker === "model" && (
                      <div className="mt-4 rounded-2xl border border-violet-500/30 bg-neutral-900/95 p-3.5 shadow-xl animate-fade-slide-up">
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-200">
                            Switch Model or Upload Photo
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenInlinePicker(null)}
                            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {SAMPLE_MODELS.map((model) => (
                            <button
                              key={model.id}
                              type="button"
                              onClick={() => handleSelectSampleModel(model)}
                              className={`flex items-center gap-2 rounded-xl border p-1.5 text-left transition ${
                                selectedSampleId === model.id
                                  ? "border-violet-500 bg-violet-500/15"
                                  : "border-neutral-800 bg-neutral-950 hover:border-neutral-700"
                              }`}
                            >
                              <img
                                src={model.imageUrl}
                                alt={model.name}
                                className="h-10 w-8 shrink-0 rounded-lg object-cover object-top"
                              />
                              <span className="truncate text-xs font-medium text-neutral-200">
                                {model.name}
                              </span>
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => inlinePersonInputRef.current?.click()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-700 bg-neutral-950 p-2 text-xs font-medium text-violet-300 hover:border-violet-500"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Upload
                          </button>
                        </div>
                      </div>
                    )}

                    {openInlinePicker === "garment" && (
                      <div className="mt-4 rounded-2xl border border-violet-500/30 bg-neutral-900/95 p-3.5 shadow-xl animate-fade-slide-up">
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-200">
                            Switch Garment or Add to Closet
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenInlinePicker(null)}
                            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {garments.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectGarment(item)}
                              className={`flex items-center gap-2 rounded-xl border p-1.5 text-left transition ${
                                selectedGarment.id === item.id
                                  ? "border-violet-500 bg-violet-500/15"
                                  : "border-neutral-800 bg-neutral-950 hover:border-neutral-700"
                              }`}
                            >
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="h-10 w-10 shrink-0 rounded-lg object-cover"
                              />
                              <span className="line-clamp-2 text-[11px] font-medium text-neutral-200">
                                {item.name}
                              </span>
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => inlineGarmentInputRef.current?.click()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-700 bg-neutral-950 p-2 text-xs font-medium text-violet-300 hover:border-violet-500"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Upload
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="mt-5 text-center text-xs text-neutral-400">
                      {personImage
                        ? "Click either card above to swap model/garment, or hit 'Run Virtual Try-On' to render."
                        : "Select a model inside the left card to complete your pairing."}
                    </p>
                  </div>

                  {/* Active Rendering Scrim over Pairing Preview with AI Laser Scan Beam */}
                  {tryOnLoading && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-neutral-950/75 backdrop-blur-sm">
                      <div className="pointer-events-none absolute right-0 left-0 h-16 -translate-y-1/2 bg-gradient-to-b from-transparent via-violet-500/25 to-transparent animate-laser-scan">
                        <div className="mx-auto mt-8 h-[2px] w-full bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent shadow-[0_0_16px_rgba(217,70,239,0.95)]" />
                      </div>
                      <div className="relative flex items-center gap-2.5 rounded-2xl border border-violet-500/40 bg-neutral-900/95 px-5 py-3.5 text-xs font-medium text-violet-100 shadow-2xl">
                        <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
                        <span>Clothsy AI is tailoring {selectedGarment.name}...</span>
                        <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer with B2B & Privacy Quick Links */}
      <footer className="mt-8 border-t border-neutral-800/80 bg-neutral-950/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-neutral-400 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
            <span className="font-semibold text-neutral-200">StyleAI Studio</span>
            <span className="text-neutral-700">&middot;</span>
            <span>0B Server Photo Retention &middot; EXIF Stripped Client-Side</span>
            <span className="text-neutral-700">&middot;</span>
            <span>Powered by Clothsy AI</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={openVerifiedComparison}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-[11px] font-medium text-neutral-200 transition hover:border-emerald-500/50 hover:text-emerald-200"
            >
              <Columns3 className="h-3.5 w-3.5 text-emerald-400" />
              Compare Verified Looks
            </button>
            <button
              type="button"
              onClick={() => setIsBrandsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/10 px-3 py-1.5 text-[11px] font-medium text-violet-200 transition hover:border-violet-400 hover:bg-violet-500/20"
            >
              <Store className="h-3.5 w-3.5" />
              For Brands: Embed Widget &amp; ROI
            </button>
          </div>
        </div>
      </footer>

      <BrandsModal
        isOpen={isBrandsModalOpen}
        onClose={() => setIsBrandsModalOpen(false)}
        defaultGarmentId={selectedGarment.id}
      />

      <CompareLooksModal
        isOpen={Boolean(compareModalLooks && compareModalLooks.length > 0)}
        looks={compareModalLooks ?? []}
        onClose={() => setCompareModalLooks(null)}
        onOpenInSlider={handleOpenCompareLookInSlider}
        onAddToBag={(look) => {
          handleAddToBag(look.garment, selectedSize, look.imageUrl);
          setCompareModalLooks(null);
        }}
        onRemoveSaved={(lookId) => {
          writeLookbookStorage(lookbook.filter((item) => item.id !== lookId));
          setCompareSelectedIds((prev) => prev.filter((id) => id !== lookId));
          setCompareModalLooks((prev) => {
            if (!prev) return null;
            const next = prev.filter((item) => item.id !== lookId);
            return next.length > 0 ? next : null;
          });
        }}
      />

      {/* Enlarged Model Preview Lightbox Modal with Prev/Next & Thumbnail Strip */}
      {previewModel && (() => {
        const currentIndex = SAMPLE_MODELS.findIndex((m) => m.id === previewModel.id);
        const prevModel =
          SAMPLE_MODELS[(currentIndex - 1 + SAMPLE_MODELS.length) % SAMPLE_MODELS.length];
        const nextModel = SAMPLE_MODELS[(currentIndex + 1) % SAMPLE_MODELS.length];
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-fade-slide-up"
            onClick={() => setPreviewModel(null)}
          >
            <div
              className="relative w-full max-w-md overflow-hidden rounded-2xl border border-violet-500/35 bg-neutral-950 shadow-2xl shadow-violet-950/50"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewModel(null)}
                aria-label="Close model preview"
                className="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-neutral-100 backdrop-blur-sm transition hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative aspect-[3/4] max-h-[58vh] w-full overflow-hidden bg-neutral-900">
                <img
                  src={previewModel.imageUrl}
                  alt={previewModel.name}
                  className="h-full w-full object-cover object-top"
                />
                <button
                  type="button"
                  onClick={() => setPreviewModel(prevModel)}
                  aria-label="Previous model"
                  className="absolute top-1/2 left-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-sm transition hover:border-violet-400 hover:bg-violet-600/85"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModel(nextModel)}
                  aria-label="Next model"
                  className="absolute top-1/2 right-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-sm transition hover:border-violet-400 hover:bg-violet-600/85"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-neutral-800 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {previewModel.name}{" "}
                    <span className="ml-1 text-[11px] font-normal text-neutral-500">
                      {currentIndex + 1} / {SAMPLE_MODELS.length}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-400">{previewModel.vibe}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectSampleModel(previewModel);
                    setPreviewModel(null);
                  }}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  Select Model
                </button>
              </div>

              {/* Thumbnail Strip */}
              <div className="model-carousel-scroll flex gap-2 overflow-x-auto border-t border-neutral-800/80 bg-neutral-950/90 px-3 py-2.5">
                {SAMPLE_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPreviewModel(m)}
                    title={m.name}
                    className={`h-14 w-11 shrink-0 overflow-hidden rounded-lg border transition ${
                      m.id === previewModel.id
                        ? "border-violet-400 ring-2 ring-violet-500/40"
                        : "border-neutral-800 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={m.imageUrl}
                      alt={m.name}
                      className="h-full w-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Enlarged Garment Preview Lightbox Modal (Scoped to Same Category) */}
      {previewGarment && (() => {
        const sameCategoryList = garments.filter(
          (g) => g.category === previewGarment.category
        );
        const currentIndex = sameCategoryList.findIndex((g) => g.id === previewGarment.id);
        const prevGarment =
          sameCategoryList[(currentIndex - 1 + sameCategoryList.length) % sameCategoryList.length];
        const nextGarment = sameCategoryList[(currentIndex + 1) % sameCategoryList.length];
        const { unitPrice, aiDiscountApplied } = getEffectiveGarmentPrice(previewGarment);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-fade-slide-up"
            onClick={() => setPreviewGarment(null)}
          >
            <div
              className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-violet-500/35 bg-neutral-950 shadow-2xl shadow-violet-950/50"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewGarment(null)}
                aria-label="Close garment preview"
                className="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-neutral-100 backdrop-blur-sm transition hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-900">
                <img
                  src={previewGarment.imageUrl}
                  alt={previewGarment.name}
                  className="h-full w-full object-cover object-top"
                />
                {sameCategoryList.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewGarment(prevGarment)}
                      aria-label="Previous garment"
                      className="absolute top-1/2 left-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-sm transition hover:border-violet-400 hover:bg-violet-600/85"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewGarment(nextGarment)}
                      aria-label="Next garment"
                      className="absolute top-1/2 right-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-sm transition hover:border-violet-400 hover:bg-violet-600/85"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-neutral-800 px-4 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">
                    {previewGarment.name}
                  </h3>
                  <p className="text-xs text-neutral-400">
                    {previewGarment.brand} &middot; {previewGarment.category} &middot;{" "}
                    {currentIndex + 1} / {sameCategoryList.length}
                    {previewGarment.price > 0 && (
                      <span className="ml-2 font-semibold text-violet-300">
                        {aiDiscountApplied ? `$${unitPrice} (-15%)` : `$${previewGarment.price}`}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectGarment(previewGarment);
                    setPreviewGarment(null);
                  }}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  Select Garment
                </button>
              </div>

              {/* Category-Scoped Thumbnail Strip */}
              {sameCategoryList.length > 1 && (
                <div className="model-carousel-scroll flex gap-2 overflow-x-auto border-t border-neutral-800/80 bg-neutral-950/90 px-3 py-2.5">
                  {sameCategoryList.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPreviewGarment(g)}
                      title={g.name}
                      className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border transition ${
                        g.id === previewGarment.id
                          ? "border-violet-400 ring-2 ring-violet-500/40"
                          : "border-neutral-800 opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={g.imageUrl}
                        alt={g.name}
                        className="h-full w-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
