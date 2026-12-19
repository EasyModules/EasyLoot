import assert from "node:assert/strict";
import { test } from "node:test";
import { recognizeCreatureVocabulary } from "../scripts/identity/recognition.mjs";
import { enrichCreatureRecognition } from "../scripts/identity/structured-recognition.mjs";
import { readCreatureSignals } from "../scripts/integrations/creature-signals.mjs";
import { runtime, actor, plain } from "./helpers/runtime.mjs";
const base = name => recognizeCreatureVocabulary({ fields: [{ source: "name", value: name }] });

test("all five structured groups enrich recognition with provenance and no false lineage", () => {
  const source = actor("Unknown"); Object.assign(source.system.details, { treasure: { value: ["arcana", "armaments"] }, habitat: { value: [{ type: "underwater" }] } });
  source.system.resources = { legact: { max: 3 }, lair: { value: true, inside: false } };
  source.system.traits = { languages: { value: ["infernal"], communication: { telepathy: { value: 30, units: "ft" } } } };
  source.items = [{ id: "c1", type: "class", name: "Guerrier traduit", system: { identifier: "wizard", spellcasting: { progression: "full" } } }];
  const result = enrichCreatureRecognition(base(source.name), readCreatureSignals(source));
  assert.ok(result.profiles.includes("arcane")); assert.ok(result.affinities.includes("arcane")); assert.ok(result.affinities.includes("aquatic"));
  for (const id of ["treasure-armaments", "legendary", "lair-capable", "spellcasting-evidence", "language-evidence", "telepathic"]) assert.ok(result.modifiers.includes(id), id);
  assert.equal(result.profiles.includes("military"), false); assert.equal(result.families.includes("devil"), false); assert.equal(result.affinities.includes("infernal"), false);
  assert.equal(result.evidence.find(e => e.ruleId === "class.wizard").source, "items.class.c1.system.identifier");
});

test("unknown IDs and missing data do not grant profiles or accidentally use prototype properties", () => {
  const signals = { treasure: { source: "tags", tags: ["none", "custom"] }, classSpellcasting: { classes: [{ identifier: "constructor", name: "Wizard" }] }, habitat: { values: [{ type: "constructor" }, { type: "any" }] } };
  const result = enrichCreatureRecognition(base("Unknown"), signals);
  assert.equal(result.profiles.length, 0); assert.equal(result.modifiers.length, 0); assert.equal(result.affinities.length, 0);
  assert.equal(result.observations.length, 5);
  assert.deepEqual(enrichCreatureRecognition(base("Unknown"), {}).families, []);
});

test("custom habitat only recognizes affinity; language custom does not assert speech or sapience", () => {
  const source = actor("Unknown"); source.system.details.habitat = { value: [], custom: "Goblin King Forest" };
  source.system.traits = { languages: { value: [], custom: "understands Common but cannot speak" } };
  const result = enrichCreatureRecognition(base(source.name), readCreatureSignals(source));
  assert.ok(result.affinities.includes("forest")); assert.equal(result.families.length, 0); assert.equal(result.ranks.length, 0);
  assert.equal(result.modifiers.includes("language-evidence"), false);
  assert.ok(result.evidence.some(e => e.id === "forest" && e.kind === "text-inference"));
});

test("compound identity conflicts are exposed without overriding existing states", () => {
  const result = enrichCreatureRecognition(base("Skeleton Mage"), { classSpellcasting: { hasSpellcastingEvidence: true, spells: [{ id: "s1", level: 0 }] }, legendaryLair: { lair: false, insideLair: true } });
  assert.ok(result.modifiers.includes("mindless")); assert.ok(result.modifiers.includes("spellcasting-evidence"));
  assert.equal(result.modifiers.includes("leveled-spell-present"), false);
  assert.deepEqual(result.conflicts.map(c => c.id).sort(), ["inside-without-lair-capability", "mindless-with-spellcasting-evidence"]);
  assert.equal(Object.isFrozen(result.conflicts[0].sources), true);
});

test("structured class name fallback never creates a lineage and canonical ID wins", () => {
  const legacy = enrichCreatureRecognition(base("Unknown"), { classSpellcasting: { classes: [{ name: "Goblin Wizard Captain" }] } });
  assert.ok(legacy.profiles.includes("arcane")); assert.equal(legacy.families.length, 0); assert.equal(legacy.ranks.length, 0);
  const canonical = enrichCreatureRecognition(base("Unknown"), { classSpellcasting: { classes: [{ identifier: "cleric", name: "Wizard" }] } });
  assert.deepEqual(canonical.profiles, ["religious"]);
});

test("structured-rich Actor now changes generation while preserving source data", async () => {
  async function run(baseline) {
    const r = runtime({ baseline, seed: 42 }); r.piles();
    const source = actor("Goblin Captain");
    source.system.details.treasure = { value: ["arcana"] }; source.system.details.habitat = { value: [{ type: "underwater" }] };
    source.system.resources = { legact: { max: 3 }, lair: { value: true } };
    const before = JSON.stringify(source);
    const result = await r.invoke("generateLoot", { tokens: [r.token(source)], deleteTokens: false });
    assert.equal(JSON.stringify(source), before);
    return plain({ result, calls: r.calls, rngTrace: r.rngTrace });
  }
  const current = await run(false), previous = await run(true);
  assert.deepEqual(current.result, previous.result);
  assert.notDeepEqual(current.calls, previous.calls);
});
