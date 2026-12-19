import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyCreature, identityMatches, profileMatchStrength, isGoblinoidFeyName } from "../scripts/identity/classifier.mjs";
import { CREATURE_FAMILY_RULES, LOOT_PROFILE_TERMS } from "../scripts/rules/identity.mjs";
import { runtime, actor, plain } from "./helpers/runtime.mjs";

test("pure classifier preserves every current family term and role term against 1.0.4", () => {
  const reference = runtime({ baseline: true });
  const terms = new Set([...CREATURE_FAMILY_RULES.flatMap(rule => rule.terms), ...Object.values(LOOT_PROFILE_TERMS).flat()]);
  for (const name of terms) {
    for (const creatureType of ["humanoid", "fey", "undead"]) {
      assert.deepEqual(plain(classifyCreature({ name, creatureType })), plain(reference.invoke("getLootIdentity", actor(name, creatureType), creatureType)), `${name}/${creatureType}`);
    }
  }
});

test("dnd5e identity adapter preserves string/object/missing types and all subtype signals", () => {
  const reference = runtime({ baseline: true }), current = runtime();
  for (const details of [{}, { type: " FEY " }, { type: { value: " HUMANOID ", subtype: "Dárk-Elf", custom: "Smith" }, race: "Traveler", species: "Alchemist" }, { type: { custom: "Dao" } }, { type: { value: "undead", subtype: "Vampire Spawn" } }]) {
    const source = actor("Synthetic", "humanoid", 1, { system: { details } });
    for (const fn of ["getCreatureType", "getCreatureSubtype"]) assert.deepEqual(current.invoke(fn, source), reference.invoke(fn, source));
    const type = reference.invoke("getCreatureType", source);
    const identity = plain(current.invoke("getLootIdentity", source, type));
    assert.ok(identity.signals); delete identity.signals; delete identity.recognition;
    assert.deepEqual(identity, plain(reference.invoke("getLootIdentity", source, type)));
  }
});

test("compound families retain overlap and specific exceptions", () => {
  const mummy = classifyCreature({ name: "Mummy Lord", creatureType: "undead" });
  assert.ok(mummy.families.has("mummy-lord") && mummy.families.has("mummy"));
  const spawn = classifyCreature({ name: "Vampire Spawn", creatureType: "undead" });
  assert.ok(spawn.families.has("vampire") && spawn.families.has("vampire-spawn"));
  assert.equal(spawn.profiles.has("noble"), false);
  assert.equal(spawn.profileWeights.has("arcane"), false);
  assert.equal(classifyCreature({ name: "Lemure Captain", creatureType: "fiend" }).profiles.size, 0);
  assert.ok(classifyCreature({ name: "Dao", creatureType: "elemental" }).families.has("dao"));
});

test("word boundaries, accents and sparse inputs preserve established defaults", () => {
  assert.equal(classifyCreature({ name: "Scorpion", creatureType: "beast" }).families.has("orc"), false);
  assert.ok(classifyCreature({ name: "DÁRK-ELF (Variant 2024)", creatureType: "humanoid" }).families.has("drow"));
  assert.equal(classifyCreature().profiles.size, 0);
  assert.equal(profileMatchStrength(classifyCreature({ creatureType: "humanoid" }), ["commoner"]), 0.7);
  assert.equal(profileMatchStrength(classifyCreature({ creatureType: "giant" }), ["tribal"]), 0.8);
  // This legacy exception intentionally uses substring matching, unlike families.
  assert.equal(isGoblinoidFeyName("Goblinette", "fey"), true);
});

test("classifier does not mutate input; repeated calls own independent collections", () => {
  const input = Object.freeze({ name: "Goblin Smith", subtype: "", creatureType: "humanoid" });
  const first = classifyCreature(input), second = classifyCreature(input);
  assert.equal(profileMatchStrength(first, ["artisan"]), 0.6);
  first.profiles.clear(); first.families.clear(); first.profileWeights.clear();
  assert.ok(second.profiles.has("artisan"));
  assert.ok(second.families.has("goblin"));
  assert.equal(Object.isFrozen(second), true);
});

test("matching retains OR semantics and exclusions take precedence", () => {
  const identity = classifyCreature({ name: "Goblin Smith", creatureType: "humanoid" });
  assert.equal(identityMatches(identity, { families: ["dragon"], profiles: ["artisan"] }), true);
  assert.equal(identityMatches(identity, { profiles: ["artisan"], excludeFamilies: ["goblin"] }), false);
  assert.equal(identityMatches(identity, { excludeTypes: ["humanoid"] }), false);
  assert.equal(identityMatches(identity, {}), true);
});
