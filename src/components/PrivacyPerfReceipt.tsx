"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  Scale,
  ServerOff,
  ShieldCheck,
  Zap
} from "lucide-react";
import { AiFidelityAudit } from "@/lib/verified-showcase";
import { RenderFidelityMetrics } from "@/lib/photo-quality";

export interface PrivacyPerfStats {
  exifStripped: boolean;
  isUploadedPhoto: boolean;
  originalBytes?: number;
  cleanedBytes?: number;
  savedPct?: number;
  latencyMs: number;
  cacheSource: "indexeddb-hit" | "showcase-static" | "server-cache" | "live-api";
  incognitoMode: boolean;
  jobId: string;
}

interface PrivacyPerfReceiptProps {
  stats: PrivacyPerfStats;
  audit?: {
    recordedLatencyMs: number;
    data: AiFidelityAudit;
  } | null;
  fidelityMetrics?: RenderFidelityMetrics | null;
}

function formatKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Compact single-row pill switcher placed right below the Add to Bag bar.
 * Both drawers start collapsed so the Try-On result stays concise, while
 * key metrics (0B Storage, cache status, kept/quirk counts, or measured verdict)
 * stay scannable and accessible.
 */
export function PrivacyPerfReceipt({
  stats,
  audit,
  fidelityMetrics
}: PrivacyPerfReceiptProps) {
  const [openPanel, setOpenPanel] = useState<"receipt" | "audit" | null>(null);

  const isCacheHit =
    stats.cacheSource === "indexeddb-hit" ||
    stats.cacheSource === "showcase-static" ||
    stats.cacheSource === "server-cache";

  const cacheShortLabel =
    stats.cacheSource === "indexeddb-hit"
      ? "14d HIT"
      : stats.cacheSource === "showcase-static"
      ? "Verified HIT"
      : stats.cacheSource === "server-cache"
      ? "Edge HIT"
      : "Live API";

  const payloadLabel =
    stats.isUploadedPhoto &&
    typeof stats.originalBytes === "number" &&
    typeof stats.cleanedBytes === "number"
      ? `-${stats.savedPct ?? 0}% (${formatKb(stats.originalBytes)} → ${formatKb(stats.cleanedBytes)})`
      : "Studio asset (0B upload)";

  const showAuditPill = Boolean(audit || fidelityMetrics);
  const toggle = (panel: "receipt" | "audit") =>
    setOpenPanel((prev) => (prev === panel ? null : panel));

  return (
    <div className="mx-auto max-w-[460px] space-y-2">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Try-on diagnostics">
        <button
          type="button"
          onClick={() => toggle("receipt")}
          aria-expanded={openPanel === "receipt"}
          aria-controls="tryon-receipt-panel"
          className={`inline-flex flex-1 min-w-[190px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
            openPanel === "receipt"
              ? "border-violet-500/50 bg-violet-500/10 text-violet-100"
              : "border-neutral-800/90 bg-neutral-950/85 text-neutral-300 hover:border-neutral-700 hover:text-white"
          }`}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="truncate">
              {stats.isUploadedPhoto && stats.exifStripped ? "EXIF Stripped" : "0B Storage"}
            </span>
            <span className="text-neutral-600" aria-hidden="true">&middot;</span>
            <span className={isCacheHit ? "text-violet-300" : "text-amber-300"}>
              {cacheShortLabel}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 shrink-0 text-neutral-500 transition-transform duration-200 ${
              openPanel === "receipt" ? "rotate-180 text-violet-300" : ""
            }`}
          />
        </button>

        {showAuditPill && (
          <button
            type="button"
            onClick={() => toggle("audit")}
            aria-expanded={openPanel === "audit"}
            aria-controls="tryon-audit-panel"
            className={`inline-flex flex-1 min-w-[175px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              openPanel === "audit"
                ? "border-amber-500/45 bg-amber-500/10 text-amber-100"
                : "border-neutral-800/90 bg-neutral-950/85 text-neutral-300 hover:border-neutral-700 hover:text-white"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Scale className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <span>AI Audit</span>
              <span className="text-neutral-600" aria-hidden="true">&middot;</span>
              {audit ? (
                <>
                  <span className="text-emerald-300">{audit.data.kept.length}&#10003;</span>
                  <span className="text-amber-300">{audit.data.quirks.length}!</span>
                </>
              ) : fidelityMetrics ? (
                <span
                  className={
                    fidelityMetrics.verdict === "Strong"
                      ? "text-emerald-300"
                      : fidelityMetrics.verdict === "Good"
                      ? "text-violet-300"
                      : "text-amber-300"
                  }
                >
                  {fidelityMetrics.verdict}
                </span>
              ) : null}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 text-neutral-500 transition-transform duration-200 ${
                openPanel === "audit" ? "rotate-180 text-amber-300" : ""
              }`}
            />
          </button>
        )}
      </div>

      {openPanel === "receipt" && (
        <div
          id="tryon-receipt-panel"
          role="region"
          aria-label="Privacy and performance receipt"
          className="grid grid-cols-2 gap-2 rounded-xl border border-neutral-800/90 bg-neutral-900/50 p-2.5 text-[11px] animate-fade-slide-up"
        >
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/75 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
              <ServerOff className="h-2.5 w-2.5 text-teal-400" aria-hidden="true" />
              EXIF &amp; Storage
            </p>
            <p className="mt-0.5 font-medium text-emerald-300">
              {stats.isUploadedPhoto && stats.exifStripped
                ? "Stripped · 0B Saved"
                : "Preset · 0B Saved"}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/75 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
              <Database className="h-2.5 w-2.5 text-violet-400" aria-hidden="true" />
              Payload Delta
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-medium text-neutral-200">
              {payloadLabel}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/75 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
              <Zap className="h-2.5 w-2.5 text-violet-400" aria-hidden="true" />
              Render &amp; Credits
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-medium text-neutral-200">
              {stats.latencyMs}ms &middot; {isCacheHit ? "0 credits" : "1 credit"}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/75 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
              <Cpu className="h-2.5 w-2.5 text-fuchsia-400" aria-hidden="true" />
              Persistence
            </p>
            <p className="mt-0.5 font-medium text-neutral-200">
              {stats.incognitoMode ? "RAM Only · 0 Trace" : "14-day IndexedDB"}
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-neutral-800/70 px-0.5 pt-1.5 text-[10px] text-neutral-400">
            <span>0 bytes written to StyleAI server disk/DB</span>
            <span className="truncate font-mono text-neutral-300" title={stats.jobId}>
              ID: {stats.jobId.slice(0, 12)}
            </span>
          </div>
        </div>
      )}

      {openPanel === "audit" && showAuditPill && (
        <div
          id="tryon-audit-panel"
          role="region"
          aria-label="Honest AI fidelity audit and measured checks"
          className="space-y-2.5 rounded-xl border border-neutral-800/90 bg-neutral-900/50 p-3 text-[11px] animate-fade-slide-up"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-neutral-100">Honest AI Fidelity Audit</span>
            <span className="font-mono text-[10px] text-neutral-400">
              {audit
                ? `Recorded ${(audit.recordedLatencyMs / 1000).toFixed(1)}s live`
                : "Client-side pixel check"}
            </span>
          </div>

          {fidelityMetrics && (
            <div className="grid grid-cols-3 gap-1.5" aria-label="Measured render consistency">
              <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/80 px-2 py-1.5 text-center">
                <p className="text-[10px] text-neutral-400">Lighting</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-emerald-300">
                  {fidelityMetrics.lightingMatchPct}%
                </p>
              </div>
              <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/80 px-2 py-1.5 text-center">
                <p className="text-[10px] text-neutral-400">Scene</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-violet-300">
                  {fidelityMetrics.sceneStabilityPct}%
                </p>
              </div>
              <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/80 px-2 py-1.5 text-center">
                <p className="text-[10px] text-neutral-400">Framing</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-neutral-100">
                  {fidelityMetrics.framingLockPct}%
                </p>
              </div>
            </div>
          )}

          {audit && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2">
                <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Preserved Accurately
                </p>
                <ul className="space-y-1 text-[10px] leading-snug text-neutral-200">
                  {audit.data.kept.map((note) => (
                    <li key={note}>&bull; {note}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2">
                <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Observed Quirks
                </p>
                <ul className="space-y-1 text-[10px] leading-snug text-neutral-200">
                  {audit.data.quirks.map((note) => (
                    <li key={note}>&bull; {note}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
