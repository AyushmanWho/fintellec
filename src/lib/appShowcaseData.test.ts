import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_SHOWCASE_SCREENS,
  FINTELLEC_TERMS_CLAUSES,
  TERMS_METADATA,
  selectShowcaseScreen,
} from "./appShowcaseData";

test("APP_SHOWCASE_SCREENS contains all three verified mobile product screens with valid image paths", () => {
  assert.equal(APP_SHOWCASE_SCREENS.length, 3);
  const ids = APP_SHOWCASE_SCREENS.map((s) => s.id);
  assert.deepEqual(ids, ["wallet", "dashboard", "analytics"]);
  for (const screen of APP_SHOWCASE_SCREENS) {
    assert.ok(screen.imageSrc.startsWith("/assets/aistudio/"));
    assert.ok(screen.imageAlt.length > 20);
  }
  assert.equal(selectShowcaseScreen(APP_SHOWCASE_SCREENS, "analytics").id, "analytics");
});

test("FINTELLEC_TERMS_CLAUSES includes all 9 clauses and official metadata from the app terms", () => {
  assert.equal(FINTELLEC_TERMS_CLAUSES.length, 9);
  assert.equal(TERMS_METADATA.effectiveDate, "November 16, 2026");
  assert.equal(TERMS_METADATA.supportEmail, "support@fintellec.in");
  assert.ok(FINTELLEC_TERMS_CLAUSES[1].body.includes("SEBI-registered"));
  assert.ok(FINTELLEC_TERMS_CLAUSES[2].body.includes("Argon2id"));
  assert.ok(FINTELLEC_TERMS_CLAUSES[8].body.includes("Uttar Pradesh, India"));
  assert.ok(FINTELLEC_TERMS_CLAUSES[8].body.includes("support@fintellec.in"));
});
