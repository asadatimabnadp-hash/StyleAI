"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Leaf,
  PackageMinus,
  Store,
  Terminal,
  TrendingUp,
  X
} from "lucide-react";
import { CURATED_CATALOG } from "@/lib/catalog";
import { VERIFIED_SHOWCASE_ITEMS } from "@/lib/verified-showcase";
import {
  ROI_PRESETS,
  RoiInputs,
  calculateRoiMetrics,
  formatUsd
} from "@/lib/roi-benchmarks";

interface BrandsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultGarmentId?: string;
}

interface WidgetEventLog {
  id: string;
  time: string;
  type: string;
  summary: string;
}

export function BrandsModal({ isOpen, onClose, defaultGarmentId }: BrandsModalProps) {
  const [activeTab, setActiveTab] = useState<"roi" | "embed">("roi");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("midmarket");
  const [roiInputs, setRoiInputs] = useState<RoiInputs>(ROI_PRESETS[1].inputs);

  const [embedGarmentId, setEmbedGarmentId] = useState<string>(
    defaultGarmentId &&
      VERIFIED_SHOWCASE_ITEMS.some((v) => v.garmentId === defaultGarmentId)
      ? defaultGarmentId
      : VERIFIED_SHOWCASE_ITEMS[0].garmentId
  );
  const [embedTheme, setEmbedTheme] = useState<"dark" | "light">("dark");
  const [copiedKey, setCopiedKey] = useState<"script" | "iframe" | null>(null);
  const [eventLogs, setEventLogs] = useState<WidgetEventLog[]>([]);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://style-ai-beige.vercel.app"
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== "object") return;
      const payload = event.data as {
        source?: string;
        type?: string;
        garmentName?: string;
        size?: string;
        price?: number;
      };
      if (payload.source !== "styleai-embed") return;
      const summary =
        payload.type === "styleai:add-to-bag"
          ? `Add to Bag → ${payload.garmentName ?? "Garment"} · Size ${payload.size ?? "M"} ($${payload.price ?? 0})`
          : payload.type === "styleai:size-selected"
          ? `Size changed → ${payload.size ?? "M"}`
          : payload.type === "styleai:tryon-preview"
          ? `Preview opened → ${payload.garmentName ?? "Garment"}`
          : payload.type ?? "event";
      setEventLogs((prev) =>
        [
          {
            id: `${Date.now()}-${Math.random()}`,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            type: payload.type ?? "event",
            summary
          },
          ...prev
        ].slice(0, 6)
      );
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const metrics = calculateRoiMetrics(roiInputs);
  const embedPath = `/embed?garment=${encodeURIComponent(embedGarmentId)}&theme=${embedTheme}`;
  const fullEmbedUrl = `${origin}${embedPath}`;

  const iframeSnippet = `<iframe\n  src="${fullEmbedUrl}"\n  title="StyleAI Virtual Try-On"\n  width="100%"\n  height="540"\n  style="border:0;border-radius:16px;overflow:hidden;"\n  loading="lazy"\n  allow="clipboard-write"\n></iframe>`;

  const scriptSnippet = `<div data-styleai-garment="${embedGarmentId}" data-styleai-theme="${embedTheme}"></div>\n<script src="${origin}/embed.js" async></script>\n<script>\n  window.addEventListener("message", (e) => {\n    if (e.data?.source === "styleai-embed" && e.data.type === "styleai:add-to-bag") {\n      // Forward size & SKU directly to Shopify / WooCommerce cart\n      console.log("StyleAI cart handoff:", e.data);\n    }\n  });\n</script>`;

  const handleCopy = async (kind: "script" | "iframe", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const updateInput = (field: keyof RoiInputs, value: number) => {
    setSelectedPresetId("custom");
    setRoiInputs((prev) => ({ ...prev, [field]: value }));
  };

  const currentBarWidth = 100;
  const projectedBarWidth =
    roiInputs.returnRatePct > 0
      ? Math.max(8, Math.round((metrics.projectedReturnRatePct / roiInputs.returnRatePct) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6 animate-fade-slide-up"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="For Brands — Embed Widget and ROI Calculator"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-violet-500/35 bg-neutral-950 shadow-2xl shadow-violet-950/50"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-500/35 bg-gradient-to-br from-violet-600/30 to-fuchsia-600/20 text-violet-200">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                StyleAI for Brands &amp; Retailers
              </h2>
              <p className="text-[11px] text-neutral-400">
                Drop-in Shopify / WooCommerce try-on widget &amp; return-reduction ROI simulator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-neutral-800 bg-neutral-900/90 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("roi")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                  activeTab === "roi"
                    ? "bg-violet-600 text-white shadow-sm"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                ROI Calculator
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("embed")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                  activeTab === "embed"
                    ? "bg-violet-600 text-white shadow-sm"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Embed Widget
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close For Brands modal"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 text-neutral-300 transition hover:border-neutral-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-6">
          {activeTab === "roi" ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Sliders & Presets */}
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Store Profile Presets
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ROI_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPresetId(preset.id);
                          setRoiInputs(preset.inputs);
                        }}
                        className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                          selectedPresetId === preset.id
                            ? "border-violet-400 bg-violet-600/20 text-violet-100"
                            : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700 hover:text-white"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3.5 rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4">
                  <SliderControl
                    label="Monthly Orders"
                    valueDisplay={roiInputs.monthlyOrders.toLocaleString()}
                    min={200}
                    max={50000}
                    step={200}
                    value={roiInputs.monthlyOrders}
                    onChange={(v) => updateInput("monthlyOrders", v)}
                  />
                  <SliderControl
                    label="Average Order Value (AOV)"
                    valueDisplay={formatUsd(roiInputs.averageOrderValue)}
                    min={35}
                    max={500}
                    step={5}
                    value={roiInputs.averageOrderValue}
                    onChange={(v) => updateInput("averageOrderValue", v)}
                  />
                  <SliderControl
                    label="Current Return Rate"
                    valueDisplay={`${roiInputs.returnRatePct}%`}
                    min={10}
                    max={50}
                    step={1}
                    value={roiInputs.returnRatePct}
                    onChange={(v) => updateInput("returnRatePct", v)}
                  />
                  <SliderControl
                    label="Try-On Return Reduction"
                    valueDisplay={`${roiInputs.expectedReductionPct}%`}
                    min={5}
                    max={35}
                    step={1}
                    value={roiInputs.expectedReductionPct}
                    onChange={(v) => updateInput("expectedReductionPct", v)}
                  />
                  <SliderControl
                    label="Reverse Logistics Cost / Return"
                    valueDisplay={formatUsd(roiInputs.returnHandlingCost)}
                    min={5}
                    max={35}
                    step={1}
                    value={roiInputs.returnHandlingCost}
                    onChange={(v) => updateInput("returnHandlingCost", v)}
                  />
                </div>
              </div>

              {/* Right: Impact Metrics & Visual Bar */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                <div className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-violet-950/40 via-neutral-900/90 to-fuchsia-950/25 p-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <TrendingUp className="h-3 w-3" />
                    Projected Annual Net Impact
                  </span>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {formatUsd(metrics.annualTotalSaved)}
                    <span className="ml-2 text-sm font-normal text-neutral-400">/ year</span>
                  </p>
                  <p className="mt-1 text-xs text-neutral-300">
                    {formatUsd(metrics.monthlyTotalSaved)}/mo total (
                    <span className="text-violet-300">
                      {formatUsd(metrics.monthlyRevenueRetained)} retained revenue
                    </span>{" "}
                    +{" "}
                    <span className="text-emerald-300">
                      {formatUsd(metrics.monthlyHandlingSaved)} shipping/handling saved
                    </span>
                    )
                  </p>

                  {/* Before vs After Return Rate Bar */}
                  <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="text-neutral-400">Baseline Return Rate</span>
                        <span className="font-mono font-medium text-neutral-200">
                          {roiInputs.returnRatePct}% ({metrics.currentMonthlyReturns.toLocaleString()} / mo)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-neutral-500 transition-all duration-300"
                          style={{ width: `${currentBarWidth}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="text-emerald-300">Projected with StyleAI + Clothsy</span>
                        <span className="font-mono font-semibold text-emerald-300">
                          {metrics.projectedReturnRatePct}% ({metrics.projectedMonthlyReturns.toLocaleString()} / mo)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                          style={{ width: `${projectedBarWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
                    <div className="flex items-center gap-2 text-xs text-neutral-400">
                      <PackageMinus className="h-4 w-4 text-violet-400" />
                      Returns Avoided / Month
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-white">
                      {metrics.returnsAvoidedMonthly.toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {(metrics.returnsAvoidedMonthly * 12).toLocaleString()} parcels / year
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
                    <div className="flex items-center gap-2 text-xs text-neutral-400">
                      <Leaf className="h-4 w-4 text-emerald-400" />
                      Est. Round-Trip CO₂e Avoided
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-emerald-300">
                      {metrics.co2AvoidedTonsAnnual} t
                      <span className="ml-1 text-xs font-normal text-neutral-400">/ yr</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      ~{metrics.co2AvoidedKgMonthly.toLocaleString()} kg CO₂e / month
                    </p>
                  </div>
                </div>

                <p className="rounded-xl border border-neutral-800/80 bg-neutral-900/40 px-3.5 py-2.5 text-[10px] leading-relaxed text-neutral-400">
                  <strong className="text-neutral-300">Illustrative Estimate:</strong> Calculations
                  apply your slider assumptions linearly (
                  <code className="font-mono text-neutral-300">
                    avoided = orders × returnRate × reduction
                  </code>
                  ) with a conservative <code className="font-mono text-neutral-300">1.8 kg CO₂e</code>{" "}
                  per avoided apparel round-trip return. Actual store impact varies by category,
                  sizing accuracy, and shopper adoption.
                </p>

                <button
                  type="button"
                  onClick={() => setActiveTab("embed")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-xs font-semibold text-neutral-950 transition hover:bg-white"
                >
                  <Code2 className="h-4 w-4 text-violet-700" />
                  Preview Drop-In Storefront Widget &amp; Copy Snippet
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Live Embedded Widget Preview */}
              <div className="space-y-3 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-200">
                    Live Merchant PDP Preview
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setEmbedTheme("dark")}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          embedTheme === "dark"
                            ? "bg-violet-600 text-white"
                            : "text-neutral-400 hover:text-white"
                        }`}
                      >
                        Dark
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmbedTheme("light")}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          embedTheme === "light"
                            ? "bg-white text-neutral-950"
                            : "text-neutral-400 hover:text-white"
                        }`}
                      >
                        Light
                      </button>
                    </div>
                    <a
                      href={embedPath}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-[11px] text-neutral-300 transition hover:border-violet-400 hover:text-white"
                    >
                      Open /embed
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <select
                  value={embedGarmentId}
                  onChange={(e) => setEmbedGarmentId(e.target.value)}
                  aria-label="Select garment for embedded widget preview"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-neutral-100 focus:border-violet-500 focus:outline-none"
                >
                  {[
                    ...CURATED_CATALOG.filter((item) =>
                      VERIFIED_SHOWCASE_ITEMS.some((v) => v.garmentId === item.id)
                    ),
                    ...CURATED_CATALOG.filter(
                      (item) => !VERIFIED_SHOWCASE_ITEMS.some((v) => v.garmentId === item.id)
                    ).slice(0, 12)
                  ].map((item) => {
                    const isVerified = VERIFIED_SHOWCASE_ITEMS.some(
                      (v) => v.garmentId === item.id
                    );
                    return (
                      <option key={item.id} value={item.id}>
                        {isVerified ? "★ [Verified Try-On] " : ""}
                        {item.name} — {item.brand} (${item.price})
                      </option>
                    );
                  })}
                </select>

                <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/50">
                  <iframe
                    key={embedPath}
                    src={embedPath}
                    title="StyleAI Embed Widget Live Preview"
                    className="h-[520px] w-full border-0"
                  />
                </div>
              </div>

              {/* Right: Code Snippets & Live postMessage Log */}
              <div className="space-y-4 lg:col-span-6">
                <SnippetCard
                  title="Option 1 · 2-Line Script Integration"
                  code={scriptSnippet}
                  copied={copiedKey === "script"}
                  onCopy={() => void handleCopy("script", scriptSnippet)}
                />
                <SnippetCard
                  title="Option 2 · Standalone Iframe Embed"
                  code={iframeSnippet}
                  copied={copiedKey === "iframe"}
                  onCopy={() => void handleCopy("iframe", iframeSnippet)}
                />

                {/* Live postMessage Event Inspector */}
                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-200">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      Live <code className="font-mono text-[11px] text-emerald-300">postMessage</code>{" "}
                      Event Log
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      Interact with preview to emit events
                    </span>
                  </div>
                  {eventLogs.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-neutral-800 bg-neutral-950/60 px-3 py-3 text-[11px] text-neutral-500">
                      Click a size or <strong className="text-neutral-300">Send Size to Cart</strong>{" "}
                      inside the live preview on the left to inspect real storefront cart-handoff
                      events.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {eventLogs.map((ev) => (
                        <li
                          key={ev.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-1.5 font-mono text-[10px]"
                        >
                          <span className="truncate text-emerald-200">{ev.summary}</span>
                          <span className="shrink-0 text-neutral-500">{ev.time}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface SliderControlProps {
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

function SliderControl({
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  onChange
}: SliderControlProps) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-neutral-300">{label}</span>
        <span className="font-mono font-semibold text-violet-300">{valueDisplay}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-neutral-800 accent-violet-500"
      />
    </label>
  );
}

interface SnippetCardProps {
  title: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}

function SnippetCard({ title, code, copied, onCopy }: SnippetCardProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <div className="flex items-center justify-between border-b border-neutral-800/80 px-3.5 py-2">
        <span className="text-xs font-semibold text-neutral-200">{title}</span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-[11px] font-medium text-neutral-200 transition hover:border-violet-400 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto bg-neutral-950 p-3 font-mono text-[10px] leading-relaxed text-neutral-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}
