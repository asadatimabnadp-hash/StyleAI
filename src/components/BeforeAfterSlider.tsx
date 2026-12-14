"use client";

import React, { useEffect, useState } from "react";
import { Loader2, MoveHorizontal, Sparkles } from "lucide-react";

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  isRendering?: boolean;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Original",
  afterLabel = "Clothsy Try-On",
  isRendering = false
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [loadedAfterUrl, setLoadedAfterUrl] = useState<string | null>(null);

  // Preload afterUrl in memory so the right half never flashes black while downloading
  useEffect(() => {
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) {
        setLoadedAfterUrl(afterUrl);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        // Still allow display fallback if decode events fail
        setLoadedAfterUrl(afterUrl);
      }
    };
    img.src = afterUrl;

    return () => {
      cancelled = true;
    };
  }, [afterUrl]);

  const isAfterReady = loadedAfterUrl === afterUrl;
  const showOverlay = isRendering || !isAfterReady;

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 shadow-2xl select-none">
        {/* Base Fallback (Before Image underneath so right side is never black while decoding) */}
        <img
          src={beforeUrl}
          alt={beforeLabel}
          className="absolute inset-0 h-full w-full object-cover object-top opacity-40 blur-[2px]"
        />

        {/* After Image (Full Background, fades in smoothly once 100% decoded) */}
        <img
          src={afterUrl}
          alt={afterLabel}
          onLoad={() => setLoadedAfterUrl(afterUrl)}
          className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-300 ${
            isAfterReady ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Before Image (Clipped Left Half) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-cover object-top"
          />
        </div>

        {/* Divider Line */}
        {!showOverlay && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.85)]"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-950 shadow-lg">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>
        )}

        {/* Labels */}
        <span className="absolute top-3 left-3 rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {beforeLabel}
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-violet-600/90 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {afterLabel}
        </span>

        {/* Loading / Decoding Scrim Overlay */}
        {showOverlay && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-neutral-950/65 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 rounded-2xl border border-violet-500/40 bg-neutral-900/90 px-4 py-3 text-xs font-medium text-violet-100 shadow-xl">
              <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
              <span>
                {isRendering
                  ? "Clothsy AI is tailoring garment drape..."
                  : "Loading high-res try-on render..."}
              </span>
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
            </div>
          </div>
        )}

        {/* Interactive Range Overlay */}
        {!showOverlay && (
          <input
            type="range"
            min={0}
            max={100}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Compare original and virtual try-on"
            className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
          />
        )}
      </div>
    </div>
  );
}
