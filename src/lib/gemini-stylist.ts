import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { StylistRecommendation, StylistRequest } from "@/types/fashion";

interface CachedStylistEntry {
  recommendation: Omit<StylistRecommendation, "cached" | "latencyMs">;
  expiresAt: number;
}

const STYLIST_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const stylistCache = new Map<string, CachedStylistEntry>();

function buildStylistCacheKey(request: StylistRequest): string {
  const garmentFingerprint = request.garments
    .map((g) => `${g.id}:${g.name}:${g.category}:${g.color}`)
    .sort()
    .join("|");
  const raw = `${request.occasion.trim().toLowerCase()}||${request.weather
    .trim()
    .toLowerCase()}||${request.styleVibe.trim().toLowerCase()}||${garmentFingerprint}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function buildFallbackRecommendation(
  request: StylistRequest,
  latencyMs: number
): StylistRecommendation {
  const lowerContext = `${request.occasion} ${request.weather} ${request.styleVibe}`.toLowerCase();
  const scored = request.garments.map((item) => {
    let score = 0;
    for (const tag of item.tags) {
      if (lowerContext.includes(tag.toLowerCase())) {
        score += 2;
      }
    }
    if (lowerContext.includes(item.category.toLowerCase())) {
      score += 1;
    }
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topIds = scored.slice(0, 2).map((entry) => entry.item.id);

  return {
    headline: `Curated ${request.styleVibe || "Modern"} Look for ${request.occasion || "Your Day"}`,
    selectedGarmentIds: topIds,
    reasoning:
      "Selected pieces balance silhouette structure with weather-appropriate layering so you stay comfortable and sharp.",
    colorHarmony: "Neutral-forward palette with high-contrast anchor tones for effortless pairing.",
    fitAdvice: "True-to-size shoulder structure; keep the outer layer slightly relaxed over a clean base.",
    returnRiskNote:
      "Low return risk — structured tailoring holds drape predictably across body frames; verify sleeve length in virtual try-on.",
    wardrobeGapTip: "A structured leather Chelsea boot or minimalist sneaker will tie this look together.",
    confidenceScore: 91,
    source: "fallback",
    cached: false,
    latencyMs
  };
}

export async function generateOutfitRecommendation(
  request: StylistRequest
): Promise<StylistRecommendation> {
  const startedAt = Date.now();
  const cacheKey = buildStylistCacheKey(request);
  const cachedEntry = stylistCache.get(cacheKey);

  if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
    return {
      ...cachedEntry.recommendation,
      cached: true,
      latencyMs: Date.now() - startedAt
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackRecommendation(request, Date.now() - startedAt);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const garmentSummary = request.garments.map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      color: g.color,
      season: g.season,
      tags: g.tags
    }));

    const prompt = `You are an expert luxury fashion stylist and e-commerce fit specialist. Given the user's context and available garments, recommend the best 1 to 2 garments to virtually try on.
Context:
- Occasion: ${request.occasion}
- Weather: ${request.weather}
- Style Vibe: ${request.styleVibe}

Available Garments:
${JSON.stringify(garmentSummary, null, 2)}

Return ONLY valid JSON matching this exact schema:
{
  "headline": "short editorial title",
  "selectedGarmentIds": ["id1"],
  "reasoning": "2-sentence explanation of why these pieces work for the occasion and weather",
  "colorHarmony": "1-sentence color palette note",
  "fitAdvice": "1-sentence sizing and silhouette proportion tip",
  "returnRiskNote": "1-sentence buyer confidence & return-risk assessment (what to inspect in virtual try-on such as shoulder drape, hem length, or layering room)",
  "wardrobeGapTip": "1-sentence suggestion for one missing accessory or piece",
  "confidenceScore": 94
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return buildFallbackRecommendation(request, Date.now() - startedAt);
    }

    const parsed = JSON.parse(rawText) as Omit<
      StylistRecommendation,
      "source" | "cached" | "latencyMs"
    >;

    const baseRecommendation: Omit<StylistRecommendation, "cached" | "latencyMs"> = {
      ...parsed,
      returnRiskNote:
        parsed.returnRiskNote ||
        "Inspect shoulder seam alignment and torso drape in the virtual try-on slider to confirm your ideal fit.",
      source: "gemini"
    };

    stylistCache.set(cacheKey, {
      recommendation: baseRecommendation,
      expiresAt: Date.now() + STYLIST_TTL_MS
    });

    return {
      ...baseRecommendation,
      cached: false,
      latencyMs: Date.now() - startedAt
    };
  } catch {
    return buildFallbackRecommendation(request, Date.now() - startedAt);
  }
}
