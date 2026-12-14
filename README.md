# StyleAI Studio

An agentic AI stylist and virtual try-on web application built with Next.js 15, TypeScript, Tailwind CSS v4, Google Gemini (`@google/genai`), and the official Clothsy AI SDK (`clothsy-ai`).

## Features

- **Agentic AI Stylist (Gemini 2.5 Flash):** Recommends outfits tailored to occasion, weather, and style vibe across 80+ categorized tags, complete with color harmony, silhouette/fit guidance, buyer confidence & return-risk checks, and wardrobe gap insights — backed by server-side SHA-256 caching and a deterministic fallback engine.
- **Clothsy AI Virtual Try-On (`clothsy-ai`):** Server-side integration using `images.upload` and `tryons.run` with deterministic `Idempotency-Key` protection and 23-hour SHA-256 response/image caching to eliminate duplicate credit spend and deliver sub-10ms cached renders.
- **1-Click Consented Sample Models:** Four ready-to-test editorial portraits so anyone can evaluate virtual try-on in seconds without uploading a personal photo.
- **Persistent Personal Closet & Multi-Piece Layering:** Save custom uploaded garments to `My Closet` (`localStorage`), chain rendered outfits with **Layer Next Piece** for multi-garment styling, and curate a persistent **Saved Lookbook**.
- **Interactive Before/After Studio & Responsible AI Consent Gate:** Real-time drag comparison slider with strict server- and client-side consent + no-minors enforcement.

## Setup

1. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
2. Copy `.env.example` to `.env.local` and configure your keys:
   ```bash
   CLOTHSY_API_KEY=clothsy_live_your_key_here
   GEMINI_API_KEY=your_gemini_api_key_here
   CLOTHSY_API_BASE_URL=https://api.clothsyai.fabricvton.com/api/v1
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

## License

MIT
