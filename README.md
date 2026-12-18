# StyleAI Studio

An AI personal stylist and live virtual try-on boutique built for **HackTheFashion Global'26** with Next.js 15, React 19, TypeScript, Tailwind CSS v4, and the official Clothsy AI SDK (`clothsy-ai`).

- **Live Demo:** https://style-ai-beige.vercel.app/
- **Video Demo:** https://youtu.be/4t6jV1rIBWk

## Features

- **Unified Boutique Visuals (9 Studio Models & 43 Garments):** Diverse, consented sample portraits and a 43-piece ghost-mannequin catalog photographed under a consistent pastel-bokeh style guide (`docs/CATALOG_STYLE_GUIDE.md`), complete with **Preview Lightboxes** (thumbnail strip & Previous/Next navigation, scoped to the active category for garments).
- **Honest On-Device Privacy Shield:**
  - Automatic client-side **EXIF & GPS metadata stripping** via HTML5 Canvas before upload.
  - **Zero-Trace Incognito Mode** keeping session state strictly in RAM with one-click **Purge**.
  - **Local Skin-Tone Mosaic Mask** (`FaceDetector` with YCbCr fallback) for local previews and screenshots, with transparent disclosure that the try-on engine still requires a clear face for accurate alignment.
- **AI Stylist Agent & Buyer Confidence Check:** Collapsible accordion with single-row tag rails for *Occasion*, *Weather*, and *Style Vibe*, returning outfit match scores, color harmony, fit & silhouette guidance, wardrobe gap ideas, and a dedicated **Buyer Confidence & Return Check**.
- **Clothsy AI Virtual Try-On & 14-Day Offline Cache:** Server-side `clothsy-ai` SDK integration (`images.upload` + `tryons.run`) with smart response caching and a **14-day browser `IndexedDB` offline cache**, eliminating duplicate credit spend and preserving looks even after 24-hour external CDN links expire.
- **Dual-Mode Comparison Slider:** Smooth auto-reveal sweep plus interactive **Left / Right** and **Top / Bottom** drag comparison modes.
- **Proactive "Layer Next Piece" & Shopping Bag:** Context-aware outerwear recommendations beneath live base-layer try-ons (`tops`, `knitwear`, `loungewear`), paired with a header **Shopping Bag** popover featuring inline size selection (`XS–XL`), AI Pick savings, and a demo checkout flow.
- **Persistent Closet & Lookbook:** Save custom garments to `My Closet` and reopen past looks from the Saved Lookbook, all backed by a strict Responsible AI consent & no-minors gate.

## Tech Stack

- **Framework:** Next.js 15, React 19, TypeScript 5
- **Styling & Icons:** Tailwind CSS v4, Lucide React
- **Virtual Try-On:** Official `clothsy-ai` Node SDK
- **Caching & Privacy:** Browser `IndexedDB` (14-day persistence), HTML5 Canvas EXIF stripping, `FaceDetector` + YCbCr mosaic mask
- **Deployment:** Vercel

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

MIT — Copyright (c) 2026 Armin Sadati
