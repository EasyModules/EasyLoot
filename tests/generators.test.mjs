import assert from "node:assert/strict";
import { test } from "node:test";
import { createLootPlanBuilder } from "../scripts/services/loot-plan.mjs";
import { createLootMaterializer } from "../scripts/services/materialize.mjs";
import { createLootGenerators } from "../scripts/services/generators.mjs";
import { normalizeRunOptions } from "../scripts/core/configuration.mjs";
import { createRunContext } from "../scripts/core/context.mjs";

test("generator composition imports without Foundry globals", () => {
  assert.equal(typeof createLootGenerators, "function");
  assert.equal(globalThis.game, undefined);
});

test("plan preserves generator start order, waits for parallel lookups and orders payload", async () => {
  const calls = [], pending = {};
  const item = name => ({ name });
  const immediate = name => () => { calls.push(name); return [item(name)]; };
  const delayed = (name, array) => () => {
    calls.push(name);
    return new Promise(resolve => { pending[name] = () => resolve(array ? [item(name)] : item(name)); });
  };
  const build = createLootPlanBuilder({
    getNpcGear: async () => { calls.push("gear"); return [item("gear")]; },
    generators: {
      generateGems: immediate("gems"), generateValuables: immediate("valuables"),
      generateNarrativeLoot: immediate("narrative"), generatePotion: delayed("potion", false),
      generateSupplies: delayed("supplies", true), generateSpellScroll: delayed("scroll", false),
      generateUtilityItems: immediate("utility"),
      generateCoins: () => { calls.push("coins"); return { gp: 2 }; }
    }
  });
  const runOptions = normalizeRunOptions({ carryingItems: true, healingPotions: true, supplies: true, spellScrolls: true, narrativeItems: true });
  const result = build({ actor: {}, cr: 2, creatureType: "humanoid", lootIdentity: { modifiers: new Set() }, runOptions, runContext: createRunContext(false, runOptions) });
  await Promise.resolve();
  assert.deepEqual(calls, ["gear", "gems", "valuables", "narrative", "potion", "supplies", "scroll"]);
  pending.scroll(); pending.supplies(); pending.potion();
  const plan = await result;
  assert.deepEqual(calls.slice(-2), ["utility", "coins"]);
  assert.deepEqual(plan.entries.map(entry => entry.name), ["gear", "gems", "valuables", "narrative", "potion", "supplies", "utility", "scroll"]);
  assert.equal(plan.generatedEmpty, false);
  assert.equal(Object.isFrozen(plan), true);
});

test("materialization finalizes in order and stops at a failed write", async () => {
  for (const failure of [null, "items", "coins", "appearance", "mark"]) {
    const calls = [];
    const step = name => async () => { calls.push(name); if (name === failure) throw new Error(name); };
    const pile = { id: "pile" };
    const materialize = createLootMaterializer({
      createEmptyPile: async (token, options) => { calls.push("create"); assert.equal(options.deleteWhenEmpty, false); assert.equal(options.placeBelow, true); return pile; },
      cleanPileState: step("clean"), addItemsToPile: step("items"), addCoinsToPile: step("coins"), enforcePileAppearance: step("appearance"), markEasyLootPile: step("mark")
    });
    const operation = materialize({}, { entries: [], coins: { gp: 0 }, generatedEmpty: true }, { deleteTokens: false, lootIcon: "icon" });
    const order = ["create", "clean", "items", "coins", "appearance", "mark"];
    if (failure) { await assert.rejects(operation, new RegExp(failure)); assert.deepEqual(calls, order.slice(0, order.indexOf(failure) + 1)); }
    else { assert.equal(await operation, pile); assert.deepEqual(calls, order); }
  }
});
