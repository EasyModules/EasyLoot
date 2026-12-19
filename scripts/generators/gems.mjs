import { GEM_TABLES, GEM_CHANCES, GEM_ICON_BY_KEY } from "../rules/gems.mjs";
import { ABSOLUTE_NO_LOOT_TYPES } from "../rules/currency.mjs";
import { normalizeName } from "../core/normalization.mjs";
import { applyWealthValueBias } from "../core/wealth.mjs";
import { policyQualityChance } from "../identity/loot-policy.mjs";
export function createGemGenerator({ rng, getLootIdentity, getLocalizedEntryName, localize, format, locale, resolveCoreIcon }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function getGemTierWeights(cr) {
    if (cr <= 2) return { 25: 100 };
    if (cr <= 4) return { 25: 75, 100: 25 };
    if (cr <= 7) return { 25: 45, 100: 40, 300: 15 };
    if (cr <= 10) return { 25: 25, 100: 40, 300: 30, 1000: 5 };
    if (cr <= 15) return { 100: 25, 300: 50, 1000: 25 };
    return { 300: 45, 1000: 55 };
  }

  function createGemData(cr, selection = {}, context = null) {
    const baseTierWeights = getGemTierWeights(cr);
    const tierEntries = Object.entries(baseTierWeights).map(([tier, weight]) => ({ value: Number(tier), weight: Number(weight) })).filter(entry => !context?.minimumRewardAttempt || GEM_TABLES[entry.value]?.some(gem => selection[normalizeName(getLocalizedEntryName(gem)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")] !== false));
    if (!tierEntries.length) return null;
    const biasedTierEntries = applyWealthValueBias(tierEntries, context, entry => entry.weight);
    const tier = Number(weightedChoice(Object.fromEntries(biasedTierEntries.map(entry => [entry.value, entry.adjustedWeight]))));

    const table =
      GEM_TABLES[tier];

    if (!table?.length) return null;

    const available = table.filter(entry => {
      const id = normalizeName(getLocalizedEntryName(entry)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return selection[id] !== false;
    });
    if (!available.length) return null;
    const biasedGems = applyWealthValueBias(available, context);
    const gem = weightedTableEntry(biasedGems, "adjustedWeight");

    if (!gem) return null;

    const gemName = getLocalizedEntryName(gem);
    const gemValue = Number(gem.value ?? tier);

    return {
      name: format("EASYLOOT.Items.PricedName", {
        name: gemName,
        value: gemValue.toLocaleString(locale() || "en")
      }),

      type: "loot",

      img: GEM_ICON_BY_KEY[gem.nameKey] ?? resolveCoreIcon("gem", gemName),

      system: {
        quantity: 1,

        price: {
          value: gemValue,
          denomination: "gp"
        },

        description: {
          value:
            `<p>${format("EASYLOOT.Items.GemDescription", {
              value: gemValue.toLocaleString(locale() || "en")
            })}</p>`
        }
      }
    };
  }

  function generateGems(actor, cr, creatureType, context = null, selection = {}) {
    const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);
    if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];
    if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family))) return [];

    let gemChance = GEM_CHANCES[creatureType] ?? 2;
    if (identity.modifiers.has("magical")) gemChance += 4;
    if (identity.modifiers.has("hoarder")) gemChance += 10;
    if (identity.modifiers.has("funerary")) gemChance += 7;
    if (identity.profiles.has("noble") || identity.profiles.has("merchant")) gemChance += 3;

    if (!chance(policyQualityChance(gemChance, context), context)) return [];

    let quantity = 1;
    if ((cr >= 11 || identity.modifiers.has("hoarder")) && secondaryLootChance(20, context)) quantity++;
    if (cr >= 17 && identity.modifiers.has("hoarder") && secondaryLootChance(20, context)) quantity++;

    return Array.from({ length: quantity }, () => {
      const item = createGemData(cr, selection, context);
      return item ? { item, quantity: 1, source: "gem" } : null;
    }).filter(Boolean);
  }

  // ============================================================
  // VALUABLES AND NARRATIVE LOOT
  // ============================================================


  return { getGemTierWeights, createGemData, generateGems };
}
