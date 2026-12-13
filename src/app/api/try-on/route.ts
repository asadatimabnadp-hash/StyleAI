import { NextRequest, NextResponse } from "next/server";
import { runVirtualTryOn } from "@/lib/clothsy";
import { TryOnRequest } from "@/types/fashion";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<TryOnRequest>;

    if (body.consentConfirmed !== true) {
      return NextResponse.json(
        {
          error:
            "Explicit consent and confirmation that no minors are depicted is required before running virtual try-on."
        },
        { status: 400 }
      );
    }

    if (!body.personImageBase64) {
      return NextResponse.json(
        { error: "A person photo is required." },
        { status: 400 }
      );
    }

    if (!body.garmentImageUrl && !body.garmentImageBase64) {
      return NextResponse.json(
        { error: "A garment image URL or upload is required." },
        { status: 400 }
      );
    }

    const result = await runVirtualTryOn({
      personImageBase64: body.personImageBase64,
      garmentImageUrl: body.garmentImageUrl,
      garmentImageBase64: body.garmentImageBase64,
      garmentId: body.garmentId,
      consentConfirmed: true
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Virtual try-on failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
