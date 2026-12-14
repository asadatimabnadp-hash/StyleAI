"use client";

import React, { useState } from "react";
import {
  ShoppingBag,
  X,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { CartItem } from "@/types/fashion";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart
}: CartDrawerProps) {
  const [checkoutDone, setCheckoutDone] = useState(false);
  const [orderCode, setOrderCode] = useState("");

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.garment.price * item.quantity, 0);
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
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-neutral-800 bg-neutral-950 shadow-2xl animate-fade-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/30">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Your Shopping Bag</h2>
              <p className="text-[11px] text-neutral-400">
                {totalCount} {totalCount === 1 ? "piece" : "pieces"} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 transition hover:border-neutral-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {checkoutDone ? (
            <div className="flex h-full flex-col items-center justify-center text-center animate-fade-slide-up">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-white">Demo Order Confirmed!</h3>
              <p className="mt-1 text-xs text-neutral-400">
                Order Reference: <span className="font-mono text-violet-300">{orderCode}</span>
              </p>
              <div className="mt-4 max-w-xs rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
                Fit-verified via Clothsy AI Virtual Try-On — designed to slash e-commerce size &amp;
                style returns.
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 rounded-xl bg-neutral-100 px-5 py-2.5 text-xs font-semibold text-neutral-950 transition hover:bg-white"
              >
                Continue Styling
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-10 w-10 text-neutral-700" />
              <p className="text-sm font-medium text-neutral-300">Your shopping bag is empty</p>
              <p className="mt-1 max-w-xs text-xs text-neutral-500">
                Virtually try on any garment in the studio and add your favorite fit-verified pieces
                to your bag.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {tryOnVerifiedCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>
                    <strong>{tryOnVerifiedCount}</strong>{" "}
                    {tryOnVerifiedCount === 1 ? "item" : "items"} fit-verified with Clothsy AI
                    Try-On (low return risk).
                  </span>
                </div>
              )}

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3.5 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3"
                >
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
                    <img
                      src={item.tryOnPreviewUrl ?? item.garment.imageUrl}
                      alt={item.garment.name}
                      className="h-full w-full object-cover object-top"
                    />
                    {item.tryOnPreviewUrl && (
                      <span className="absolute bottom-1 left-1 rounded-md bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-950">
                        Tried On
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="line-clamp-1 text-xs font-semibold text-white">
                          {item.garment.name}
                        </p>
                        <p className="text-[11px] text-neutral-400">
                          {item.garment.brand} &middot; Size{" "}
                          <strong className="text-neutral-200">{item.size}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        title="Remove item"
                        className="rounded-lg p-1 text-neutral-500 transition hover:bg-neutral-800 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          className="text-neutral-400 hover:text-white"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[16px] text-center text-xs font-medium text-neutral-200">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          className="text-neutral-400 hover:text-white"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-xs font-semibold text-white">
                        {item.garment.price > 0
                          ? `$${(item.garment.price * item.quantity).toFixed(0)}`
                          : "Personal Closet"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {!checkoutDone && items.length > 0 && (
          <div className="border-t border-neutral-800 bg-neutral-950/95 p-5">
            <div className="mb-2 flex items-center justify-between text-xs text-neutral-400">
              <span>Shipping</span>
              <span className="text-emerald-400">Complimentary Express</span>
            </div>
            <div className="mb-4 flex items-center justify-between text-sm font-semibold text-white">
              <span>Estimated Total</span>
              <span>${subtotal.toFixed(0)}</span>
            </div>
            <button
              type="button"
              onClick={handleSimulatedCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:opacity-95"
            >
              <span>Complete Demo Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
