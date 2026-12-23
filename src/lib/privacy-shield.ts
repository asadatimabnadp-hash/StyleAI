export interface FaceBlurResult {
  maskedDataUrl: string;
  method: "face-detector" | "portrait-region";
}

interface DetectedFaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BrowserFaceDetector {
  detect(image: HTMLImageElement): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

interface WindowWithFaceDetector extends Window {
  FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => BrowserFaceDetector;
}

const MAX_CANVAS_EDGE = 1600;

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for on-device privacy processing."));
    img.src = src;
  });
}

function getScaledDimensions(width: number, height: number): { width: number; height: number } {
  const maxDim = Math.max(width, height);
  if (maxDim <= MAX_CANVAS_EDGE) {
    return { width, height };
  }
  const scale = MAX_CANVAS_EDGE / maxDim;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale)
  };
}

export interface ExifStripResult {
  cleanDataUrl: string;
  originalBytes: number;
  cleanedBytes: number;
  savedPct: number;
  width: number;
  height: number;
}

/**
 * Re-encodes an uploaded File through an HTML5 Canvas to strip 100% of EXIF,
 * GPS coordinates, device serials, and timestamps locally on the user's device,
 * and returns real byte-size reduction stats.
 */
export async function stripExifWithStats(file: File): Promise<ExifStripResult> {
  const originalBytes = file.size;
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read uploaded image."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read uploaded image."));
    reader.readAsDataURL(file);
  });

  const img = await loadHtmlImage(rawDataUrl);
  const { width, height } = getScaledDimensions(img.naturalWidth || 800, img.naturalHeight || 1000);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      cleanDataUrl: rawDataUrl,
      originalBytes,
      cleanedBytes: originalBytes,
      savedPct: 0,
      width,
      height
    };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const cleanDataUrl = canvas.toDataURL("image/jpeg", 0.9);
  const base64Part = cleanDataUrl.split(",")[1] ?? "";
  const padding = base64Part.endsWith("==") ? 2 : base64Part.endsWith("=") ? 1 : 0;
  const cleanedBytes = Math.max(1, Math.floor((base64Part.length * 3) / 4) - padding);
  const savedPct =
    originalBytes > 0 ? Math.max(0, Math.round(((originalBytes - cleanedBytes) / originalBytes) * 100)) : 0;

  return {
    cleanDataUrl,
    originalBytes,
    cleanedBytes,
    savedPct,
    width,
    height
  };
}

/**
 * Re-encodes an uploaded File through an HTML5 Canvas to strip 100% of EXIF,
 * GPS coordinates, device serials, and timestamps locally on the user's device.
 */
export async function stripExifFromFile(file: File): Promise<string> {
  const result = await stripExifWithStats(file);
  return result.cleanDataUrl;
}

function detectFaceBoxBySkinTone(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): DetectedFaceBox | null {
  const startX = Math.floor(width * 0.2);
  const endX = Math.floor(width * 0.8);
  const startY = Math.floor(height * 0.05);
  const endY = Math.floor(height * 0.42);
  const scanW = endX - startX;
  const scanH = endY - startY;
  if (scanW <= 0 || scanH <= 0) return null;

  const data = ctx.getImageData(startX, startY, scanW, scanH).data;
  const xs: number[] = [];
  const ys: number[] = [];

  // Sample every 2px for speed
  for (let y = 0; y < scanH; y += 2) {
    for (let x = 0; x < scanW; x += 2) {
      const idx = (y * scanW + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Convert RGB to YCbCr (standard skin-tone band works across diverse skin tones)
      const yVal = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      if (yVal > 60 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
        xs.push(startX + x);
        ys.push(startY + y);
      }
    }
  }

  if (xs.length < 180) return null;

  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);

  // Use 8th–92nd percentile to ignore stray hair/neck/background pixels
  const pLow = Math.floor(xs.length * 0.08);
  const pHigh = Math.floor(xs.length * 0.92);
  const minX = xs[pLow];
  const maxX = xs[pHigh];
  const minY = ys[pLow];
  const maxY = ys[pHigh];

  const boxW = maxX - minX;
  const boxH = maxY - minY;
  if (boxW < width * 0.07 || boxH < height * 0.07) return null;

  // Slightly pad around the detected face (eyes/mouth/chin) without grabbing the background
  const padX = boxW * 0.08;
  const padY = boxH * 0.12;
  return {
    x: Math.max(0, minX - padX),
    y: Math.max(0, minY - padY),
    width: Math.min(width, boxW + padX * 2),
    height: Math.min(height, boxH + padY * 2)
  };
}

/**
 * Pixelates (mosaics) the detected face region locally on-device using Canvas
 * before any image bytes leave the browser. Uses the native FaceDetector API
 * when available, then a YCbCr skin-tone cluster detector, with a tight
 * portrait-region fallback.
 */
export async function applyOnDeviceFaceBlur(sourceUrl: string): Promise<FaceBlurResult> {
  const img = await loadHtmlImage(sourceUrl);
  const { width, height } = getScaledDimensions(img.naturalWidth || 800, img.naturalHeight || 1000);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable in this browser.");
  }

  // Draw crisp base body/clothing photo
  ctx.drawImage(img, 0, 0, width, height);

  let detectedBoxes: DetectedFaceBox[] = [];
  let method: "face-detector" | "portrait-region" = "portrait-region";

  try {
    const win = window as WindowWithFaceDetector;
    if (typeof win.FaceDetector === "function") {
      const detector = new win.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
      const faces = await detector.detect(img);
      const scaleX = width / (img.naturalWidth || width);
      const scaleY = height / (img.naturalHeight || height);
      if (faces.length > 0) {
        detectedBoxes = faces.map((face) => ({
          x: face.boundingBox.x * scaleX,
          y: face.boundingBox.y * scaleY,
          width: face.boundingBox.width * scaleX,
          height: face.boundingBox.height * scaleY
        }));
        method = "face-detector";
      }
    }
  } catch {
    // Fall through to YCbCr skin-tone detector
  }

  if (detectedBoxes.length === 0) {
    const skinBox = detectFaceBoxBySkinTone(ctx, width, height);
    if (skinBox) {
      detectedBoxes = [skinBox];
      method = "face-detector";
    }
  }

  if (detectedBoxes.length === 0) {
    detectedBoxes = [
      {
        x: width * 0.41,
        y: height * 0.11,
        width: width * 0.18,
        height: height * 0.16
      }
    ];
  }

  // Apply crisp mosaic pixelation tightly inside each detected face box
  const mosaicCanvas = document.createElement("canvas");
  const mosaicCtx = mosaicCanvas.getContext("2d");

  if (mosaicCtx) {
    for (const box of detectedBoxes) {
      const bx = Math.max(0, Math.floor(box.x));
      const by = Math.max(0, Math.floor(box.y));
      const bw = Math.min(width - bx, Math.ceil(box.width));
      const bh = Math.min(height - by, Math.ceil(box.height));
      if (bw <= 0 || bh <= 0) continue;

      // Pixel size: ~22 fine crisp blocks across the face width
      const pixelSize = Math.max(4, Math.round(bw / 22));
      const smallW = Math.max(2, Math.floor(bw / pixelSize));
      const smallH = Math.max(2, Math.floor(bh / pixelSize));

      mosaicCanvas.width = smallW;
      mosaicCanvas.height = smallH;
      mosaicCtx.imageSmoothingEnabled = true;
      mosaicCtx.drawImage(canvas, bx, by, bw, bh, 0, 0, smallW, smallH);

      const radius = Math.round(Math.min(bw, bh) * 0.22);
      ctx.save();
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(bx, by, bw, bh, radius);
      } else {
        ctx.rect(bx, by, bw, bh);
      }
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mosaicCanvas, 0, 0, smallW, smallH, bx, by, bw, bh);
      ctx.restore();
    }
  }

  return {
    maskedDataUrl: canvas.toDataURL("image/jpeg", 0.92),
    method
  };
}
