"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Lock,
  ShoppingBag,
  Sparkles
} from "lucide-react";
import { GarmentItem, GarmentSize } from "@/types/fashion";
import { SAMPLE_MODELS } from "@/lib/sample-models";
import { VERIFIED_SHOWCASE_ITEMS } from "@/lib/verified-showcase";

interface EmbedWidgetClientProps {
  garment: GarmentItem;
  theme: "dark" | "light";
}

const SIZES: GarmentSize[] = ["XS", "S", "M", "L", "XL"];

export function EmbedWidgetClient({ garment, theme }: EmbedWidgetClientProps) {
  const isLight = theme === "light";
  const [selectedSize, setSelectedSize] = useState<GarmentSize>("M");
  const [selectedModelId, setSelectedModelId] = useState<string>(SAMPLE_MODELS[0].id);
  const [showTryOn, setShowTryOn] = useState<boolean>(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const showcaseMatch = useMemo(
    () =>
      VERIFIED_SHOWCASE_ITEMS.find((item) => item.garmentId === garment.id) ?? null,
    [garment.id]
  );

  const activeModel =
    SAMPLE_MODELS.find((m) => m.id === selectedModelId) ?? SAMPLE_MODELS[0];

  const emitToParent = (type: string, extra?: Record<string, unknown>) => {
    try {
      window.parent?.postMessage(
        {
          source: "styleai-embed",
          type,
          garmentId: garment.id,
          garmentName: garment.name,
          price: garment.price,
          ...extra
        },
        "*"
      );
    } catch {
      // Ignore postMessage issues in isolated contexts
    }
  };

  const handleSizeClick = (sz: GarmentSize) => {
    setSelectedSize(sz);
    emitToParent("styleai:size-selected", { size: sz });
  };

  const handleTogglePreview = () => {
    const next = !showTryOn;
    setShowTryOn(next);
    if (next) {
      emitToParent("styleai:tryon-preview", {
        model: showcaseMatch ? showcaseMatch.modelName : activeModel.name,
        verified: Boolean(showcaseMatch)
      });
    }
  };

  const handleAddToBag = () => {
    emitToParent("styleai:add-to-bag", { size: selectedSize });
    setSentNotice(`Size ${selectedSize} sent to store cart via postMessage`);
    window.setTimeout(() => setSentNotice(null), 2600);
  };

  const previewImageUrl =
    showTryOn && showcaseMatch
      ? showcaseMatch.resultImageUrl
      : showTryOn
      ? activeModel.imageUrl
      : garment.imageUrl;

  const surface = isLight
    ? "bg-white text-neutral-900 border-neutral-200"
    : "bg-neutral-950 text-neutral-100 border-neutral-800";
  const subtle = isLight ? "text-neutral-500" : "text-neutral-400";
  const cardBg = isLight
    ? "bg-neutral-50 border-neutral-200"
    : "bg-neutral-900/70 border-neutral-800";

  return (
    <div
      className={`flex min-h-screen items-center justify-center p-2 sm:p-3 ${
        isLight ? "bg-neutral-100 text-neutral-900" : "bg-neutral-950 text-neutral-100"
      }`}
    >
      <div
        className={`flex w-full max-w-[440px] flex-col gap-2.5 rounded-2xl border p-3 shadow-xl ${surface}`}
      >
        {/* Widget Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold tracking-tight">
              StyleAI Virtual Try-On
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              showcaseMatch
                ? isLight
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : isLight
                ? "border-violet-200 bg-violet-50 text-violet-700"
                : "border-violet-500/35 bg-violet-500/10 text-violet-300"
            }`}
          >
            <CheckCircle2 className="h-2.5 w-2.5" />
            {showcaseMatch ? "Verified Preview" : "PDP Ready"}
          </span>
        </div>

        {/* Product Visual */}
        <div
          className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl border ${
            showcaseMatch ? "max-h-[285px]" : "max-h-[245px]"
          } ${cardBg}`}
        >
          <img
            src={previewImageUrl}
            alt={garment.name}
            className={`h-full w-full object-cover ${
              showTryOn ? "object-[50%_18%]" : "object-center"
            }`}
          />
          <button
            type="button"
            onClick={handleTogglePreview}
            className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg transition hover:opacity-95"
          >
            <Sparkles className="h-3 w-3" />
            {showTryOn
              ? "Show Product"
              : showcaseMatch
              ? `Try on ${showcaseMatch.modelName}`
              : "Preview Model"}
          </button>
          {showTryOn && showcaseMatch && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur-sm">
              Clothsy AI &middot; 0ms Cached
            </span>
          )}
        </div>

        {/* Quick Model Pills */}
        {!showcaseMatch && (
          <div className="flex items-center gap-1.5">
            {SAMPLE_MODELS.slice(0, 4).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedModelId(m.id);
                  setShowTryOn(true);
                  emitToParent("styleai:tryon-preview", { model: m.name, verified: false });
                }}
                className={`flex-1 rounded-lg border py-1 text-[10px] font-medium transition ${
                  selectedModelId === m.id && showTryOn
                    ? "border-violet-500 bg-violet-600 text-white"
                    : isLight
                    ? "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-violet-400"
                    : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-violet-500"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}

        {/* Product Meta & Size Selector */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{garment.name}</p>
              <p className={`text-[11px] ${subtle}`}>
                {garment.brand} &middot; {garment.color}
              </p>
            </div>
            <span
              className={`shrink-0 text-sm font-bold ${
                isLight ? "text-violet-700" : "text-violet-300"
              }`}
            >
              ${garment.price}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className={`mr-1 text-[11px] ${subtle}`}>Size</span>
            {SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleSizeClick(sz)}
                className={`h-7 flex-1 rounded-lg border text-[11px] font-semibold transition ${
                  selectedSize === sz
                    ? "border-violet-500 bg-violet-600 text-white"
                    : isLight
                    ? "border-neutral-200 bg-white text-neutral-700 hover:border-violet-400"
                    : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-600"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Action Footer */}
        <div className="space-y-1.5 pt-0.5">
          <button
            type="button"
            onClick={handleAddToBag}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
              isLight
                ? "bg-neutral-950 text-white hover:bg-neutral-800"
                : "bg-neutral-100 text-neutral-950 hover:bg-white"
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 text-violet-500" />
            Send Size {selectedSize} to Cart &middot; ${garment.price}
          </button>

          {sentNotice ? (
            <p className="text-center text-[10px] font-medium text-emerald-500">
              {sentNotice}
            </p>
          ) : (
            <p className={`flex items-center justify-center gap-1 text-[10px] ${subtle}`}>
              <Lock className="h-2.5 w-2.5" />
              EXIF stripped client-side &middot; Powered by Clothsy AI
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
