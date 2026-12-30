export interface PhotoQualityReport {
  overall: "ready" | "warn";
  label: string;
  detail: string;
  width: number;
  height: number;
  aspectRatio: number;
  brightness: number;
  sharpness: number;
}

export interface RenderFidelityMetrics {
  lightingMatchPct: number;
  sceneStabilityPct: number;
  framingLockPct: number;
  verdict: "Strong" | "Good" | "Review";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for analysis."));
    img.src = src;
  });
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Deterministic client-side pre-flight check (0 server calls, 0 API credits).
 * Evaluates resolution, exposure, framing ratio, and a downsampled Laplacian
 * variance sharpness proxy before running a virtual try-on.
 */
export async function analyzePhotoQuality(src: string): Promise<PhotoQualityReport | null> {
  if (typeof window === "undefined" || !src) return null;
  try {
    const img = await loadImage(src);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    const aspectRatio = width / height;
    const sampleW = 160;
    const sampleH = Math.max(80, Math.min(240, Math.round((height / width) * sampleW)));
    const canvas = document.createElement("canvas");
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

    const gray = new Float32Array(sampleW * sampleH);
    let lumaSum = 0;
    for (let i = 0; i < sampleW * sampleH; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i] = l;
      lumaSum += l;
    }
    const brightness = lumaSum / (sampleW * sampleH);

    // 4-neighbor discrete Laplacian variance as a fast sharpness proxy
    let lapSum = 0;
    let lapSqSum = 0;
    let count = 0;
    for (let y = 1; y < sampleH - 1; y++) {
      for (let x = 1; x < sampleW - 1; x++) {
        const idx = y * sampleW + x;
        const lap =
          4 * gray[idx] -
          gray[idx - 1] -
          gray[idx + 1] -
          gray[idx - sampleW] -
          gray[idx + sampleW];
        lapSum += lap;
        lapSqSum += lap * lap;
        count++;
      }
    }
    const lapMean = count > 0 ? lapSum / count : 0;
    const sharpness = count > 0 ? lapSqSum / count - lapMean * lapMean : 0;

    if (width < 420 || height < 520) {
      return {
        overall: "warn",
        label: "Low Resolution",
        detail: `${width}×${height}px — a taller, sharper photo improves garment drape.`,
        width,
        height,
        aspectRatio,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness)
      };
    }
    if (brightness < 65) {
      return {
        overall: "warn",
        label: "Low Light",
        detail: "Slightly dim exposure — soft front lighting produces cleaner results.",
        width,
        height,
        aspectRatio,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness)
      };
    }
    if (brightness > 235) {
      return {
        overall: "warn",
        label: "Overexposed",
        detail: "Highlights look very bright — avoid direct backlight or harsh flash.",
        width,
        height,
        aspectRatio,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness)
      };
    }
    if (sharpness < 110) {
      return {
        overall: "warn",
        label: "Soft Focus",
        detail: "Image looks slightly soft — a crisper photo preserves lapels & seams.",
        width,
        height,
        aspectRatio,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness)
      };
    }
    if (aspectRatio > 1.35) {
      return {
        overall: "warn",
        label: "Wide Crop",
        detail: "Portrait framing (3:4 or 4:5) aligns best with virtual try-on.",
        width,
        height,
        aspectRatio,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness)
      };
    }

    return {
      overall: "ready",
      label: "Photo Ready",
      detail: `${width}×${height}px · balanced lighting and crisp focus.`,
      width,
      height,
      aspectRatio,
      brightness: Math.round(brightness),
      sharpness: Math.round(sharpness)
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic client-side pixel comparison between the original portrait and
 * the rendered try-on output (0 server calls, 0 credits). Focuses on outer
 * background borders so garment color changes do not penalize the score.
 */
export async function computeRenderFidelityMetrics(
  beforeSrc: string,
  afterSrc: string
): Promise<RenderFidelityMetrics | null> {
  if (typeof window === "undefined" || !beforeSrc || !afterSrc) return null;
  try {
    const [beforeImg, afterImg] = await Promise.all([
      loadImage(beforeSrc),
      loadImage(afterSrc)
    ]);
    const bw = beforeImg.naturalWidth || beforeImg.width;
    const bh = beforeImg.naturalHeight || beforeImg.height;
    const aw = afterImg.naturalWidth || afterImg.width;
    const ah = afterImg.naturalHeight || afterImg.height;
    if (!bw || !bh || !aw || !ah) return null;

    const size = 96;
    const drawToGrid = (img: HTMLImageElement): Uint8ClampedArray | null => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, size, size);
      return ctx.getImageData(0, 0, size, size).data;
    };

    const aData = drawToGrid(beforeImg);
    const bData = drawToGrid(afterImg);
    if (!aData || !bData) return null;

    // Sample outer left/right/top borders (12% strip) where background & lighting live
    let lumaDeltaSum = 0;
    let rgbDeltaSum = 0;
    let borderCount = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isBorder = x < 12 || x >= size - 12 || y < 10;
        if (!isBorder) continue;
        const i = (y * size + x) * 4;
        const dr = Math.abs(aData[i] - bData[i]);
        const dg = Math.abs(aData[i + 1] - bData[i + 1]);
        const db = Math.abs(aData[i + 2] - bData[i + 2]);
        const la = 0.299 * aData[i] + 0.587 * aData[i + 1] + 0.114 * aData[i + 2];
        const lb = 0.299 * bData[i] + 0.587 * bData[i + 1] + 0.114 * bData[i + 2];
        lumaDeltaSum += Math.abs(la - lb);
        rgbDeltaSum += (dr + dg + db) / 3;
        borderCount++;
      }
    }

    const avgLumaDelta = borderCount > 0 ? lumaDeltaSum / borderCount : 0;
    const avgRgbDelta = borderCount > 0 ? rgbDeltaSum / borderCount : 0;

    const lightingMatchPct = clampPct(100 - (avgLumaDelta / 255) * 260);
    const sceneStabilityPct = clampPct(100 - (avgRgbDelta / 255) * 260);

    const bRatio = bw / bh;
    const aRatio = aw / ah;
    const ratioDrift = Math.abs(bRatio - aRatio) / Math.max(bRatio, aRatio);
    const framingLockPct = clampPct(100 - ratioDrift * 140);

    const average = (lightingMatchPct + sceneStabilityPct + framingLockPct) / 3;
    const verdict: RenderFidelityMetrics["verdict"] =
      average >= 85 ? "Strong" : average >= 70 ? "Good" : "Review";

    return {
      lightingMatchPct,
      sceneStabilityPct,
      framingLockPct,
      verdict
    };
  } catch {
    return null;
  }
}
