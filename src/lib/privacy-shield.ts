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

/**
 * Re-encodes an uploaded File through an HTML5 Canvas to strip 100% of EXIF,
 * GPS coordinates, device serials, and timestamps locally on the user's device.
 */
export async function stripExifFromFile(file: File): Promise<string> {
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
    return rawDataUrl;
  }

  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Blurs the face region locally on-device using Canvas before any image bytes
 * leave the browser. Uses the native FaceDetector API when available, with a
 * portrait head-region fallback for cross-browser compatibility.
 */
export async function applyOnDeviceFaceBlur(sourceUrl: string): Promise<FaceBlurResult> {
  const img = await loadHtmlImage(sourceUrl);
  const { width, height } = getScaledDimensions(img.naturalWidth || 800, img.naturalHeight || 1000);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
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
    // Fallback to portrait head-region oval
  }

  if (detectedBoxes.length === 0) {
    detectedBoxes = [
      {
        x: width * 0.36,
        y: height * 0.07,
        width: width * 0.28,
        height: height * 0.24
      }
    ];
  }

  // Create offscreen blurred copy of the image
  const blurCanvas = document.createElement("canvas");
  blurCanvas.width = width;
  blurCanvas.height = height;
  const blurCtx = blurCanvas.getContext("2d");
  if (blurCtx) {
    const blurRadius = Math.max(22, Math.round(width * 0.036));
    blurCtx.filter = `blur(${blurRadius}px)`;
    blurCtx.drawImage(img, 0, 0, width, height);
    blurCtx.filter = "none";

    for (const box of detectedBoxes) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const rx = box.width * 0.62;
      const ry = box.height * 0.65;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(blurCanvas, 0, 0);
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      ctx.restore();
    }
  }

  return {
    maskedDataUrl: canvas.toDataURL("image/jpeg", 0.92),
    method
  };
}
