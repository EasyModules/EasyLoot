import { SUPPLY_TYPES } from "../rules/supplies.mjs";
export function createSupplyGenerator({ rng, getLootIdentity, isGoblinoidFey, hasItemNamed, findItemDocument, cloneItemData }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function canCarrySupplies(actor, creatureType, context = null) {
    const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);
    return !identity.modifiers.has("incorporeal") && !identity.modifiers.has("mindless") && (
      SUPPLY_TYPES.has(creatureType) ||
      isGoblinoidFey(actor, creatureType) ||
      ["commoner", "military", "criminal", "traveler", "merchant", "noble", "arcane", "religious", "cultist", "entertainer", "hunter", "maritime", "tribal", "artisan", "alchemist", "herbalist"]
        .some(profile => identity.profiles.has(profile))
    );
  }

  /*
   * Special tools are intentionally rare; most rules stay at or below 5%.
   */
  async function generateSupplies(
    actor,
    cr,
    creatureType,
    existingEntries,
    context = null,
    itemSelections = {}
  ) {
    if (
      !canCarrySupplies(actor, creatureType, context)
    ) {
      return [];
    }

    const existingItems =
      existingEntries.map(
        entry => entry.item
      );

    const generated = [];

    const supplySelection = itemSelections?.supplies ?? {};

    if (
      supplySelection.torch !== false &&
      !hasItemNamed(existingItems, [
        "Torch",
        "Torch (1 Hour)",
        "Torch (1 hour)",
        "Torches",
        "Tocha",
        "Tochas"
      ]) &&
      secondaryLootChance(cr >= 3 ? 30 : 22, context)
    ) {
      const torch =
        await findItemDocument(
          [
            "Torch",
            "Torches",
            "Tocha",
            "Tochas"
          ],
          {
            partial: true
          }
        );

      if (torch) {
        const quantity =
          cr >= 3
            ? randomInt(1, 6)
            : randomInt(1, 4);

        const torchItem = cloneItemData(torch, quantity);
        torchItem.img = "icons/sundries/lights/torch-brown-lit.webp";
        generated.push({
          item: torchItem,
          quantity,
          source: "torch"
        });
      }
    }

    if (
      supplySelection.rations !== false &&
      !hasItemNamed(existingItems, [
        "Rations",
        "Rations (1 day)",
        "Ration",
        "Ração",
        "Rações"
      ]) &&
      secondaryLootChance(cr >= 3 ? 25 : 17, context)
    ) {
      const rations =
        await findItemDocument(
          [
            "Rations",
            "Rations (1 day)",
            "Ration",
            "Ração",
            "Rações"
          ],
          {
            partial: true
          }
        );

      if (rations) {
        const quantity =
          cr >= 3
            ? randomInt(1, 4)
            : randomInt(1, 3);

        const rationItem = cloneItemData(rations, quantity);
        rationItem.img = "icons/consumables/food/berries-ration-round-red.webp";
        generated.push({
          item: rationItem,
          quantity,
          source: "rations"
        });
      }
    }

    return generated;
  }



  return { canCarrySupplies, generateSupplies };
}
