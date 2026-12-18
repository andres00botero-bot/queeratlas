import { getPageSitemapEntries } from "@/lib/seo/sitemapEntries";
import { buildUrlSetXml, sitemapUnavailableResponse, xmlResponse } from "@/lib/seo/sitemapXml";
import { loadSeoEntityInventory } from "@/lib/seo/entityInventory";

export const dynamic = "force-dynamic";

export async function GET() {
  const inventory = await loadSeoEntityInventory();
  if (inventory.partial) return sitemapUnavailableResponse();
  return xmlResponse(buildUrlSetXml(await getPageSitemapEntries()));
}
