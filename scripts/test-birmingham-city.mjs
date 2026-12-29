import assert from "node:assert/strict";
import { cityCoreConfig } from "../src/lib/cityCore.js";
import { cityConfig } from "../src/lib/cities.js";
import { cityGuideConfig } from "../src/lib/cityGuides.js";
import { getLocalizedCityGuide, hasLocalizedCityGuide } from "../src/lib/cityGuideTranslations.js";
import { getCityHeroCopy } from "../src/features/city/cityHeroCopy.js";
import { getCityGuideResearch } from "../src/lib/cityGuideResearch.js";
import { citySearchLocales } from "../src/lib/seo/cityLocaleIndexing.js";
import { getCityExperiences, getExperienceAffiliateLink } from "../src/lib/cityExperiences.js";
import { getCityExperiencesCopy } from "../src/lib/i18n/cityExperiences.js";
import { BIRMINGHAM_COPY } from "../src/lib/cityBirmingham.js";

const locales = ["en", "es", "fr", "de", "pt"];
assert.equal(cityCoreConfig.birmingham.country, "United Kingdom");
assert.deepEqual(cityConfig.birmingham.center, cityCoreConfig.birmingham.center);
assert.equal(cityGuideConfig.birmingham.length, 5);
assert.deepEqual(new Set(citySearchLocales("birmingham")), new Set(locales));
assert.ok(getCityGuideResearch("birmingham").sources.length >= 5);
const experiences = getCityExperiences("birmingham");
assert.equal(experiences.length, 4);
assert.equal(new Set(experiences.map(item => item.id)).size, 4);
for (const locale of locales) {
  assert.ok(hasLocalizedCityGuide("birmingham", locale));
  const guide = getLocalizedCityGuide("birmingham", locale);
  assert.equal(guide.length, 5);
  assert.ok(guide.every(item => item.title && item.text.length > 100));
  const hero = getCityHeroCopy("birmingham", locale);
  assert.ok(["hook", "status", "crowd", "intro"].every(field => hero[field]));
  assert.ok(BIRMINGHAM_COPY[locale].metaDescription.includes("Birmingham"));
  if (locale !== "en") {
    assert.notEqual(hero.intro, getCityHeroCopy("birmingham", "en").intro);
    assert.notEqual(guide[0].text, cityGuideConfig.birmingham[0].text);
  }
  const copy = getCityExperiencesCopy(locale, "birmingham");
  assert.ok(copy.title.includes("Birmingham"));
  for (const experience of experiences) {
    assert.ok(copy[experience.id]?.title && copy[experience.id]?.description && copy[experience.id]?.note);
    const affiliate = new URL(getExperienceAffiliateLink("birmingham", experience.id, locale));
    assert.equal(affiliate.hostname, "www.kqzyfj.com");
    assert.ok(affiliate.searchParams.get("sid").startsWith("experiences_birmingham_"));
    const destination = new URL(affiliate.searchParams.get("url"));
    assert.equal(destination.hostname, "www.booking.com");
    assert.ok(destination.pathname.startsWith("/attractions/gb/"));
    assert.equal(destination.searchParams.get("lang"), locale === "en" ? "en-gb" : locale);
  }
}
console.log("Birmingham: city registration, five complete locales, research, search eligibility and 20 CJ experience links passed.");
