export type GarmentCategory =
  | "outerwear"
  | "tops"
  | "knitwear"
  | "tailoring"
  | "streetwear"
  | "dresses"
  | "bottoms"
  | "loungewear";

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

export interface SampleModel {
  id: string;
  name: string;
  vibe: string;
  imageUrl: string;
}

export interface StylistRecommendation {
  headline: string;
  selectedGarmentIds: string[];
  reasoning: string;
  colorHarmony: string;
  fitAdvice: string;
  returnRiskNote: string;
  wardrobeGapTip: string;
  confidenceScore: number;
  source: "gemini" | "fallback";
  cached?: boolean;
  latencyMs?: number;
}

export interface TryOnRequest {
  personImageUrl?: string;
  personImageBase64?: string;
  garmentImageUrl?: string;
  garmentImageBase64?: string;
  garmentId?: string;
  garmentTitle?: string;
  consentConfirmed: boolean;
}

export interface TryOnResponse {
  resultImageUrl: string;
  resultDataUrl?: string;
  jobId: string;
  latencyMs: number;
  cached: boolean;
  mode: "live" | "demo";
  remainingCredits?: number;
}

export type GarmentSize = "XS" | "S" | "M" | "L" | "XL";

export interface CartItem {
  id: string;
  garment: GarmentItem;
  size: GarmentSize;
  quantity: number;
  unitPrice: number;
  aiDiscountApplied: boolean;
  tryOnPreviewUrl?: string;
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
