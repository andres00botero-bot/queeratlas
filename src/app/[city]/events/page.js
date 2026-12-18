import { notFound, permanentRedirect } from "next/navigation";
import { getCityRegistryEntry } from "@/lib/server/cityRegistry";
import { normalizeCityKey } from "@/features/city/checkinFeature";
import { headers } from "next/headers";
import { normalizeLocale } from "@/lib/i18n/locales";
import { localePath } from "@/lib/seo/localizedSeo";
import { cityPath } from "@/lib/cityRouting";

export default async function CityEventsRedirectPage({ params }) {
  const resolvedParams = await params;
  const city = normalizeCityKey(resolvedParams?.city);

  if (!(await getCityRegistryEntry(city))) {
    notFound();
  }

  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  permanentRedirect(`${localePath(cityPath(city), locale)}?section=events`);
}
