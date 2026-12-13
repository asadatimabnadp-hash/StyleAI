import { GoogleGenAI } from "@google/genai";
import { StylistRecommendation, StylistRequest } from "@/types/fashion";

function buildFallbackRecommendation(request: StylistRequest): StylistRecommendation {
  const lowerOccasion = `${request.occasion} ${request.weather} ${request.styleVibe}`.toLowerCase();
  const scored = request.garments.map((item) => {
    let score = 0;
    for (const tag of item.tags) {
      if (lowerOccasion.includes(tag.toLowerCase())) {
        score += 2;
      }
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
    fitAdvice: "Keep the outer layer slightly relaxed over a clean base to maintain sharp proportions.",
    wardrobeGapTip: "A structured leather Chelsea boot or minimalist sneaker will tie this look together.",
    confidenceScore: 91,
    source: "fallback"
  };
}

export async function generateOutfitRecommendation(
  request: StylistRequest
): Promise<StylistRecommendation> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackRecommendation(request);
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

    const prompt = `You are an expert luxury fashion stylist. Given the user's context and available garments, recommend the best 1 to 2 garments to try on.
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
  "fitAdvice": "1-sentence styling/fit tip",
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
      return buildFallbackRecommendation(request);
    }

    const parsed = JSON.parse(rawText) as Omit<StylistRecommendation, "source">;
    return {
      ...parsed,
      source: "gemini"
    };
  } catch {
    return buildFallbackRecommendation(request);
  }
}
