# StyleAI Studio — Catalog Visual Style Guide

All garment images displayed in **3. Select Garment or My Closet** must follow a single, cohesive luxury-boutique visual system so the storefront feels unified and Virtual Try-On segmentation (Clothsy AI) achieves maximum accuracy.

---

## 1. Core Visual Rules (Mandatory)

1. **Zero-Human Rule (Garment-Only)**
   - **NO** people, faces, hands, arms, legs, or visible mannequin heads/bodies.
   - Present every piece on an **invisible ghost mannequin (3D tailored form)** or clean minimal boutique hanger so the collar, shoulders, drape, and silhouette are crisp and natural.
2. **Unified Pastel Blurred Backdrop**
   - Use a soft, dreamy **out-of-focus pastel bokeh studio background** (blending warm cream, soft lavender mist, and pale blush/powder-blue highlights).
   - No harsh shadows, no cluttered room props, no shelves, no text, and no watermarks.
3. **Framing & Composition**
   - **Aspect Ratio:** `4:3` horizontal studio frame (matching the `aspect-[4/3]` catalog card grid without cropping collars or hems).
   - **Camera Angle:** Direct front-facing, eye-level, symmetrical product shot.
   - **Safe Padding:** Leave **~12–15% breathing room** around all edges (top, bottom, left, right) so the garment is 100% inside the frame.
4. **Lighting & Texture**
   - Soft diffused luxury e-commerce key light with gentle rim light to separate fabric edges from the pastel backdrop.
   - True-to-life fabric weave, stitching, hardware, and drape.
5. **Local Asset Standard**
   - Save files under `public/catalog/<garment-id>.jpg` (matching `GarmentItem.id` in `src/lib/catalog.ts`) and reference them as `/catalog/<garment-id>.jpg`.

---

## 2. Master Image Generation Prompt Template

Use this exact template when generating or regenerating catalog items:

```text
Luxury fashion e-commerce product photography of [GARMENT_DESCRIPTION] in [COLOR], displayed on an invisible ghost mannequin (strictly NO human, NO face, NO hands, NO visible mannequin). Centered, direct front-facing eye-level symmetrical framing with 15% breathing room around all edges, full garment visible without cropping. Set against a soft, dreamy out-of-focus pastel blurred boutique studio background (subtle warm cream, pale lavender, and soft blush bokeh). Soft diffused studio lighting, crisp fabric texture, realistic stitching and hardware, ultra-clean minimalist luxury storefront aesthetic, 4:3 aspect ratio.
```
