# StyleAI Studio

An AI personal stylist and live virtual try-on boutique built for **HackTheFashion Global'26** with Next.js 15, React 19, TypeScript, Tailwind CSS v4, and the official Clothsy AI SDK (`clothsy-ai`).

- **Live Demo:** https://style-ai-beige.vercel.app/
- **Video Demo:** https://youtu.be/4t6jV1rIBWk

## Features

- **Instant Verified Showcase & Honest AI Fidelity Audit:** Three real Clothsy AI renders (`Maya`, `Liam`, `Zoe`) bundled locally in `public/showcase/` with recorded `jobId` and latency for instant 0ms Before/After previews (0 API credits spent), each paired with measured client-side checks (**Lighting**, **Scene**, **Framing**) plus transparent **Preserved Accurately** and **Observed Quirks** notes inside a compact toggleable `AI Audit` pill.
- **Pre-Flight Photo Quality Check:** Zero-credit client-side Canvas check evaluating resolution, exposure, framing ratio, and Laplacian sharpness before upload, surfacing an accessible `Photo Ready` / warning badge inside the Privacy Shield.
- **For Brands (`ROI Calculator` & Live `/embed` Widget):** B2B modal featuring a return-rate & conservative CO₂e impact simulator (`1.8 kg CO₂e`/avoided return) plus a working, drop-in embeddable merchant widget (`public/embed.js` + `/embed`) with a custom dark thumbnail garment picker, Dark/Light themes, copyable `<script>`/`<iframe>` snippets, and a live `postMessage` event log (`styleai:size-selected`, `styleai:tryon-preview`, `styleai:add-to-bag`) with a `Clear` button.
- **Side-by-Side Compare Looks (2–3):** Compare verified or saved lookbook renders side by side with a `Best Value` highlight, one-click `Open Slider`, `+ Bag`, and horizontal mobile swipe.
- **Expandable Privacy & Performance Receipt:** Compact two-pill diagnostic strip directly beneath the inline `Add to Bag` bar confirming `EXIF/GPS Stripped` (with real KB & `%` payload savings), `0B Server Storage`, cache status (`14d HIT` / `Verified HIT` / `Edge HIT` / `Live API`), latency, credits, and `jobId`.
- **Unified Boutique Visuals (9 Studio Models & 43 Garments):** Diverse, consented sample portraits and a 43-piece ghost-mannequin catalog photographed under a consistent pastel-bokeh style guide (`docs/CATALOG_STYLE_GUIDE.md`), complete with **Preview Lightboxes** (thumbnail strip & Previous/Next navigation, scoped to the active category for garments).
- **Honest On-Device Privacy Shield:**
  - Automatic client-side **EXIF & GPS metadata stripping** via HTML5 Canvas before upload.
  - **Zero-Trace Incognito Mode** keeping session state strictly in RAM with one-click **Purge**.
  - **Local Skin-Tone Mosaic Mask** (`FaceDetector` with YCbCr fallback) for local previews and screenshots, with transparent disclosure that the try-on engine still requires a clear face for accurate alignment.
- **AI Stylist Agent & Buyer Confidence Check:** Collapsible accordion with single-row tag rails for *Occasion*, *Weather*, and *Style Vibe*, returning outfit match scores, color harmony, fit & silhouette guidance, wardrobe gap ideas, and a dedicated **Buyer Confidence & Return Check**.
- **Clothsy AI Virtual Try-On & 14-Day Offline Cache:** Server-side `clothsy-ai` SDK integration (`images.upload` + `tryons.run`) with smart response caching and a **14-day browser `IndexedDB` offline cache**, eliminating duplicate credit spend and preserving looks even after 24-hour external CDN links expire.
- **Dual-Mode Comparison Slider:** Smooth auto-reveal sweep plus interactive **Left / Right** and **Top / Bottom** drag comparison modes.
- **Proactive "Layer Next Piece" & Shopping Bag:** Context-aware outerwear recommendations beneath live base-layer try-ons (`tops`, `knitwear`, `loungewear`) with sequential `Layer 1 → Layer 2` chaining breadcrumbs and one-click `Reset to Base`, paired with a header **Shopping Bag** popover featuring inline size selection (`XS–XL`), AI Pick savings, and a demo checkout flow.
- **Mobile-First Responsive UX & Accessibility:** On mobile (`390×844`), CSS `order` brings `Verified Showcase` above the fold and `Virtual Try-On Studio` above the 43-garment catalog while preserving the exact desktop layout, backed by `aria-live`, `aria-controls`, `focus-visible`, and `Escape` keyboard support.
- **Persistent Closet & Lookbook:** Save custom garments to `My Closet` and reopen past looks from the Saved Lookbook, all backed by a strict Responsible AI consent & no-minors gate.
- **Abuse & Credit Protection:** Server-side origin validation, signed `HttpOnly` visitor quota cookies, IP cap, cooldown throttling, and configurable `CLOTHSY_RESERVE_FLOOR` protection so cached looks remain free and judging credits stay preserved.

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
