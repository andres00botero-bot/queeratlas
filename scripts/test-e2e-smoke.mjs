import { readFileSync } from "node:fs";

import { resolveEventOpenIntent } from "../src/features/events/eventOpenGuards.js";
import { citySelectionPath } from "../src/lib/cityRouting.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function readSource(relativePath) {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8");
}

function testEventsOpenFlow() {
  const offgrid = resolveEventOpenIntent({ id: "off-1", isGlobal: true, city: "global" });
  assert(offgrid.kind === "offgrid", "events flow: global events should open off-grid section intent");

  const cityIntent = resolveEventOpenIntent({ id: "e-city", isGlobal: false, city: "new york" });
  assert(cityIntent.kind === "city", "events flow: city events should resolve city intent");
  const cityPath = citySelectionPath(cityIntent.city, { eventId: cityIntent.id });
  assert(cityPath === "/new_york?eventId=e-city", "events flow: city intent should deep-link to selected event");

  const noIntent = resolveEventOpenIntent({ id: "", isGlobal: false, city: "berlin" });
  assert(noIntent.kind === "none", "events flow: missing id should not produce open intent");

  const source = readSource("src/app/events/EventsPageClient.js");
  const openEventBlock = source.match(/const openEvent = \(event\) => \{[\s\S]*?\n  \};/);
  assert(Boolean(openEventBlock), "events flow: openEvent handler should exist");
  if (openEventBlock) {
    assert(
      !/event\.link|window\.open|location\.href/.test(openEventBlock[0]),
      "events flow: openEvent handler should not bypass to official link automatically"
    );
    assert(
      openEventBlock[0].includes("router.push(citySelectionPath(intent.city, { eventId: intent.id }))"),
      "events flow: openEvent handler should route city events to city deep-link"
    );
  }
}

function testNowAdminFlowWiring() {
  const source = readSource("src/app/now/NowPageClient.js");
  assert(
    source.includes("openEditNewsComposer"),
    "now admin flow: news edit entry point should exist"
  );
  assert(
    source.includes('t("now.updateNews", "Update news")') && source.includes('t("now.publishNews", "Publish news")'),
    "now admin flow: composer should support both create and update labels"
  );
  assert(
    source.includes("adminForm.date || preservedEditDate"),
    "now admin flow: editing should preserve existing publish date when date field is unchanged"
  );
  assert(
    source.includes("moveRankingDraftItem") && source.includes("saveRankingDraft"),
    "now admin flow: ranking editor controls should remain available"
  );
}

function run() {

  testEventsOpenFlow();
  testNowAdminFlowWiring();

  if (failures.length > 0) {
    console.error("E2E smoke test failed:");
    failures.forEach((failure) => console.error(`- ${failure}`));
    process.exit(1);
  }

  console.log("E2E smoke test passed.");
}

run();
