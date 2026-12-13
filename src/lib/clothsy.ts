import crypto from "crypto";
import { TryOnRequest, TryOnResponse } from "@/types/fashion";

const DEFAULT_BASE_URL = "https://api.clothsyai.fabricvton.com/api/v1";

interface CachedTryOn {
  resultImageUrl: string;
  jobId: string;
  createdAt: number;
}

const tryOnCache = new Map<string, CachedTryOn>();

function buildCacheKey(request: TryOnRequest): string {
  const hash = crypto.createHash("sha256");
  hash.update(request.personImageBase64.slice(0, 4096));
  hash.update(request.garmentImageUrl ?? request.garmentImageBase64?.slice(0, 4096) ?? "");
  return hash.digest("hex");
}

function base64ToBlob(dataUrl: string): { blob: Blob; filename: string } {
  const matches = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  const mimeType = matches?.[1] ?? "image/jpeg";
  const base64Data = matches?.[2] ?? dataUrl;
  const buffer = Buffer.from(base64Data, "base64");
  const ext = mimeType.split("/")[1] ?? "jpg";
  return {
    blob: new Blob([buffer], { type: mimeType }),
    filename: `upload.${ext}`
  };
}

async function uploadImageToClothsy(
  baseUrl: string,
  apiKey: string,
  dataUrlOrBuffer: string
): Promise<string> {
  const { blob, filename } = base64ToBlob(dataUrlOrBuffer);
  const formData = new FormData();
  formData.append("file", blob, filename);

  const response = await fetch(`${baseUrl}/upload-image`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: formData
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Clothsy upload-image failed (${response.status}): ${errorText}`);
  }

  const data = (await response.json()) as { url?: string; image_url?: string; id?: string };
  const resolvedUrl = data.url ?? data.image_url;
  if (!resolvedUrl) {
    throw new Error("Clothsy upload-image did not return an image URL.");
  }
  return resolvedUrl;
}

async function pollTryOnResult(
  baseUrl: string,
  apiKey: string,
  jobId: string,
  maxAttempts = 15
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const response = await fetch(`${baseUrl}/get-try-on?id=${encodeURIComponent(jobId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`
      }
    });

    if (!response.ok) {
      throw new Error(`Clothsy get-try-on failed (${response.status})`);
    }

    const data = (await response.json()) as {
      status?: string;
      result_url?: string;
      output_url?: string;
      image_url?: string;
    };

    const resultUrl = data.result_url ?? data.output_url ?? data.image_url;
    if (resultUrl && (data.status === "completed" || data.status === "succeeded" || !data.status)) {
      return resultUrl;
    }

    if (data.status === "failed" || data.status === "error") {
      throw new Error("Clothsy try-on generation failed.");
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  throw new Error("Clothsy try-on timed out while polling.");
}

export async function runVirtualTryOn(request: TryOnRequest): Promise<TryOnResponse> {
  const startedAt = Date.now();
  const cacheKey = buildCacheKey(request);
  const cached = tryOnCache.get(cacheKey);

  if (cached) {
    return {
      resultImageUrl: cached.resultImageUrl,
      jobId: cached.jobId,
      latencyMs: Date.now() - startedAt,
      cached: true,
      mode: "live"
    };
  }

  const apiKey = process.env.CLOTHSY_API_KEY?.trim();
  const baseUrl = (process.env.CLOTHSY_API_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, "");

  if (!apiKey) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const demoUrl = request.garmentImageUrl ?? request.personImageBase64;
    return {
      resultImageUrl: demoUrl,
      jobId: `demo-${cacheKey.slice(0, 10)}`,
      latencyMs: Date.now() - startedAt,
      cached: false,
      mode: "demo"
    };
  }

  const personUrl = await uploadImageToClothsy(baseUrl, apiKey, request.personImageBase64);
  const garmentUrl = request.garmentImageBase64
    ? await uploadImageToClothsy(baseUrl, apiKey, request.garmentImageBase64)
    : request.garmentImageUrl;

  if (!garmentUrl) {
    throw new Error("A garment image URL or upload is required.");
  }

  const createResponse = await fetch(`${baseUrl}/create-try-on`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      person_image_url: personUrl,
      garment_image_url: garmentUrl
    })
  });

  if (!createResponse.ok) {
    const errorText = await createResponse.text();
    throw new Error(`Clothsy create-try-on failed (${createResponse.status}): ${errorText}`);
  }

  const createData = (await createResponse.json()) as {
    id?: string;
    job_id?: string;
    result_url?: string;
    output_url?: string;
  };

  let resultImageUrl = createData.result_url ?? createData.output_url;
  const jobId = createData.id ?? createData.job_id ?? `job-${cacheKey.slice(0, 8)}`;

  if (!resultImageUrl) {
    resultImageUrl = await pollTryOnResult(baseUrl, apiKey, jobId);
  }

  tryOnCache.set(cacheKey, {
    resultImageUrl,
    jobId,
    createdAt: Date.now()
  });

  return {
    resultImageUrl,
    jobId,
    latencyMs: Date.now() - startedAt,
    cached: false,
    mode: "live"
  };
}
