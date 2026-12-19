import assert from "node:assert/strict";
import { test } from "node:test";
import { readCreatureSignals } from "../scripts/integrations/creature-signals.mjs";
import { runtime, actor, plain } from "./helpers/runtime.mjs";

test("missing evidence stays unknown without guessing from name or CR", () => {
  const signals = readCreatureSignals({ name: "Ancient Legendary Mage", system: {}, items: [] });
  assert.equal(signals.treasure.available, false);
  assert.equal(signals.legendaryLair.legendary, null);
  assert.equal(signals.legendaryLair.lair, null);
  assert.equal(signals.classSpellcasting.hasSpellcastingEvidence, false);
  assert.equal(signals.communication.available, false);
  assert.equal(signals.habitat.available, false);
});

test("reads all five structured groups, including sets, habitat subtypes, classes and pact", () => {
  const source = { system: {
    details: { treasure: { value: new Set(["arcana", "individual"]) }, habitat: { value: [{ type: "forest", subtype: "underdark" }], custom: "Private custom habitat" } },
    resources: { legact: { max: 3, spent: 3 }, legres: { max: 1 }, lair: { value: true, inside: false } },
    traits: { languages: { value: new Set(["common"]), custom: "understands only", communication: { telepathy: { value: 120, units: "ft" } } } },
    attributes: { spellcasting: "int" }, spells: { spell1: { max: 2, value: 0 }, pact: { max: 1, level: 3 } }
  }, items: [{ id: "c", type: "class", name: "Translated Class", system: { identifier: "wizard", levels: 4, spellcasting: { progression: "full" } } }, { id: "s", type: "spell", system: { level: 2 } }] };
  const result = readCreatureSignals(source);
  assert.deepEqual(result.treasure.tags, ["arcana", "individual"]);
  assert.equal(result.legendaryLair.legendary, true); assert.equal(result.legendaryLair.insideLair, false);
  assert.equal(result.classSpellcasting.classes[0].identifier, "wizard");
  assert.equal(result.classSpellcasting.hasLeveledSpell, true); assert.equal(result.classSpellcasting.slots.length, 2);
  assert.equal(result.communication.modes[0].range, 120);
  assert.equal(result.habitat.values[0].subtype, "underdark");
  assert.equal(Object.isFrozen(result.habitat.values[0]), true);
  source.system.details.habitat.value[0].type = "desert";
  assert.equal(result.habitat.values[0].type, "forest");
});

test("empty tags are not None, cantrip evidence is not a leveled spell, custom text is not parsed", () => {
  const result = readCreatureSignals({ system: { details: { treasure: { value: [] }, environment: "old custom region" }, traits: { languages: { value: [], custom: "cannot speak" } } }, items: [{ type: "spell", system: { level: 0 } }] });
  assert.equal(result.treasure.available, true); assert.deepEqual(result.treasure.tags, []);
  assert.equal(result.classSpellcasting.hasSpellcastingEvidence, true); assert.equal(result.classSpellcasting.hasLeveledSpell, false);
  assert.equal(result.communication.hasStructuredEvidence, false);
  assert.equal(result.habitat.source, "system.details.environment");
});

test("signals reach generation identity and public API without changing legacy profiles", async () => {
  const r = runtime(); r.piles(); await r.emit("init"); await r.emit("ready");
  const source = actor(); source.system.details.treasure = { value: ["implements"] };
  const identity = r.invoke("getLootIdentity", source, "humanoid");
  assert.deepEqual(plain(identity.signals.treasure.tags), ["implements"]);
  assert.equal(identity.profileWeights.get("artisan"), 0.6);
  const publicIdentity = r.game.easyLoot.getLootIdentity(source);
  publicIdentity.signals.treasure.tags.push("arcana");
  assert.deepEqual(plain(r.game.easyLoot.getLootIdentity(source).signals.treasure.tags), ["implements"]);
});
