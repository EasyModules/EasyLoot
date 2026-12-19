import { UTILITY_RULES, UTILITY_ICON_MAP, utilityRuleId } from "../rules/utility.mjs";
import { DEFAULT_LOOT_ICON } from "../core/constants.mjs";
import { identityMatches, profileMatchStrength } from "../identity/classifier.mjs";
import { policyUtilityChance } from "../identity/loot-policy.mjs";
export function createUtilityGenerator({ rng, getLootIdentity, hasItemNamed, findItemDocument, cloneItemData, createSimpleLootData, localize }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  async function generateUtilityItems(
    actor,
    creatureType,
    existingEntries,
    { usefulTools = true, miscellaneous = true, itemSelections = {} } = {},
    context = null
  ) {
    const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);

    if (!identity.profiles.size) return [];

    const generated = [];
    const current = [...existingEntries];

    for (const [ruleIndex, rule] of UTILITY_RULES.entries()) {
      const ruleId = utilityRuleId(rule, ruleIndex);
      const ruleCategory = rule.category ?? "miscellaneous";
      if (itemSelections?.[ruleCategory]?.[ruleId] === false) continue;
      const ruleAliases = Array.isArray(rule.aliases) ? rule.aliases : [];
      if (ruleCategory === "tools" && !usefulTools) continue;
      if (ruleCategory === "supplies" && !itemSelections?.__suppliesEnabled) continue;
      if (ruleCategory === "miscellaneous" && !miscellaneous) continue;

      const eligible = identityMatches(identity, rule);

      if (!eligible) continue;
      const profileStrength = rule.profiles?.length ? Math.max(0.35, profileMatchStrength(identity, rule.profiles)) : 1;
      if (!secondaryLootChance(policyUtilityChance(rule.chance * profileStrength, rule, ruleId, context), context)) continue;

      /*
       * Some rules represent an exclusive choice.
       * For choice-based rules such as gaming sets, select one option before searching.
       */
      const aliases =
        Array.isArray(rule.choices)
          ? rule.choices[
              randomInt(0, rule.choices.length - 1)
            ]
          : rule.aliases;

      if (
        !aliases?.length ||
        hasItemNamed(
          current.map(entry => entry.item),
          aliases
        )
      ) {
        continue;
      }

      /*
       * Mundane items use exact matching to avoid similarly named variants.
       * Rules with explicit choices may still use partial matching.
       */
      const usePartial =
        !!rule.choices;

      const document =
        await findItemDocument(
          aliases,
          {
            partial: usePartial
          }
        );

      if (!document && !rule.fallback) continue;

      const quantity =
        randomInt(
          rule.quantity[0],
          rule.quantity[1]
        );

      const utilityItem = document
        ? cloneItemData(document, quantity)
        : createSimpleLootData(
            localize(rule.fallback.nameKey),
            localize(rule.fallback.descriptionKey),
            rule.fallback.img
          );

      utilityItem.system.quantity = quantity;
      if (!document && rule.fallback.value != null) {
        utilityItem.system.price = { value: Number(rule.fallback.value), denomination: "gp" };
      }

      // The configuration preview and generated loot must always use the same icon.
      utilityItem.img = rule.fallback?.img ?? UTILITY_ICON_MAP[ruleId] ?? utilityItem.img ?? DEFAULT_LOOT_ICON;

      const entry = {
        item: utilityItem,
        quantity,
        source: "utility"
      };

      generated.push(entry);
      current.push(entry);
    }

    return generated;
  }

  // ============================================================
  // SPELL SCROLLS
  // ============================================================


  return { generateUtilityItems };
}
