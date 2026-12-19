import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runtime, actor, item, plain, BASELINE, sourceFor, EMPTY_LOOT } from "./helpers/runtime.mjs";
import { capture } from "./helpers/corpus.mjs";

const snapshot = JSON.parse(readFileSync(new URL("./fixtures/baseline-1.0.4.json", import.meta.url), "utf8"));

test("concurrent consumable generators preserve results and RNG order against the release", async () => {
  async function scenario(baseline, seed, forceAllDrops) {
    const r = runtime({ baseline, seed });
    for (const [name, type] of [["Potion of Healing", "consumable"], ["Torch", "equipment"], ["Rations", "consumable"]]) {
      const document = item(name, type); r.game.items.set(name, document);
    }
    const source = actor("Goblin Smith", "humanoid", 3);
    const context = { forceAllDrops, wealthLevel: "normal", lootIdentity: r.invoke("getLootIdentity", source, "humanoid") };
    const results = await Promise.all([
      r.invoke("generatePotion", 3, "humanoid", context),
      r.invoke("generateSupplies", source, 3, "humanoid", [], context, {}),
      r.invoke("generateSpellScroll", source, 3, context)
    ]);
    return plain({ results, rngTrace: r.rngTrace });
  }
  for (const seed of [1, 42, 991]) for (const forced of [false, true]) {
    assert.deepEqual(await scenario(false, seed, forced), await scenario(true, seed, forced));
  }
  const forced = await scenario(false, 42, true);
  assert.equal(forced.results[0]?.source, "potion");
  assert.equal(forced.results[1].length, 2);
  assert.equal(forced.results[2], null);
});

test("frozen corpus is tied to the release commit and remains reproducible", () => {
  assert.equal(snapshot.baseline, BASELINE);
  assert.equal(snapshot.sourceSha256, createHash("sha256").update(sourceFor(true)).digest("hex"));
  assert.deepEqual(capture({ baseline: true }), { identities: snapshot.identities, rewards: snapshot.rewards });
});
test("working runtime matches 10 identities and 90 seeded reward scenarios, including RNG consumption", () => {
  const current = capture();
  assert.deepEqual(current.identities, snapshot.identities);
  for (let index = 0; index < snapshot.rewards.length; index++) {
    assert.deepEqual(current.rewards[index], snapshot.rewards[index], `Reward scenario ${index}: ${snapshot.rewards[index].name}`);
  }
});

test("word boundaries reject substrings; normalization handles diacritics and compound identities", () => {
  const r = runtime();
  assert.equal(r.invoke("containsIdentityTerm", "scorpion", "orc"), false);
  assert.equal(r.invoke("containsIdentityTerm", "orc captain", "orc"), true);
  assert.equal(r.invoke("normalizeIdentityText", "GÓBLIN-Captain (Variant 2024)"), "goblin captain");
});
test("family context and secondary roles retain their existing weights", () => {
  const r = runtime();
  const id = r.invoke("getLootIdentity", actor("Goblin Smith"), "humanoid");
  assert.equal(id.profileWeights.get("tribal"), 1);
  assert.equal(id.profileWeights.get("artisan"), 0.6);
  assert.equal(r.invoke("profileMatchStrength", id, ["artisan"]), 0.6);
});
test("inclusive identity dimensions are OR; exclusions override matching profiles", () => {
  const r = runtime(), identity = r.invoke("getLootIdentity", actor("Goblin Smith"), "humanoid");
  assert.equal(r.invoke("identityMatches", identity, { families: ["dragon"], profiles: ["artisan"] }), true);
  assert.equal(r.invoke("identityMatches", identity, { profiles: ["artisan"], excludeFamilies: ["goblin"] }), false);
  assert.equal(r.invoke("identityMatches", identity, { excludeTypes: ["humanoid"] }), false);
});
test("fractional CR, legacy automatic setting and explicit selections survive normalization", () => {
  const r = runtime();
  assert.equal(r.invoke("normalizeCR", "1/8"), 0.125);
  assert.equal(r.invoke("normalizeCR", "invalid"), 0);
  const value = plain(r.invoke("normalizeRunOptions", { automaticLootOnDeath: true, deleteTokens: false, itemSelections: { narrativeItems: { candle: false } }, lootIcon: "worlds/synthetic/custom.webp" }));
  assert.equal(value.automaticLootMode, "death");
  assert.equal(value.deleteTokens, false);
  assert.equal(value.itemSelections.narrativeItems.candle, false);
  assert.equal(value.lootIcon, "worlds/synthetic/custom.webp");
  assert.equal(r.invoke("normalizeRunOptions", { automaticLootMode: "off", automaticLootOnDeath: true }).automaticLootMode, "off");
});
test("chance zero remains impossible in forced preview; forceAllDrops avoids drawing RNG", () => {
  const r = runtime();
  assert.equal(r.invoke("chance", 0, { forceAllDrops: true }), false);
  assert.equal(r.invoke("chance", 1, { forceAllDrops: true }), true);
  assert.equal(r.rngTrace.length, 0);
  r.invoke("chance", 50);
  assert.equal(r.rngTrace.length, 1);
});
test("settings registration and legacy migration preserve selected items and custom icon", async () => {
  const r = runtime({ configuration: { automaticLootOnDeath: true, deleteTokens: false, lootIcon: "worlds/synthetic/icon.webp", itemSelections: { supplies: { torch: false } } } });
  await r.emit("init"); await r.emit("ready");
  const config = r.settings.get("easy-loot.lootConfiguration");
  assert.equal(config.automaticLootMode, "death");
  assert.equal(config.itemSelections.supplies.torch, false);
  assert.equal(config.lootIcon, "worlds/synthetic/icon.webp");
  assert.equal(config.deleteTokens, false);
  assert.equal(r.game.easyLoot, r.game.autoLoot);
  assert.equal(r.game.modules.get("easy-loot").api, r.game.easyLoot);
  assert.equal(r.game.easyLoot.version, "2.0.0");
  for (const key of ["generate", "generateLoot", "testDrops", "getLootIdentity", "getConfiguration", "saveConfiguration", "openConfig"]) assert.equal(typeof r.game.easyLoot[key], "function");
  assert.equal(r.hooks.get("updateActor").length, 1);
  assert.equal(r.game.macros.size, 2);
  await r.invoke("ensureWorldMacros");
  assert.equal(r.game.macros.size, 2);
});
test("world item exact overrides and disabled compendium sources remain respected", async () => {
  const r = runtime();
  const worldItem = item("Synthetic Rope"); r.game.items.set(worldItem.id, worldItem);
  assert.equal(await r.invoke("findItemDocument", "Synthetic Rope", { type: "tool" }), worldItem);
  const pack = { collection: "synthetic.disabled", documentName: "Item", metadata: {}, getIndex: async () => [{ _id: "i1", name: "Synthetic Shovel", type: "tool" }], getDocument: async () => { assert.fail("Disabled source must not resolve documents"); } };
  r.game.packs.push(pack);
  r.settings.set("dnd5e.packSourceConfiguration", { "synthetic.disabled": false });
  assert.equal(await r.invoke("findItemDocument", "Synthetic Shovel", { type: "tool" }), null);
});
test("source priorities follow configured 2014/2024 edition rather than names alone", () => {
  const r = runtime();
  const legacy = { collection: "dnd5e.items", metadata: { packageName: "dnd5e" } };
  const modern = { collection: "dnd5e.equipment24", metadata: { packageName: "dnd5e" } };
  assert.ok(r.invoke("getSourcePriority", modern, null, "2024") < r.invoke("getSourcePriority", legacy, null, "2024"));
  assert.ok(r.invoke("getSourcePriority", legacy, null, "2014") < r.invoke("getSourcePriority", modern, null, "2014"));
});
test("native NPC gear preserves quantity and document semantics; features and natural attacks are excluded", async () => {
  const r = runtime();
  const physical = item("Synthetic Blade", "weapon", { system: { quantity: 3, properties: ["gear"], activities: { a: { type: "attack" } }, source: { rules: "2014" } } });
  const carried = item("Synthetic Blade", "weapon", { system: { quantity: 3, properties: ["gear"], asGear: async () => physical } });
  const source = actor("Goblin", "humanoid", 1, { items: [carried, item("Synthetic Spell", "spell"), item("Synthetic Feature", "feat"), item("Bite", "weapon")] });
  const before = physical.toObject();
  const result = plain(await r.invoke("getNpcGear", source));
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 3);
  assert.equal(result[0].source, "dnd5e-native-gear");
  assert.deepEqual(result[0].item.system.activities, before.system.activities);
  assert.equal(result[0].item.system.source.rules, "2014");
  assert.deepEqual(physical.toObject(), before);
});
test("pile payload remaps containers and never mutates source item data", () => {
  const r = runtime();
  const entries = [{ item: { name: "Bag", system: { container: "" } }, sourceItemId: "bag", quantity: 1 }, { item: { name: "Tool", system: { container: "bag" } }, sourceItemId: "tool", sourceContainerId: "bag", quantity: 2 }];
  const before = structuredClone(entries);
  const result = plain(r.invoke("prepareItemPilePayload", entries));
  assert.equal(result[1].item.system.container, result[0].item._id);
  assert.notEqual(result[0].item._id, result[1].item._id);
  assert.deepEqual(entries, before);
});

for (const [kind, properties] of [["character", { type: "character" }], ["player owner", { ownership: { player: 3 } }], ["hasPlayerOwner", { hasPlayerOwner: true }]]) {
  test(`manual generation protects ${kind} without creating pile or deleting token`, async () => {
    const r = runtime(); r.piles();
    const result = await r.invoke("generateLoot", { tokens: [r.token(actor("Protected", "humanoid", 1, properties))], ...EMPTY_LOOT, deleteTokens: true });
    assert.equal(result.skippedCount, 1);
    assert.equal(r.calls.some(call => ["pile.create", "source.delete"].includes(call[0])), false);
  });
}
test("empty eligible generation keeps a searchable pile; deletion happens after finalization", async () => {
  const r = runtime(); r.piles();
  const result = await r.invoke("generateLoot", { tokens: [r.token()], ...EMPTY_LOOT, deleteTokens: true });
  assert.equal(result.successCount, 1);
  assert.equal(r.calls.find(call => call[0] === "pile.create")[1].itemPileFlags.deleteWhenEmpty, false);
  assert.ok(r.calls.findIndex(call => call[0] === "source.delete") > r.calls.findIndex(call => call[0] === "pile.token.flag"));
});
for (const fail of ["create", "items", "coins", "finalize"]) {
  test(`failure during ${fail} preserves source token`, async () => {
    const r = runtime({ seed: 42 }); r.piles({ fail });
    const source = actor("Goblin", "humanoid", 2, { items: [item("Synthetic Gear", "tool", { system: { quantity: 1, properties: ["gear"] } })] });
    const result = await r.invoke("generateLoot", { tokens: [r.token(source)], ...EMPTY_LOOT, currencies: { gp: true }, carryingItems: true, forceAllDrops: true, deleteTokens: true });
    assert.equal(result.failureCount, 1);
    assert.equal(r.calls.some(call => call[0] === "source.delete"), false);
  });
}
for (const [name, type] of [["Synthetic Wolf", "beast"], ["Synthetic Flame", "elemental"], ["Ghost", "undead"]]) {
  test(`KNOWN BASELINE BEHAVIOR: skipped ${name} is deleted when deleteTokens is true, without pile`, async () => {
    const r = runtime(); r.piles();
    const result = await r.invoke("generateLoot", { tokens: [r.token(actor(name, type))], ...EMPTY_LOOT, deleteTokens: true });
    assert.equal(result.skippedCount, 1);
    assert.equal(r.calls.some(call => call[0] === "source.delete"), true);
    assert.equal(r.calls.some(call => call[0] === "pile.create"), false);
  });
}
test("intelligent elemental exception remains eligible", async () => {
  const r = runtime(); r.piles();
  const result = await r.invoke("generateLoot", { tokens: [r.token(actor("Dao", "elemental"))], ...EMPTY_LOOT, deleteTokens: false });
  assert.equal(result.successCount, 1);
});
test("manual generation rejects a non-GM and missing dependencies", async () => {
  const r = runtime(); r.piles(); const token = r.token();
  r.game.user = r.game.users.get("player");
  assert.equal((await r.invoke("generateLoot", { tokens: [token] })).cancelled, true);
  r.game.user = r.game.users.get("gm"); r.game.modules.get("item-piles").active = false;
  assert.equal((await r.invoke("generateLoot", { tokens: [token] })).cancelled, true);
  assert.equal(r.calls.some(call => call[0] === "pile.create"), false);
});
test("single-GM authority and linked Actor exclusion gate automatic generation", async () => {
  const r = runtime({ configuration: { ...EMPTY_LOOT, automaticLootMode: "death", deleteTokens: false } }); r.piles();
  const source = actor(); r.token(source, true);
  await r.invoke("processAutomaticLootDeath", source, 10);
  assert.equal(r.calls.some(call => call[0] === "pile.create"), false);
  r.token(source, false); r.game.user = { id: "secondary", isGM: true };
  await r.invoke("processAutomaticLootDeath", source, 10);
  assert.equal(r.calls.some(call => call[0] === "pile.create"), false);
  r.game.user = r.game.users.get("gm");
  await r.invoke("processAutomaticLootDeath", source, 10);
  assert.equal(r.calls.filter(call => call[0] === "pile.create").length, 1);
});
test("overlapping death operations produce one pile; failed operation releases the lock", async () => {
  const r = runtime({ configuration: { ...EMPTY_LOOT, automaticLootMode: "death", deleteTokens: false } });
  let release; const gate = new Promise(resolve => { release = resolve; });
  r.piles({ gate, fail: "create" }); const source = actor(); r.token(source);
  const first = r.invoke("processAutomaticLootDeath", source, 10);
  await r.invoke("processAutomaticLootDeath", source, 10);
  release(); await first;
  assert.equal(r.calls.filter(call => call[0] === "pile.create").length, 1);
  assert.equal(r.evaluate("automation.inspectState().processing"), 0);
  r.piles(); await r.invoke("processAutomaticLootDeath", source, 10);
  assert.equal(r.calls.filter(call => call[0] === "pile.create").length, 2);
});
test("combat-end snapshot processes dead unlinked NPC once and skips living/linked/protected actors", async () => {
  const r = runtime({ configuration: { ...EMPTY_LOOT, automaticLootMode: "combat-end", deleteTokens: false } }); r.piles();
  const tokens = [r.token(), r.token(actor("Living", "humanoid", 1, { system: { details: { type: { value: "humanoid" }, cr: 1 }, attributes: { hp: { value: 5 } } } })), r.token(actor("Linked"), true), r.token(actor("Player", "humanoid", 1, { type: "character" }))];
  const combat = { id: "combat1", combatants: tokens.map(token => ({ token: token.document })) };
  r.invoke("snapshotCombatEndCandidates", combat);
  await r.invoke("processCombatEndLoot", combat); await r.invoke("processCombatEndLoot", combat);
  assert.equal(r.calls.filter(call => call[0] === "pile.create").length, 1);
  assert.equal(r.evaluate("automation.inspectState().snapshots"), 0);
});
