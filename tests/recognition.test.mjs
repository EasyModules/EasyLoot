import assert from "node:assert/strict";
import { test } from "node:test";
import { recognizeCreatureVocabulary } from "../scripts/identity/recognition.mjs";
import { runtime, actor, plain } from "./helpers/runtime.mjs";
const recognize = (name, creatureType = "humanoid") => recognizeCreatureVocabulary({ creatureType, fields: [{ source: "name", value: name }] });

test("adds families, existing functions, rank and affinity with exact source", () => {
  const result = recognizeCreatureVocabulary({ fields: [{ source: "name", value: "Elf Captain Skirmisher" }, { source: "system.details.type.subtype", value: "Frost" }] });
  assert.ok(result.families.includes("elf")); assert.ok(result.profiles.includes("military"));
  assert.ok(result.ranks.includes("captain")); assert.ok(result.affinities.includes("frost"));
  assert.equal(result.evidence.find(e => e.id === "frost").source, "system.details.type.subtype");
  assert.equal(Object.isFrozen(result.evidence[0]), true);
});

test("compound words and aliases respect boundaries; theme does not become state", () => {
  assert.ok(recognize("Mind-Flayer").families.includes("mind-flayer"));
  assert.ok(recognize("Illithid").families.includes("mind-flayer"));
  assert.ok(recognize("Spectre").families.includes("specter"));
  assert.equal(recognize("Scorpion").families.includes("orc"), false);
  const shadow = recognize("Shadow Knight");
  assert.ok(shadow.affinities.includes("shadow")); assert.equal(shadow.modifiers.includes("incorporeal"), false);
  assert.equal(recognize("Guardian Naga").profiles.includes("military"), false);
});

test("beast titles do not grant professional profiles; ambiguous qualifiers stay observations", () => {
  assert.equal(recognize("Hunter Shark", "beast").profiles.length, 0);
  const result = recognize("Elder Master Scholar Dire Wolf", "beast");
  assert.equal(result.ranks.length, 0); assert.equal(result.profiles.length, 0);
  assert.deepEqual(result.observations.map(e => e.term).sort(), ["dire", "elder", "master", "scholar"]);
});

test("recognition is additive: legacy loot result and RNG are unchanged even for new terms", async () => {
  for (const name of ["Elf Skirmisher Captain Frost", "Shadow Knight", "Goblin Boss", "Summoned Golem", "Human Scholar"]) {
    async function run(baseline) {
      const r = runtime({ baseline, seed: 991 }); r.piles();
      const source = actor(name); const token = r.token(source);
      const result = await r.invoke("generateLoot", { tokens: [token], deleteTokens: false });
      return plain({ result, calls: r.calls, rngTrace: r.rngTrace });
    }
    assert.deepEqual(await run(false), await run(true), name);
  }
});

test("public recognition is isolated; structured habitat enriches recognition without changing legacy identity", async () => {
  const r = runtime(); r.piles(); await r.emit("init"); await r.emit("ready");
  const source = actor("Elf Captain"); source.system.details.habitat = { value: [{ type: "swamp" }] };
  const identity = r.game.easyLoot.getLootIdentity(source);
  assert.ok(identity.recognition.ranks.includes("captain")); assert.equal(identity.recognition.affinities.includes("swamp"), true);
  identity.recognition.ranks.length = 0;
  assert.ok(r.game.easyLoot.getLootIdentity(source).recognition.ranks.includes("captain"));
});
