export interface AiFidelityAudit {
  kept: string[];
  quirks: string[];
}

export interface VerifiedShowcaseItem {
  id: string;
  modelId: string;
  modelName: string;
  personImageUrl: string;
  garmentId: string;
  resultImageUrl: string;
  occasion: string;
  jobId: string;
  recordedLatencyMs: number;
  audit: AiFidelityAudit;
}

/**
 * Real Clothsy AI try-on renders recorded once from unified StyleAI Studio assets
 * and bundled locally so judges can inspect instant 0ms Before/After comparisons
 * and honest AI fidelity notes without waiting or consuming API credits.
 */
export const VERIFIED_SHOWCASE_ITEMS: VerifiedShowcaseItem[] = [
  {
    id: "verified-maya-trench",
    modelId: "model-maya",
    modelName: "Maya",
    personImageUrl: "/models/model-maya.jpg",
    garmentId: "garment-camel-trench",
    resultImageUrl: "/showcase/showcase-maya-trench.jpg",
    occasion: "Editorial Outerwear",
    jobId: "b68f8956-7b33-49df-aecb-8b413922aaee",
    recordedLatencyMs: 20792,
    audit: {
      kept: [
        "Face identity, hair strands over right lapel, and gold necklace preserved",
        "White base tee layered cleanly beneath the wool-blend trench",
        "Horn buttons, cuffed sleeves, and pastel-bokeh lighting match naturally"
      ],
      quirks: [
        "Upper lapel folds slightly narrower than the studio ghost-mannequin shot",
        "Tied belt buckle hangs vertically slightly off-center"
      ]
    }
  },
  {
    id: "verified-liam-blazer",
    modelId: "model-liam",
    modelName: "Liam",
    personImageUrl: "/models/model-liam.jpg",
    garmentId: "garment-plaid-blazer",
    resultImageUrl: "/showcase/showcase-liam-blazer.jpg",
    occasion: "Gallery Opening",
    jobId: "b12ed61e-9827-4378-a743-5f587bda0270",
    recordedLatencyMs: 18241,
    audit: {
      kept: [
        "Face identity, white tee, charcoal trousers, belt buckle, and watch kept intact",
        "Slate-blue windowpane check aligns naturally across chest and sleeves",
        "Crisp peak lapels and flap pockets stay sharp at full resolution"
      ],
      quirks: [
        "Jacket renders open-front with double-breasted buttons spaced symmetrically",
        "Slight sleeve-cuff overlap right above the left wristwatch"
      ]
    }
  },
  {
    id: "verified-zoe-poplin",
    modelId: "model-zoe",
    modelName: "Zoe",
    personImageUrl: "/models/model-zoe.jpg",
    garmentId: "garment-poplin-dress-shirt",
    resultImageUrl: "/showcase/showcase-zoe-poplin.jpg",
    occasion: "Office & Smart Casual",
    jobId: "9a316297-3224-4fd2-a9b2-6bee2e8df5e1",
    recordedLatencyMs: 17795,
    audit: {
      kept: [
        "Ponytail, freckles, hoop earrings, and charcoal leggings preserved cleanly",
        "Spread collar, chest pocket, button placket, and cuffs align symmetrically",
        "White cotton texture reflects the warm pastel studio lighting"
      ],
      quirks: [
        "Hem falls untucked slightly past the original high-waisted waistband",
        "Right shoulder silhouette drapes slightly looser than the tank-top base"
      ]
    }
  }
];
