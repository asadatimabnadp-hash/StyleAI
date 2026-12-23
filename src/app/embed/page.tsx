import React from "react";
import { CURATED_CATALOG } from "@/lib/catalog";
import { EmbedWidgetClient } from "@/components/EmbedWidgetClient";

interface EmbedPageProps {
  searchParams: Promise<{
    garment?: string;
    theme?: string;
  }>;
}

export default async function EmbedPage({ searchParams }: EmbedPageProps) {
  const params = await searchParams;
  const garment =
    CURATED_CATALOG.find((item) => item.id === params.garment) ??
    CURATED_CATALOG[2] ??
    CURATED_CATALOG[0];
  const theme = params.theme === "light" ? "light" : "dark";

  return <EmbedWidgetClient garment={garment} theme={theme} />;
}
