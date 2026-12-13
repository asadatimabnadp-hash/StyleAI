# StyleAI Studio

An agentic AI stylist and virtual try-on web application built with Next.js, TypeScript, Tailwind CSS, Google Gemini, and the Clothsy AI Try-On API.

## Features

- **Agentic AI Stylist:** Recommends outfits tailored to occasion, weather, and style vibe with color harmony, fit advice, and wardrobe gap insights.
- **Clothsy AI Virtual Try-On:** Server-side integration (`upload-image`, `create-try-on`, `get-try-on`) with SHA-256 response caching to minimize latency.
- **Interactive Before/After Studio:** Real-time comparison slider and personal Lookbook gallery.
- **Responsible AI Consent Gate:** Enforces explicit user consent and no-minors confirmation before any virtual try-on request.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your keys:
   ```bash
   CLOTHSY_API_KEY=clothsy_live_your_key_here
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
