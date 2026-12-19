import { POTION_TYPES, POTION_RULES, POTION_ALIASES } from "../rules/potions.mjs";
export function createPotionGenerator({ rng, findItemDocument, cloneItemData }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function getPotionRule(cr) {
    return (
      POTION_RULES.find(
        rule => cr <= rule.maxCR
      ) ??
      POTION_RULES.at(-1)
    );
  }

  function potionFallbackOrder(name) {
    const order = [
      "Potion of Healing",
      "Potion of Greater Healing",
      "Potion of Superior Healing",
      "Potion of Supreme Healing"
    ];

    const index = order.indexOf(name);

    if (index < 0) {
      return order;
    }

    return order
      .slice(0, index + 1)
      .reverse();
  }

  async function generatePotion(
    cr,
    creatureType,
    context = null
  ) {
    if (
      !POTION_TYPES.has(creatureType)
    ) {
      return null;
    }

    const rule = getPotionRule(cr);

    if (
      !rule ||
      !chance(rule.chance + (context?.lootIdentity?.policy?.qualityChanceBonus ?? 0), context)
    ) {
      return null;
    }

    const selected =
      weightedChoice(rule.weights);

    /*
     * If the selected potion cannot be found,
     * try each lower category.
     */
    for (
      const potionName of
      potionFallbackOrder(selected)
    ) {
      const document =
        await findItemDocument(
          POTION_ALIASES[potionName],
          {
            type: "consumable",
            partial: true
          }
        );

      if (!document) continue;

      return {
        item: cloneItemData(document, 1),
        quantity: 1,
        source: "potion"
      };
    }


    return null;
  }

  // ============================================================
  // TORCHES AND RATIONS
  // ============================================================


  return { getPotionRule, potionFallbackOrder, generatePotion };
}
