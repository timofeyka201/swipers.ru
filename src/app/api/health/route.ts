import { recommendationPolicySummary } from "@/lib/recommendation-policy";
import { catalogProducts } from "@/lib/catalog";
import { NextResponse } from "next/server";
import { defaultProvider, providerInfo } from "@/lib/providers";
import { facets, meta } from "@/lib/providers/local";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    providers: providerInfo(),
    defaultProvider: defaultProvider().id,
    catalog: meta(),
    recommendationPolicy: recommendationPolicySummary(catalogProducts()),
    facets: facets(),
  });
}
