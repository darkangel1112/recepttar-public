import assert from "node:assert/strict";
import test from "node:test";
import { decodeEntities, stripSiteName } from "../lib/recipe-text.ts";
import { parseRecipeIngredient } from "../lib/recipe-ingredient.ts";

test("decodes Hungarian letters written as HTML entities", () => {
  assert.equal(decodeEntities("&Eacute;desburgony&aacute;t h&#225;mozd &#xE9;s f&odblac;zd"), "Édesburgonyát hámozd és főzd");
  assert.equal(decodeEntities("só &amp; bors, &ismeretlen; &#99999999;"), "só & bors, &ismeretlen; &#99999999;");
});

test("removes only the site's own name from the recipe name", () => {
  const url = "https://www.mindmegette.hu/recept/x";
  assert.equal(stripSiteName("Frankfurti leves (alaprecept) | Mindmegette.hu", url), "Frankfurti leves (alaprecept)");
  assert.equal(stripSiteName("Leves - Mindmegette", url), "Leves");
  assert.equal(stripSiteName("Leves | Jó Konyha", "https://pelda.hu/x", "Jó konyha"), "Leves");
  assert.equal(stripSiteName("Leves | gyors változat", url), "Leves | gyors változat");
  assert.equal(stripSiteName("Almás-hagymás sertéssült", url), "Almás-hagymás sertéssült");
});

test("drops a meaningless zero amount", () => {
  assert.deepEqual(parseRecipeIngredient("0 ízlés szerint Só"), { amount: "", unit: "", name: "ízlés szerint Só" });
  assert.deepEqual(parseRecipeIngredient("0.5 tk Só"), { amount: "0.5", unit: "tk", name: "Só" });
  assert.deepEqual(parseRecipeIngredient("10 dkg Cukor"), { amount: "10", unit: "dkg", name: "Cukor" });
});
