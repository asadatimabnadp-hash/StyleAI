import crypto from "crypto";
import { Clothsy, ClothsyError, ImageSource, MAX_IMAGE_BYTES, friendlyMessage } from "clothsy-ai";
import { TryOnRequest, TryOnResponse } from "@/types/fashion";

export class TryOnServiceError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "TryOnServiceError";
    this.status = status;
    this.code = code;
  }
}

interface CachedTryOn {
  resultImageUrl: string;
  jobId: string;
  expiresAt: number;
}

interface CachedUploadedImage {
  imageId: string;
  expiresAt: number;
}

const TRYON_TTL_MS = 23 * 60 * 60 * 1000; // 23h (Clothsy result URLs expire in 24h)
const tryOnCache = new Map<string, CachedTryOn>();
const uploadedImageCache = new Map<string, CachedUploadedImage>();

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function buildCacheKey(request: TryOnRequest): string {
  const personToken = request.personImageUrl ?? request.personImageBase64 ?? "";
  const garmentToken = request.garmentImageUrl ?? request.garmentImageBase64 ?? "";
  return sha256Hex(`${personToken}|${garmentToken}`);
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; filename: string; contentType: "image/jpeg" | "image/png" } {
  const matches = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const rawMime = matches?.[1]?.toLowerCase() ?? "image/jpeg";
  const contentType: "image/jpeg" | "image/png" =
    rawMime === "image/png" ? "image/png" : "image/jpeg";
  const base64Data = matches?.[2] ?? dataUrl;
  const buffer = Buffer.from(base64Data, "base64");

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Uploaded image exceeds Clothsy's 4 MB maximum file size.");
  }

  const ext = contentType === "image/png" ? "png" : "jpg";
  return {
    blob: new Blob([buffer], { type: contentType }),
    filename: `photo.${ext}`,
    contentType
  };
}

async function resolveImageSource(
  client: Clothsy,
  url?: string,
  base64?: string
): Promise<ImageSource> {
  if (url && url.startsWith("https://")) {
    return { url };
  }

  if (!base64) {
    throw new Error("A valid HTTPS image URL or uploaded JPEG/PNG image is required.");
  }

  const imgHash = sha256Hex(base64);
  const cachedUpload = uploadedImageCache.get(imgHash);
  if (cachedUpload && cachedUpload.expiresAt > Date.now()) {
    return { imageId: cachedUpload.imageId };
  }

  const { blob, filename, contentType } = dataUrlToBlob(base64);
  const uploaded = await client.images.upload(blob, { filename, contentType });
  const expiresAtMs = Date.parse(uploaded.expiresAt);

  uploadedImageCache.set(imgHash, {
    imageId: uploaded.id,
    expiresAt: Number.isFinite(expiresAtMs) ? expiresAtMs - 60_000 : Date.now() + TRYON_TTL_MS
  });

  return { imageId: uploaded.id };
}

export async function getClothsyRemainingCredits(): Promise<number | null> {
  const apiKey = process.env.CLOTHSY_API_KEY?.trim();
  if (!apiKey) return null;

  const baseUrl = process.env.CLOTHSY_API_BASE_URL?.trim() || undefined;
  const client = new Clothsy({ apiKey, baseUrl });
  return client.account.credits();
}

export async function runVirtualTryOn(request: TryOnRequest): Promise<TryOnResponse> {
  const startedAt = Date.now();
  const cacheKey = buildCacheKey(request);
  const cached = tryOnCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return {
      resultImageUrl: cached.resultImageUrl,
      jobId: cached.jobId,
      latencyMs: Date.now() - startedAt,
      cached: true,
      mode: "live"
    };
  }

  const apiKey = process.env.CLOTHSY_API_KEY?.trim();
  const baseUrl = process.env.CLOTHSY_API_BASE_URL?.trim() || undefined;

  if (!apiKey) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const demoUrl =
      request.garmentImageUrl ?? request.personImageUrl ?? request.personImageBase64 ?? "";
    return {
      resultImageUrl: demoUrl,
      jobId: `demo-${cacheKey.slice(0, 10)}`,
      latencyMs: Date.now() - startedAt,
      cached: false,
      mode: "demo"
    };
  }

  const client = new Clothsy({ apiKey, baseUrl });

  try {
    const person = await resolveImageSource(
      client,
      request.personImageUrl,
      request.personImageBase64
    );
    const garment = await resolveImageSource(
      client,
      request.garmentImageUrl,
      request.garmentImageBase64
    );

    // Deterministic idempotency key prevents double-charging credits on network retries
    const idempotencyKey = `styleai_${cacheKey.slice(0, 48)}`;
    const title = request.garmentTitle ? request.garmentTitle.slice(0, 120) : undefined;

    const completed = await client.tryons.run({
      person,
      garment,
      consent: true,
      idempotencyKey,
      title
    });

    tryOnCache.set(cacheKey, {
      resultImageUrl: completed.resultUrl,
      jobId: completed.id,
      expiresAt: Date.now() + TRYON_TTL_MS
    });

    let remainingCredits: number | undefined;
    try {
      remainingCredits = await client.account.credits();
    } catch {
      // Non-blocking telemetry
    }

    return {
      resultImageUrl: completed.resultUrl,
      jobId: completed.id,
      latencyMs: Date.now() - startedAt,
      cached: false,
      mode: "live",
      remainingCredits
    };
  } catch (err) {
    if (err instanceof ClothsyError) {
      console.error("[Clothsy] runVirtualTryOn failed:", {
        status: err.status,
        code: err.code,
        message: err.message
      });

      const genericFriendly = "Virtual try-on isn't available right now. Please try again later.";
      const mappedFriendly = friendlyMessage(err);

      if (err.code === "INSUFFICIENT_CREDITS" || err.status === 402) {
        throw new TryOnServiceError(
          "Your Clothsy API credits have run out. Add credits or switch to another account to continue rendering.",
          402,
          err.code
        );
      }

      if (err.code === "GARMENT_REJECTED") {
        throw new TryOnServiceError(
          "This garment could not be processed by Clothsy AI's garment/content filter (GARMENT_REJECTED). Please try another piece.",
          422,
          err.code
        );
      }

      if (mappedFriendly && mappedFriendly !== genericFriendly) {
        throw new TryOnServiceError(mappedFriendly, err.status || 400, err.code);
      }

      const detail = err.message?.trim();
      const rawStatus = err.status ?? 500;
      const status = rawStatus >= 400 && rawStatus < 500 ? rawStatus : 500;
      throw new TryOnServiceError(
        detail
          ? `Clothsy AI could not render this pairing (${err.code || status}): ${detail}`
          : genericFriendly,
        status,
        err.code
      );
    }

    console.error("[Clothsy] unexpected try-on error:", err);
    throw new TryOnServiceError(friendlyMessage(err), 500);
  }
}
