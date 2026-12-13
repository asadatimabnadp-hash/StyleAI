export type GarmentCategory = "tops" | "outerwear" | "dresses" | "bottoms";

export interface GarmentItem {
  id: string;
  name: string;
  brand: string;
  category: GarmentCategory;
  color: string;
  season: string;
  price: number;
  imageUrl: string;
  tags: string[];
  description: string;
}

export interface StylistRequest {
  occasion: string;
  weather: string;
  styleVibe: string;
  garments: GarmentItem[];
}

export interface StylistRecommendation {
  headline: string;
  selectedGarmentIds: string[];
  reasoning: string;
  colorHarmony: string;
  fitAdvice: string;
  wardrobeGapTip: string;
  confidenceScore: number;
  source: "gemini" | "fallback";
}

export interface TryOnRequest {
  personImageBase64: string;
  garmentImageUrl?: string;
  garmentImageBase64?: string;
  garmentId?: string;
  consentConfirmed: boolean;
}

export interface TryOnResponse {
  resultImageUrl: string;
  jobId: string;
  latencyMs: number;
  cached: boolean;
  mode: "live" | "demo";
}

export interface LookbookEntry {
  id: string;
  createdAt: string;
  occasion: string;
  personImageUrl: string;
  resultImageUrl: string;
  garment: GarmentItem;
  stylistNote?: string;
}
