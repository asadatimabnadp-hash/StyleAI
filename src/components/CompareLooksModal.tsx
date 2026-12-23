"use client";

import React from "react";
import {
  CheckCircle2,
  Columns3,
  Eye,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X
} from "lucide-react";
import { GarmentItem } from "@/types/fashion";

export interface ComparableLook {
  id: string;
  source: "saved" | "verified";
  title: string;
  modelLabel: string;
  occasion: string;
  imageUrl: string;
  personImageUrl: string;
  garment: GarmentItem;
  price: number;
  originalPrice?: number;
  aiDiscountApplied?: boolean;
  metaLabel: string;
  cacheBadge?: string;
}

interface CompareLooksModalProps {
  isOpen: boolean;
  looks: ComparableLook[];
  onClose: () => void;
  onOpenInSlider: (look: ComparableLook) => void;
  onAddToBag: (look: ComparableLook) => void;
  onRemoveSaved?: (lookId: string) => void;
}

export function CompareLooksModal({
  isOpen,
  looks,
  onClose,
  onOpenInSlider,
  onAddToBag,
  onRemoveSaved
}: CompareLooksModalProps) {
  if (!isOpen || looks.length === 0) return null;

  const pricedLooks = looks.filter((l) => l.price > 0);
  const lowestPrice =
    pricedLooks.length >= 2 ? Math.min(...pricedLooks.map((l) => l.price)) : null;

  const colClass =
    looks.length === 1
      ? "sm:grid-cols-1 max-w-sm mx-auto"
      : looks.length === 2
      ? "sm:grid-cols-2"
      : "sm:grid-cols-3";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6 animate-fade-slide-up"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Compare Looks Side by Side"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-violet-500/35 bg-neutral-950 shadow-2xl shadow-violet-950/50"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-500/35 bg-violet-500/15 text-violet-300">
              <Columns3 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Compare Looks Side by Side ({looks.length} / 3)
              </h2>
              <p className="text-[11px] text-neutral-400">
                Evaluate silhouette, drape, pricing, and render speed before adding to bag
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 text-neutral-300 transition hover:border-neutral-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Comparison Grid (horizontal swipe on narrow mobile, equal columns on desktop) */}
        <div className="overflow-y-auto p-4 sm:p-6">
          <div
            className={`model-carousel-scroll flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:grid sm:overflow-visible sm:pb-0 ${colClass}`}
          >
            {looks.map((look) => {
              const isBestValue = lowestPrice !== null && look.price === lowestPrice;
              return (
                <article
                  key={look.id}
                  className={`flex w-[78vw] max-w-[290px] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border bg-neutral-900/70 transition sm:w-auto sm:max-w-none ${
                    isBestValue
                      ? "border-emerald-500/45 ring-1 ring-emerald-500/20"
                      : "border-neutral-800"
                  }`}
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-950">
                    <img
                      src={look.imageUrl}
                      alt={look.title}
                      className="h-full w-full object-cover object-top"
                    />
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                      {look.source === "verified" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 backdrop-blur-sm">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-medium text-neutral-200 backdrop-blur-sm">
                          Saved Look
                        </span>
                      )}
                      {look.aiDiscountApplied && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Tag className="h-2.5 w-2.5" />
                          -15% AI
                        </span>
                      )}
                    </div>
                    {isBestValue && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-neutral-950">
                        <Sparkles className="h-2.5 w-2.5" />
                        Best Value
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3">
                      <p className="truncate text-xs font-semibold text-white">{look.title}</p>
                      <p className="truncate text-[11px] text-neutral-300">
                        {look.modelLabel} &middot; {look.garment.brand}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 text-xs">
                    <dl className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-neutral-500">Price</dt>
                        <dd className="font-semibold text-white">
                          {look.price > 0 ? (
                            <>
                              {look.aiDiscountApplied && look.originalPrice && (
                                <span className="mr-1.5 text-[10px] font-normal text-neutral-500 line-through">
                                  ${look.originalPrice}
                                </span>
                              )}
                              <span className={look.aiDiscountApplied ? "text-emerald-300" : "text-violet-300"}>
                                ${look.price}
                              </span>
                            </>
                          ) : (
                            <span className="text-neutral-400">My Closet</span>
                          )}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-neutral-500">Category</dt>
                        <dd className="capitalize text-neutral-200">{look.garment.category}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-neutral-500">Occasion</dt>
                        <dd className="truncate text-neutral-200">{look.occasion}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-neutral-500">Color</dt>
                        <dd className="truncate text-neutral-300">{look.garment.color}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-neutral-800/80 pt-1.5">
                        <dt className="text-neutral-500">Render</dt>
                        <dd className="truncate font-mono text-[10px] text-emerald-300">
                          {look.cacheBadge ?? look.metaLabel}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenInSlider(look);
                          onClose();
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-neutral-700 bg-neutral-950 px-2.5 py-2 text-[11px] font-medium text-neutral-200 transition hover:border-violet-400 hover:text-white"
                      >
                        <Eye className="h-3.5 w-3.5 text-violet-400" />
                        Open Slider
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAddToBag(look);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-neutral-100 px-2.5 py-2 text-[11px] font-semibold text-neutral-950 transition hover:bg-white"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 text-violet-700" />
                        + Bag
                      </button>
                      {look.source === "saved" && onRemoveSaved && (
                        <button
                          type="button"
                          onClick={() => onRemoveSaved(look.id)}
                          aria-label={`Remove ${look.title}`}
                          title="Remove from Lookbook"
                          className="inline-flex items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950 px-2 py-2 text-neutral-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-3 text-center text-[10px] text-neutral-500 sm:hidden">
            Swipe horizontally to compare all {looks.length} looks
          </p>
        </div>
      </div>
    </div>
  );
}
