import { NextRequest, NextResponse } from "next/server";
import { generateOutfitRecommendation } from "@/lib/gemini-stylist";
import { CURATED_CATALOG } from "@/lib/catalog";
import { StylistRequest } from "@/types/fashion";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<StylistRequest>;

    const recommendation = await generateOutfitRecommendation({
      occasion: body.occasion ?? "Smart Casual",
      weather: body.weather ?? "Mild 18°C",
      styleVibe: body.styleVibe ?? "Minimalist",
      garments: body.garments?.length ? body.garments : CURATED_CATALOG
    });

    return NextResponse.json(recommendation);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate styling recommendation.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
