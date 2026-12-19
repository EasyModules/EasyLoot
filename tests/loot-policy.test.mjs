import assert from "node:assert/strict";
import { test } from "node:test";
import { runtime, actor, plain, EMPTY_LOOT } from "./helpers/runtime.mjs";
import { resolveLootPolicy, policyEntryChance, policyAllowsEntry } from "../scripts/identity/loot-policy.mjs";
import { classifyCreature } from "../scripts/identity/classifier.mjs";
import { recognizeCreatureVocabulary } from "../scripts/identity/recognition.mjs";
import { createCurrencyGenerator } from "../scripts/generators/currency.mjs";
import { createRng } from "../scripts/core/rng.mjs";
import { createGemGenerator } from "../scripts/generators/gems.mjs";
import { createLootPlanBuilder } from "../scripts/services/loot-plan.mjs";
import { normalizeRunOptions } from "../scripts/core/configuration.mjs";
import { createRunContext } from "../scripts/core/context.mjs";
import { simulateBossRewards } from "./helpers/policy-simulation.mjs";
import { GEM_TABLES } from "../scripts/rules/gems.mjs";

function identity(name = "Plain", type = "humanoid", signals = {}) {
  return { ...classifyCreature({ name, creatureType: type }), recognition: recognizeCreatureVocabulary({ creatureType: type, fields: [{ source: "name", value: name }] }), signals };
}
const bossSignals = { legendaryLair: { legendary: true, lair: true, insideLair: true, legendaryActions: 3, legendaryResistances: 3 } };
const goldOnly = { cp: false, sp: false, ep: false, gp: true, pp: false };
test("policy owns collections; repeated boss capabilities and ranks do not stack", () => {
  const source = identity("Goblin Boss Captain King", "humanoid", bossSignals);
  const before = plain(source), effective = resolveLootPolicy(source, 5);
  assert.equal(effective.policy.moneyMultiplier, 1.3); assert.equal(effective.policy.qualityChanceBonus, 8);
  assert.equal(effective.policy.preferences.signetRing, 1.25);
  effective.profiles.add("test"); assert.deepEqual(plain(source), before);
  assert.equal(resolveLootPolicy(identity("Boss King Captain")).policy.boss, false);
});
test("new role and structured class reach generation without clearing legacy protections", () => {
  const source = identity("Elf Skirmisher");
  assert.ok(resolveLootPolicy(source).profiles.has("military"));
  const mage = identity("Mage"); mage.recognition = { ...mage.recognition, evidence: [{ dimension: "profiles", id: "arcane", kind: "structured" }] };
  assert.equal(resolveLootPolicy(mage).profileWeights.get("arcane"), 1);
  const skeleton = identity("Skeleton", "undead"); skeleton.recognition = { ...skeleton.recognition, profiles: ["arcane"] };
  assert.equal(resolveLootPolicy(skeleton).profiles.has("arcane"), false);
  const spawn = identity("Vampire Spawn", "undead"); spawn.recognition = { ...spawn.recognition, profiles: ["noble", "arcane"] };
  assert.equal(resolveLootPolicy(spawn).profiles.has("noble"), false);
});
test("treasure grants only mapped categories; affinity prefers eligible items and exclusions win", () => {
  const source = identity("Plain", "humanoid", { treasure: { tags: ["arcana", "armaments", "none"] } });
  source.recognition = { ...source.recognition, affinities: ["forest", "fire", "arcane"] };
  const effective = resolveLootPolicy(source);
  assert.equal(effective.profiles.has("military"), false);
  assert.equal(policyAllowsEntry(effective, { profiles: ["arcane"] }, "oldBook"), true);
  assert.equal(policyAllowsEntry(effective, { profiles: ["arcane"], excludeTypes: ["humanoid"] }, "oldBook"), false);
  assert.equal(policyEntryChance(10, "oldBook", { lootIdentity: effective }), 13.5);
  assert.equal(policyAllowsEntry(effective, { profiles: ["hunter"] }, "exoticFeather"), false);
  assert.ok(effective.policy.reasons.some(r => r.signal === "affinity:fire" && r.effect === "no-compatible-catalog-entry"));
});
test("boss currency survives failed chance, rounds floor to enabled denominations and respects wealth", () => {
  const currency = createCurrencyGenerator({ rng: createRng(() => 0.99999) });
  const effective = resolveLootPolicy(identity("Plain", "humanoid", bossSignals), 5);
  const poor = currency.generateCoins(5, "humanoid", goldOnly, "gp", { wealthLevel: "veryLow", lootIdentity: effective });
  const normal = currency.generateCoins(5, "humanoid", goldOnly, "gp", { wealthLevel: "normal", lootIdentity: effective });
  assert.ok(normal.gp >= 15); assert.ok(poor.gp < normal.gp);
  assert.equal(currency.generateCoins(5, "humanoid", goldOnly, "gp", { lootIdentity: resolveLootPolicy(identity()) }).gp, 0);
  const disabled = currency.generateCoins(5, "humanoid", EMPTY_LOOT.currencies, "gp", { lootIdentity: effective });
  assert.equal(Object.values(disabled).reduce((a, b) => a + b, 0), 0);
  const blocked = resolveLootPolicy(identity("Skeleton", "undead", bossSignals));
  assert.equal(currency.generateCoins(5, "undead", goldOnly, "gp", { lootIdentity: blocked }).gp, 0);
});
test("seeded boss simulations improve mean currency and special reward frequency", () => {
  const report = simulateBossRewards();
  assert.ok(report.meanGp.boss > report.meanGp.ordinary * 1.15);
  assert.ok(report.gemFrequency.boss > report.gemFrequency.ordinary);
  assert.equal(report.totals.boss.emptyCurrency, 0);
});
test("hooks-only and deselected narrative catalog do not receive legacy possessions", async () => {
  const r = runtime();
  const source = actor("Mage Captain"); source.system.resources = { legact: { max: 3 } };
  const raw = r.invoke("getLootIdentity", source, "humanoid");
  const selection = Object.fromEntries(Object.keys(r.evaluate("NARRATIVE_HOOK_CATALOG")).map(id => [id, false]));
  const options = r.invoke("normalizeRunOptions", { ...EMPTY_LOOT, narrativeHooks: true, itemSelections: { narrativeHooks: selection } });
  const plan = await r.invoke("buildLootPlan", { actor: source, cr: 2, creatureType: "humanoid", lootIdentity: raw, runOptions: options, runContext: { forceAllDrops: true, wealthLevel: "normal" } });
  assert.equal(plan.entries.length, 0); assert.equal(plan.minimumReward, "no-enabled-eligible-reward");
});
test("minimum gem fallback searches enabled CR tiers and never bypasses selection", () => {
  const key = entry => entry.nameKey.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const selection = Object.fromEntries(Object.values(GEM_TABLES).flat().map(entry => [key(entry), false]));
  const gem = createGemGenerator({ rng: createRng(() => 0.9999), getLocalizedEntryName: entry => entry.nameKey, localize: key => key, format: (key, values) => JSON.stringify(values), locale: () => "en", resolveCoreIcon: () => "icons/svg/item-bag.svg" });
  assert.equal(gem.createGemData(5, selection, { minimumRewardAttempt: true }), null);
  selection[key(GEM_TABLES[25][0])] = true;
  assert.equal(gem.createGemData(5, selection, { minimumRewardAttempt: true }).system.price.value, 5);
});
test("boss quality keeps CR limits for jewelry and owned spell scrolls", async () => {
  const r = runtime(), source = actor("Mage King", "humanoid", 0);
  source.system.resources = { legact: { max: 3 } };
  source.items = [{ name: "QA High Spell", type: "spell", system: { level: 9 } }];
  const effective = r.invoke("resolveLootPolicy", r.invoke("getLootIdentity", source, "humanoid"), 0);
  const context = { forceAllDrops: true, lootIdentity: effective };
  const jewelry = r.invoke("generateValuables", source, "humanoid", { rings: true, necklaces: true }, context);
  assert.ok(jewelry.length); assert.ok(jewelry.every(e => e.item.system.price.value <= 25));
  assert.equal(await r.invoke("generateSpellScroll", source, 0, context, "known"), null);
});
test("boss fallback adds one selected item when currency fails; disabled categories remain empty", async () => {
  const calls = [];
  const generators = Object.fromEntries(["generateGems", "generateValuables", "generateNarrativeLoot", "generateSupplies", "generateUtilityItems"].map(name => [name, () => []]));
  Object.assign(generators, { generatePotion: () => null, generateSpellScroll: () => null, generateCoins: () => ({ gp: 0 }), generateGems: (a, cr, type, ctx, selection) => { calls.push(ctx.forceAllDrops); return ctx.forceAllDrops && selection.allowed !== false ? [{ item: { name: "QA Gem", system: {} }, quantity: 1, source: "gem" }] : []; } });
  const build = createLootPlanBuilder({ generators, getNpcGear: async () => [] });
  const source = identity("Plain", "humanoid", bossSignals);
  async function run(options) { const runOptions = normalizeRunOptions(options); return build({ actor: {}, cr: 2, creatureType: "humanoid", lootIdentity: source, runOptions, runContext: createRunContext(false, runOptions) }); }
  const selected = await run({ ...EMPTY_LOOT, valuables: { gems: true }, itemSelections: { gems: { allowed: true } } });
  assert.equal(selected.entries.length, 1); assert.equal(selected.minimumReward, "item-fallback");
  assert.equal((await run(EMPTY_LOOT)).minimumReward, "no-enabled-eligible-reward");
  const excluded = await run({ ...EMPTY_LOOT, valuables: { gems: true }, itemSelections: { gems: { allowed: false } } });
  assert.equal(excluded.entries.length, 0);
});
test("all generators use one effective identity and generated documents keep language context", async () => {
  const r = runtime({ seed: 42 });
  const source = actor("Plain"); source.items = [{ id: "c1", name: "Translated", type: "class", system: { identifier: "wizard" } }];
  source.system.traits = { languages: { value: ["infernal"] } };
  const raw = r.invoke("getLootIdentity", source, "humanoid"), before = JSON.stringify(source);
  const options = r.invoke("normalizeRunOptions", { ...EMPTY_LOOT, narrativeItems: true });
  const plan = await r.invoke("buildLootPlan", { actor: source, cr: 2, creatureType: "humanoid", lootIdentity: raw, runOptions: options, runContext: { forceAllDrops: true, wealthLevel: "normal" } });
  assert.ok(plan.entries.some(e => e.source === "narrative-item:spellComponentsPouch"));
  const book = plan.entries.find(e => e.source === "narrative-item:oldBook");
  assert.deepEqual(plain(book.item.flags["easy-loot"].languageContext), ["infernal"]);
  assert.ok(book.item.system.description.value.includes("LanguageContext"));
  assert.equal(JSON.stringify(source), before); assert.equal(raw.profiles.has("arcane"), false);
});
test("public policy is isolated and boss decision is persisted on the generated pile", async () => {
  const r = runtime(); r.piles(); await r.emit("init"); await r.emit("ready");
  const source = actor("Plain", "humanoid", 5); source.system.resources = { legact: { max: 3 }, lair: { value: true } };
  const policy = r.game.easyLoot.getLootPolicy(source); policy.preferences.oldBook = 99;
  assert.equal(r.game.easyLoot.getLootPolicy(source).preferences.oldBook, undefined);
  await r.invoke("generateLoot", { tokens: [r.token(source)], ...EMPTY_LOOT, deleteTokens: false });
  const flag = r.calls.find(c => c[0] === "pile.token.flag" && c[1] === "rewardDecision");
  assert.equal(flag[2].minimumReward, "no-enabled-eligible-reward");
});
