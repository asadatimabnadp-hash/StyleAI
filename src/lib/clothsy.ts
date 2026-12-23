import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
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
  resultDataUrl?: string;
  jobId: string;
  expiresAt: number;
}

interface CachedUploadedImage {
  imageId: string;
  expiresAt: number;
}

const TRYON_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days (persisted via base64 dataUrl)
const UPLOADED_IMAGE_TTL_MS = 23 * 60 * 60 * 1000; // 23h (Clothsy uploaded imageIds expire in 24h)
const tryOnCache = new Map<string, CachedTryOn>();
const uploadedImageCache = new Map<string, CachedUploadedImage>();
const exhaustedKeyHashes = new Set<string>();

function parseKeyList(raw: string | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean);
      }
    } catch {
      // Fall through to delimiter split
    }
  }

  return trimmed
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
}

export function getConfiguredClothsyKeys(): string[] {
  const combined = [
    ...parseKeyList(process.env.CLOTHSY_API_KEYS),
    ...parseKeyList(process.env.CLOTHSY_API_KEY)
  ];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const key of combined) {
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(key);
    }
  }
  return unique;
}

function shouldFailoverToNextKey(err: unknown): boolean {
  if (err instanceof TryOnServiceError) {
    return err.status === 401 || err.status === 402 || err.status === 429 || err.status >= 500;
  }
  if (err instanceof ClothsyError) {
    const nonRetryableCodes = new Set([
      "GARMENT_REJECTED",
      "PERSON_PHOTO_REJECTED",
      "IMAGE_REJECTED",
      "IMAGE_TOO_LARGE",
      "UNSUPPORTED_IMAGE",
      "CONSENT_REQUIRED",
      "BAD_REQUEST"
    ]);
    if (err.code && nonRetryableCodes.has(err.code)) {
      return false;
    }
    return true;
  }
  return true;
}

async function fetchImageAsDataUrl(url: string): Promise<string | undefined> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return undefined;
    const contentType = res.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${contentType};base64,${base64}`;
  } catch {
    return undefined;
  }
}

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
  keyScope: string,
  url?: string,
  base64?: string
): Promise<ImageSource> {
  if (url && url.startsWith("https://")) {
    return { url };
  }

  if (url && url.startsWith("/")) {
    const publicDir = path.resolve(process.cwd(), "public");
    const resolvedPath = path.resolve(publicDir, url.slice(1));
    if (!resolvedPath.startsWith(publicDir + path.sep)) {
      throw new TryOnServiceError("Invalid local image path.", 400);
    }

    const fileBuffer = await fs.readFile(resolvedPath);
    if (fileBuffer.byteLength > MAX_IMAGE_BYTES) {
      throw new TryOnServiceError("Local catalog image exceeds the 4 MB Clothsy upload limit.", 400);
    }

    const cacheKey = `${keyScope}:${sha256Hex(fileBuffer.toString("base64"))}`;
    const cachedUpload = uploadedImageCache.get(cacheKey);
    if (cachedUpload && cachedUpload.expiresAt > Date.now()) {
      return { imageId: cachedUpload.imageId };
    }

    const isPng = resolvedPath.toLowerCase().endsWith(".png");
    const contentType = isPng ? "image/png" : "image/jpeg";
    const filename = path.basename(resolvedPath);
    const blob = new Blob([fileBuffer], { type: contentType });
    const uploaded = await client.images.upload(blob, { filename, contentType });
    const expiresAtMs = Date.parse(uploaded.expiresAt);

    uploadedImageCache.set(cacheKey, {
      imageId: uploaded.id,
      expiresAt: Number.isFinite(expiresAtMs) ? expiresAtMs - 60_000 : Date.now() + UPLOADED_IMAGE_TTL_MS
    });

    return { imageId: uploaded.id };
  }

  if (!base64) {
    throw new Error("A valid HTTPS image URL or uploaded JPEG/PNG image is required.");
  }

  const cacheKey = `${keyScope}:${sha256Hex(base64)}`;
  const cachedUpload = uploadedImageCache.get(cacheKey);
  if (cachedUpload && cachedUpload.expiresAt > Date.now()) {
    return { imageId: cachedUpload.imageId };
  }

  const { blob, filename, contentType } = dataUrlToBlob(base64);
  const uploaded = await client.images.upload(blob, { filename, contentType });
  const expiresAtMs = Date.parse(uploaded.expiresAt);

  uploadedImageCache.set(cacheKey, {
    imageId: uploaded.id,
    expiresAt: Number.isFinite(expiresAtMs) ? expiresAtMs - 60_000 : Date.now() + UPLOADED_IMAGE_TTL_MS
  });

  return { imageId: uploaded.id };
}

export async function getClothsyRemainingCredits(): Promise<number | null> {
  const keys = getConfiguredClothsyKeys();
  if (keys.length === 0) return null;

  const baseUrl = process.env.CLOTHSY_API_BASE_URL?.trim() || undefined;
  const results = await Promise.allSettled(
    keys.map(async (apiKey) => {
      const client = new Clothsy({ apiKey, baseUrl });
      return client.account.credits();
    })
  );

  let total = 0;
  let anySuccess = false;
  for (const res of results) {
    if (res.status === "fulfilled" && typeof res.value === "number") {
      total += res.value;
      anySuccess = true;
    }
  }
  return anySuccess ? total : null;
}

function mapClothsyError(err: unknown): TryOnServiceError {
  if (err instanceof TryOnServiceError) {
    return err;
  }

  if (err instanceof ClothsyError) {
    console.error("[Clothsy] runVirtualTryOn failed:", {
      status: err.status,
      code: err.code,
      message: err.message
    });

    const genericFriendly = "Virtual try-on isn't available right now. Please try again later.";
    const mappedFriendly = friendlyMessage(err);

    if (err.code === "INSUFFICIENT_CREDITS" || err.status === 402) {
      return new TryOnServiceError(
        "All configured Clothsy API keys have run out of credits. Add another key to CLOTHSY_API_KEYS to continue rendering.",
        402,
        err.code
      );
    }

    if (err.code === "GARMENT_REJECTED") {
      return new TryOnServiceError(
        "This garment could not be processed by Clothsy AI's garment/content filter (GARMENT_REJECTED). Please try another piece.",
        422,
        err.code
      );
    }

    if (mappedFriendly && mappedFriendly !== genericFriendly) {
      return new TryOnServiceError(mappedFriendly, err.status || 400, err.code);
    }

    const detail = err.message?.trim();
    const rawStatus = err.status ?? 500;
    const status = rawStatus >= 400 && rawStatus < 500 ? rawStatus : 500;
    return new TryOnServiceError(
      detail
        ? `Clothsy AI could not render this pairing (${err.code || status}): ${detail}`
        : genericFriendly,
      status,
      err.code
    );
  }

  console.error("[Clothsy] unexpected try-on error:", err);
  return new TryOnServiceError(friendlyMessage(err), 500);
}

export function hasCachedTryOn(request: TryOnRequest): boolean {
  const cacheKey = buildCacheKey(request);
  const cached = tryOnCache.get(cacheKey);
  return Boolean(cached && cached.expiresAt > Date.now());
}

export async function runVirtualTryOn(request: TryOnRequest): Promise<TryOnResponse> {
  const startedAt = Date.now();
  const cacheKey = buildCacheKey(request);
  const cached = tryOnCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return {
      resultImageUrl: cached.resultImageUrl,
      resultDataUrl: cached.resultDataUrl,
      jobId: cached.jobId,
      latencyMs: Date.now() - startedAt,
      cached: true,
      mode: "live"
    };
  }

  const allKeys = getConfiguredClothsyKeys();
  const baseUrl = process.env.CLOTHSY_API_BASE_URL?.trim() || undefined;

  if (allKeys.length === 0) {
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

  // Try non-exhausted keys first; keep exhausted ones as final fallback in case they were topped up
  const healthyKeys = allKeys.filter((k) => !exhaustedKeyHashes.has(sha256Hex(k)));
  const orderedKeys = healthyKeys.length > 0 ? healthyKeys : allKeys;

  let lastError: unknown = null;

  for (let i = 0; i < orderedKeys.length; i++) {
    const apiKey = orderedKeys[i];
    const keyHash = sha256Hex(apiKey);
    const keyScope = keyHash.slice(0, 12);
    const client = new Clothsy({ apiKey, baseUrl });

    try {
      const person = await resolveImageSource(
        client,
        keyScope,
        request.personImageUrl,
        request.personImageBase64
      );
      const garment = await resolveImageSource(
        client,
        keyScope,
        request.garmentImageUrl,
        request.garmentImageBase64
      );

      // Deterministic idempotency key per account+pair prevents double-charging credits on retries
      const idempotencyKey = `styleai_${keyScope.slice(0, 6)}_${cacheKey.slice(0, 40)}`;
      const title = request.garmentTitle ? request.garmentTitle.slice(0, 120) : undefined;

      const completed = await client.tryons.run({
        person,
        garment,
        consent: true,
        idempotencyKey,
        title
      });

      exhaustedKeyHashes.delete(keyHash);
      const resultDataUrl = await fetchImageAsDataUrl(completed.resultUrl);

      tryOnCache.set(cacheKey, {
        resultImageUrl: completed.resultUrl,
        resultDataUrl,
        jobId: completed.id,
        expiresAt: Date.now() + TRYON_TTL_MS
      });

      const remainingCredits = (await getClothsyRemainingCredits()) ?? undefined;

      return {
        resultImageUrl: completed.resultUrl,
        resultDataUrl,
        jobId: completed.id,
        latencyMs: Date.now() - startedAt,
        cached: false,
        mode: "live",
        remainingCredits
      };
    } catch (err) {
      lastError = err;

      if (
        err instanceof ClothsyError &&
        (err.code === "INSUFFICIENT_CREDITS" ||
          err.status === 402 ||
          err.code === "INVALID_API_KEY" ||
          err.status === 401)
      ) {
        exhaustedKeyHashes.add(keyHash);
      }

      const hasMoreKeys = i < orderedKeys.length - 1;
      if (hasMoreKeys && shouldFailoverToNextKey(err)) {
        console.warn(
          `[Clothsy] Key ${keyScope} failed (${err instanceof ClothsyError ? err.code || err.status : "error"}), failing over to next API key...`
        );
        continue;
      }

      throw mapClothsyError(err);
    }
  }

  throw mapClothsyError(lastError);
}
