import { NextRequest, NextResponse } from "next/server";
import {
  getClothsyRemainingCredits,
  getConfiguredClothsyKeys,
  hasCachedTryOn,
  runVirtualTryOn,
  TryOnServiceError
} from "@/lib/clothsy";
import {
  attachQuotaCookie,
  checkTryOnRateLimit,
  commitIpUsage,
  getReserveFloor,
  hasValidBypassCode,
  isAllowedOrigin
} from "@/lib/tryon-guard";
import { TryOnRequest } from "@/types/fashion";

export const maxDuration = 60;

export async function GET() {
  try {
    const keys = getConfiguredClothsyKeys();
    const credits = await getClothsyRemainingCredits();
    return NextResponse.json({
      configured: keys.length > 0,
      remainingCredits: credits
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to inspect Clothsy account.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isAllowedOrigin(req)) {
      return NextResponse.json(
        { error: "Requests must originate from StyleAI Studio.", code: "FORBIDDEN_ORIGIN" },
        { status: 403 }
      );
    }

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

    if (!body.personImageBase64 && !body.personImageUrl) {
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

    const normalizedRequest: TryOnRequest = {
      personImageUrl: body.personImageUrl,
      personImageBase64: body.personImageBase64,
      garmentImageUrl: body.garmentImageUrl,
      garmentImageBase64: body.garmentImageBase64,
      garmentId: body.garmentId,
      garmentTitle: body.garmentTitle,
      consentConfirmed: true
    };

    const isCached = hasCachedTryOn(normalizedRequest);
    const bypass = hasValidBypassCode(req);
    const now = Date.now();
    let pendingCookieState: ReturnType<typeof checkTryOnRateLimit>["nextCookieState"] | null = null;

    // Cached renders never consume credits, quota, cooldown, or reserve floor
    if (!isCached && !bypass) {
      const rate = checkTryOnRateLimit(req, now);
      if (!rate.allowed) {
        const headers: Record<string, string> = {};
        if (rate.retryAfterSeconds) {
          headers["Retry-After"] = String(rate.retryAfterSeconds);
        }
        return NextResponse.json(
          { error: rate.error, code: rate.code },
          { status: rate.status ?? 429, headers }
        );
      }

      const reserveFloor = getReserveFloor();
      if (reserveFloor > 0) {
        const currentCredits = await getClothsyRemainingCredits();
        if (typeof currentCredits === "number" && currentCredits <= reserveFloor) {
          return NextResponse.json(
            {
              error:
                "Live demo try-on credits are currently paused to reserve capacity for upcoming reviews. Cached looks remain available to explore.",
              code: "RESERVE_FLOOR_REACHED"
            },
            { status: 429 }
          );
        }
      }

      pendingCookieState = rate.nextCookieState;
    }

    const result = await runVirtualTryOn(normalizedRequest);
    const response = NextResponse.json(result);

    // Only count against visitor/IP quota when a fresh live render actually ran
    if (!result.cached && result.mode === "live" && pendingCookieState && !bypass) {
      commitIpUsage(req, now);
      attachQuotaCookie(response, pendingCookieState);
    }

    return response;
  } catch (error) {
    if (error instanceof TryOnServiceError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Virtual try-on failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
