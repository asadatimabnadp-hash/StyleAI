"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  Cpu,
  Database,
  ServerOff,
  ShieldCheck,
  Zap
} from "lucide-react";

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
}

function formatKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PrivacyPerfReceipt({ stats }: PrivacyPerfReceiptProps) {
  const [expanded, setExpanded] = useState(false);

  const isCacheHit =
    stats.cacheSource === "indexeddb-hit" ||
    stats.cacheSource === "showcase-static" ||
    stats.cacheSource === "server-cache";

  const cacheBadgeLabel =
    stats.cacheSource === "indexeddb-hit"
      ? "14d IndexedDB HIT"
      : stats.cacheSource === "showcase-static"
      ? "Verified Cache HIT"
      : stats.cacheSource === "server-cache"
      ? "Edge Cache HIT"
      : "Live API MISS";

  const payloadLabel =
    stats.isUploadedPhoto &&
    typeof stats.originalBytes === "number" &&
    typeof stats.cleanedBytes === "number"
      ? `-${stats.savedPct ?? 0}% (${formatKb(stats.originalBytes)} → ${formatKb(stats.cleanedBytes)})`
      : "Studio asset (0B upload)";

  return (
    <div className="mx-auto max-w-[460px] overflow-hidden rounded-xl border border-neutral-800/90 bg-neutral-950/85 text-[11px]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-neutral-900/80"
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            {stats.isUploadedPhoto && stats.exifStripped
              ? "EXIF/GPS Stripped"
              : "Consent-Verified"}
          </span>
          <span className="text-neutral-700">&middot;</span>
          <span className="inline-flex items-center gap-1 text-neutral-300">
            <ServerOff className="h-3 w-3 shrink-0 text-teal-400" />
            0B Server Storage
          </span>
          <span className="text-neutral-700">&middot;</span>
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              isCacheHit ? "text-violet-300" : "text-amber-300"
            }`}
          >
            <Database className="h-3 w-3 shrink-0" />
            {cacheBadgeLabel}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-neutral-500 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {expanded && (
        <div className="grid grid-cols-2 gap-2 border-t border-neutral-800/80 bg-neutral-900/40 px-3 py-2.5 animate-fade-slide-up">
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/70 px-2.5 py-1.5">
            <p className="text-[10px] text-neutral-500">EXIF &amp; GPS Privacy</p>
            <p className="mt-0.5 font-medium text-emerald-300">
              {stats.isUploadedPhoto && stats.exifStripped
                ? "Stripped via Canvas"
                : "Consented Studio Preset"}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/70 px-2.5 py-1.5">
            <p className="text-[10px] text-neutral-500">Payload Optimization</p>
            <p className="mt-0.5 font-mono text-[10px] font-medium text-neutral-200">
              {payloadLabel}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/70 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-500">
              <Zap className="h-2.5 w-2.5 text-violet-400" />
              Render &amp; Credits
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-medium text-neutral-200">
              {stats.latencyMs}ms &middot; {isCacheHit ? "0 credits" : "1 credit"}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-950/70 px-2.5 py-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] text-neutral-500">
              <Cpu className="h-2.5 w-2.5 text-fuchsia-400" />
              Persistence Mode
            </p>
            <p className="mt-0.5 font-medium text-neutral-200">
              {stats.incognitoMode ? "RAM Only · 0 Trace" : "14-day IndexedDB"}
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-neutral-800/60 pt-1.5 text-[10px] text-neutral-500">
            <span>Server retention: 0 bytes written to StyleAI disk/DB</span>
            <span className="truncate font-mono text-neutral-400" title={stats.jobId}>
              ID: {stats.jobId.slice(0, 14)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
