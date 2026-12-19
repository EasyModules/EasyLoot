import { CURRENCY_VALUES_CP } from "../core/constants.mjs";
import { createCreatureContext } from "../core/context.mjs";
import { resolveLootPolicy } from "../identity/loot-policy.mjs";
import { DOCUMENT_LOOT_IDS } from "../rules/loot-policy.mjs";
import { escapeAttribute } from "../core/normalization.mjs";
export function createLootPlanBuilder({ generators, getNpcGear, format }) {
  const { generateGems, generateValuables, generateNarrativeLoot, generatePotion, generateSupplies, generateSpellScroll, generateUtilityItems, generateCoins } = generators;
  async function buildLootPlan({ actor, cr, creatureType, lootIdentity, runOptions, runContext }) {
  const effectiveIdentity = resolveLootPolicy(lootIdentity, cr);
  const lootContext = createCreatureContext(runContext, cr, effectiveIdentity);

  const gear = runOptions.carryingItems
    ? await getNpcGear(actor)
    : [];

  const generatedLootAllowed = !lootIdentity.modifiers.has("mindless") || lootIdentity.modifiers.has("funerary");

  const gems = generatedLootAllowed && runOptions.valuables.gems
    ? generateGems(actor, cr, creatureType, lootContext, runOptions.itemSelections.gems)
    : [];

  const valuables = generatedLootAllowed
    ? generateValuables(actor, creatureType, runOptions.valuables, lootContext, runOptions.itemSelections)
    : [];

  const narrativeLoot = generatedLootAllowed && (runOptions.narrativeItems || runOptions.narrativeHooks)
    ? generateNarrativeLoot(actor, creatureType, runOptions, lootContext)
    : [];

  /*
   * These lookups are independent after carried gear has been resolved.
   * Running them together reduces compendium wait time for large selections.
   */
  const [potion, supplies, scroll] = await Promise.all([
    generatedLootAllowed && runOptions.healingPotions
      ? generatePotion(cr, creatureType, lootContext)
      : null,
    generatedLootAllowed && runOptions.supplies
      ? generateSupplies(actor, cr, creatureType, gear, lootContext, runOptions.itemSelections)
      : [],
    generatedLootAllowed && runOptions.spellScrolls
      ? generateSpellScroll(actor, cr, lootContext, runOptions.spellScrollMode)
      : null
  ]);

  const utilityItems = generatedLootAllowed
    ? await generateUtilityItems(
      actor,
      creatureType,
      [
        ...gear,
        ...supplies
      ],
      {
        usefulTools: runOptions.usefulTools,
        miscellaneous: runOptions.miscellaneous,
        itemSelections: { ...runOptions.itemSelections, __suppliesEnabled: runOptions.supplies }
      },
      lootContext
    )
    : [];

  const coins = generatedLootAllowed
    ? generateCoins(cr, creatureType, runOptions.currencies, runOptions.primaryCurrency, lootContext)
    : Object.fromEntries(Object.keys(CURRENCY_VALUES_CP).map(key => [key, 0]));

  const entries = [
    ...gear,
    ...gems,
    ...valuables,
    ...narrativeLoot,
    ...(potion ? [potion] : []),
    ...supplies,
    ...utilityItems,
    ...(scroll ? [scroll] : [])
  ];

  const policy = effectiveIdentity.policy;
  let minimumReward = policy.boss ? "satisfied" : "not-a-boss";
  if (policy.boss && generatedLootAllowed && !Object.values(coins).some(value => value > 0) && entries.length === gear.length) {
    // Only enabled categories and selected entries participate in the fallback.
    const forced = { ...lootContext, forceAllDrops: true, minimumRewardAttempt: true };
    let candidates = [];
    if (runOptions.valuables.gems) candidates = generateGems(actor, cr, creatureType, forced, runOptions.itemSelections.gems);
    if (!candidates.length) candidates = generateValuables(actor, creatureType, runOptions.valuables, forced, runOptions.itemSelections);
    if (!candidates.length && (runOptions.narrativeItems || runOptions.narrativeHooks)) candidates = generateNarrativeLoot(actor, creatureType, runOptions, forced);
    if (!candidates.length && runOptions.healingPotions) { const entry = await generatePotion(cr, creatureType, forced); if (entry) candidates = [entry]; }
    if (!candidates.length && runOptions.spellScrolls) { const entry = await generateSpellScroll(actor, cr, forced, runOptions.spellScrollMode); if (entry) candidates = [entry]; }
    if (!candidates.length && runOptions.supplies) candidates = await generateSupplies(actor, cr, creatureType, gear, forced, runOptions.itemSelections);
    if (!candidates.length && (runOptions.usefulTools || runOptions.miscellaneous)) candidates = await generateUtilityItems(actor, creatureType, gear, { usefulTools: runOptions.usefulTools, miscellaneous: runOptions.miscellaneous, itemSelections: { ...runOptions.itemSelections, __suppliesEnabled: runOptions.supplies } }, forced);
    if (candidates.length) { entries.push(candidates[0]); minimumReward = "item-fallback"; }
    else minimumReward = "no-enabled-eligible-reward";
  } else if (policy.boss && !generatedLootAllowed) minimumReward = "blocked-by-existing-protection";

  // Annotate only newly generated document copies, never carried gear or sources.
  if (policy.languages.length) for (const entry of entries.slice(gear.length)) {
    const id = entry.source?.split(":")[1];
    if (!DOCUMENT_LOOT_IDS.includes(id) || !entry.item) continue;
    entry.item.flags ??= {};
    entry.item.flags["easy-loot"] = { ...entry.item.flags["easy-loot"], languageContext: [...policy.languages] };
    if (format) {
      entry.item.system.description ??= { value: "" };
      entry.item.system.description.value += `<p>${escapeAttribute(format("EASYLOOT.Items.LanguageContext", { languages: policy.languages.join(", ") }))}</p>`;
    }
  }


  const generatedEmpty =
    entries.length === 0 &&
    Object.values(coins).every(value => value === 0);


    return Object.freeze({ entries, coins, generatedEmpty, policy, minimumReward });
  }
  return buildLootPlan;
}
