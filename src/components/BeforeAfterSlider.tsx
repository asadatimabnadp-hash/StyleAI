"use client";

import React, { useEffect, useRef, useState } from "react";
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
  const [isSweeping, setIsSweeping] = useState(false);
  const [loadedAfterUrl, setLoadedAfterUrl] = useState<string | null>(null);
  const sweptUrlRef = useRef<string | null>(null);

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

  // Gentle auto-reveal sweep when a new try-on image finishes loading
  useEffect(() => {
    if (!isAfterReady || isRendering || sweptUrlRef.current === afterUrl) {
      return;
    }
    sweptUrlRef.current = afterUrl;

    const t0 = window.setTimeout(() => {
      setIsSweeping(true);
      setPosition(24);
    }, 40);
    const t1 = window.setTimeout(() => {
      setPosition(72);
    }, 420);
    const t2 = window.setTimeout(() => {
      setPosition(50);
    }, 820);
    const t3 = window.setTimeout(() => {
      setIsSweeping(false);
    }, 1220);

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isAfterReady, isRendering, afterUrl]);

  const transitionStyle = isSweeping
    ? "clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1), left 380ms cubic-bezier(0.22, 1, 0.36, 1)"
    : undefined;

  return (
    <div className="mx-auto w-full max-w-[460px] animate-fade-slide-up">
      <div className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 shadow-2xl shadow-violet-950/25 transition hover:border-violet-500/40 select-none">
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
          style={{
            clipPath: `inset(0 ${100 - position}% 0 0)`,
            transition: transitionStyle
          }}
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
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-gradient-to-b from-violet-300 via-white to-fuchsia-300 shadow-[0_0_14px_rgba(168,85,247,0.85)]"
            style={{
              left: `${position}%`,
              transition: transitionStyle
            }}
          >
            <div className="absolute top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-violet-300/60 bg-white text-neutral-950 shadow-xl transition-transform duration-200 group-hover:scale-110">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>
        )}

        {/* Labels */}
        <span className="absolute top-3 left-3 rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {beforeLabel}
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-gradient-to-r from-violet-600/95 to-fuchsia-600/95 px-3 py-1 text-xs font-medium text-white shadow-md shadow-violet-600/20 backdrop-blur-sm">
          {afterLabel}
        </span>

        {/* Loading / Decoding Scrim Overlay with AI Laser Scan Beam */}
        {showOverlay && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-neutral-950/65 backdrop-blur-sm">
            {/* Moving AI Vision Laser Beam */}
            <div className="pointer-events-none absolute right-0 left-0 h-16 -translate-y-1/2 bg-gradient-to-b from-transparent via-violet-500/25 to-transparent animate-laser-scan">
              <div className="mx-auto mt-8 h-[2px] w-full bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent shadow-[0_0_16px_rgba(217,70,239,0.95)]" />
            </div>

            <div className="relative flex items-center gap-2.5 rounded-2xl border border-violet-500/40 bg-neutral-900/90 px-4 py-3 text-xs font-medium text-violet-100 shadow-2xl">
              <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
              <span>
                {isRendering
                  ? "Clothsy AI is tailoring garment drape..."
                  : "Decoding high-res try-on render..."}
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
            onChange={(e) => {
              setIsSweeping(false);
              setPosition(Number(e.target.value));
            }}
            aria-label="Compare original and virtual try-on"
            className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
          />
        )}
      </div>
    </div>
  );
}
