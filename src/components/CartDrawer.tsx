"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ShoppingBag,
  X,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Tag
} from "lucide-react";
import { CartItem, GarmentSize } from "@/types/fashion";

const SIZES: GarmentSize[] = ["XS", "S", "M", "L", "XL"];

interface CartPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onUpdateSize: (id: string, size: GarmentSize) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onUpdateSize,
  onRemoveItem,
  onClearCart,
  triggerRef
}: CartPopoverProps) {
  const [checkoutDone, setCheckoutDone] = useState(false);
  const [orderCode, setOrderCode] = useState("");
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef?.current && triggerRef.current.contains(target)) {
        return;
      }
      if (popoverRef.current && !popoverRef.current.contains(target)) {
        setCheckoutDone(false);
        onClose();
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCheckoutDone(false);
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + (item.unitPrice ?? item.garment.price) * item.quantity,
    0
  );
  const originalSubtotal = items.reduce(
    (sum, item) => sum + item.garment.price * item.quantity,
    0
  );
  const totalSavings = Math.max(0, originalSubtotal - subtotal);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const tryOnVerifiedCount = items.filter((item) => Boolean(item.tryOnPreviewUrl)).length;

  const handleSimulatedCheckout = () => {
    const randomCode = `SAI-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderCode(randomCode);
    setCheckoutDone(true);
    onClearCart();
  };

  const handleClose = () => {
    setCheckoutDone(false);
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      className="absolute top-full right-0 z-50 mt-2.5 w-[min(350px,calc(100vw-24px))] sm:w-[390px] overflow-hidden rounded-2xl border border-violet-500/35 bg-neutral-950/95 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),0_0_28px_-6px_rgba(139,92,246,0.3)] backdrop-blur-xl animate-fade-slide-up"
    >
      {/* Top Glow Bar */}
      <div className="h-0.5 w-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-emerald-400" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-800/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
            <ShoppingBag className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-white">Shopping Bag</h3>
            <p className="text-[10px] text-neutral-400">
              {totalCount} {totalCount === 1 ? "piece" : "pieces"} in bag
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-lg p-1 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="max-h-[340px] overflow-y-auto p-3.5">
        {checkoutDone ? (
          <div className="py-5 text-center animate-fade-slide-up">
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="text-sm font-semibold text-white">Demo Order Confirmed!</h4>
            <p className="mt-0.5 text-[11px] text-neutral-400">
              Order ID: <span className="font-mono text-violet-300">{orderCode}</span>
            </p>
            <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-400" />
              Fit-verified via Clothsy AI Try-On.
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="mt-4 rounded-xl bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-white"
            >
              Continue Styling
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center">
            <ShoppingBag className="mx-auto mb-2 h-8 w-8 text-neutral-700" />
            <p className="text-xs font-medium text-neutral-300">Your bag is empty</p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Try on an AI Stylist pick to unlock 15% off and add it right here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {tryOnVerifiedCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                <Sparkles className="h-3 w-3 shrink-0 text-emerald-400" />
                <span>
                  <strong>{tryOnVerifiedCount}</strong> fit-verified via Clothsy AI
                </span>
              </div>
            )}

            {items.map((item) => {
              const unit = item.unitPrice ?? item.garment.price;
              return (
                <div
                  key={item.id}
                  className="flex gap-3 rounded-xl border border-neutral-800/90 bg-neutral-900/75 p-2.5"
                >
                  <div className="relative h-18 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950">
                    <img
                      src={item.tryOnPreviewUrl ?? item.garment.imageUrl}
                      alt={item.garment.name}
                      className="h-full w-full object-cover object-top"
                    />
                    {item.tryOnPreviewUrl && (
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-emerald-500/95 px-1 py-0.5 text-[8px] font-bold text-neutral-950">
                        Tried On
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.garment.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-neutral-400">
                          <label className="inline-flex items-center gap-1">
                            <span>Size</span>
                            <select
                              aria-label={`Size for ${item.garment.name}`}
                              value={item.size}
                              onChange={(e) => onUpdateSize(item.id, e.target.value as GarmentSize)}
                              className="rounded border border-neutral-700 bg-neutral-950 px-1 py-0.5 text-[10px] font-medium text-neutral-200 focus:border-violet-500 focus:outline-none"
                            >
                              {SIZES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </label>
                          {item.aiDiscountApplied && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 border border-emerald-500/30">
                              <Tag className="h-2.5 w-2.5" />
                              AI Pick -15%
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        title="Remove"
                        className="rounded p-1 text-neutral-500 transition hover:bg-neutral-800 hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-950 px-1.5 py-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          className="text-neutral-400 hover:text-white"
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="min-w-[14px] text-center text-[11px] font-medium text-neutral-200">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          className="text-neutral-400 hover:text-white"
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        {item.aiDiscountApplied && item.garment.price > unit && (
                          <span className="mr-1.5 text-[10px] text-neutral-500 line-through">
                            ${(item.garment.price * item.quantity).toFixed(0)}
                          </span>
                        )}
                        <span className="text-xs font-semibold text-white">
                          {unit > 0 ? `$${(unit * item.quantity).toFixed(0)}` : "Closet"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      {!checkoutDone && items.length > 0 && (
        <div className="border-t border-neutral-800/90 bg-neutral-900/70 p-3.5">
          {totalSavings > 0 && (
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-emerald-300">
              <span className="inline-flex items-center gap-1">
                <Tag className="h-3 w-3" />
                AI Stylist Pick Savings (15%)
              </span>
              <span>-${totalSavings.toFixed(0)}</span>
            </div>
          )}
          <div className="mb-3 flex items-center justify-between text-xs font-semibold text-white">
            <span>Total</span>
            <span>${subtotal.toFixed(0)}</span>
          </div>
          <button
            type="button"
            onClick={handleSimulatedCheckout}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:opacity-95"
          >
            <span>Checkout Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
