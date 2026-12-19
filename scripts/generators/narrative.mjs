import { NARRATIVE_ITEM_CATALOG, NARRATIVE_HOOK_CATALOG, NARRATIVE_DROP_RULES, NARRATIVE_HOOK_RULES } from "../rules/narrative.mjs";
import { identityMatches, profileMatchStrength } from "../identity/classifier.mjs";
import { policyAllowsEntry, policyEntryChance } from "../identity/loot-policy.mjs";
export function createNarrativeGenerator({ rng, getLootIdentity, localize, createSimpleLootData, createCatalogLootEntry }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function generateNarrativeLoot(actor, creatureType, options = {}, context = null) {
    const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);
    if (!identity.profiles.size && !identity.modifiers.size && !identity.families.size) return [];
    if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];

    const generated = [];
    const addCatalog = (catalog, rules, selection, sourcePrefix) => {
      for (const [id, entry] of Object.entries(catalog)) {
        if (selection?.[id] === false) continue;
        if (identity.policy?.boss && entry.value > identity.policy.valueLimit) continue;
        const rule = rules[id];
        if (!rule || !policyAllowsEntry(identity, rule, id)) continue;
        let itemChance = rule.chance;
        if (rule.profiles?.length) itemChance *= Math.max(0.35, profileMatchStrength(identity, rule.profiles));
        if (identity.modifiers.has("magical") && ["spellComponentsPouch", "oldBook", "hourglass"].includes(id)) itemChance *= 1.2;
        if (identity.modifiers.has("hoarder") && ["goblet", "familyBrooch", "nobleMask", "musicBox", "ornateCrown", "goldenChalice", "ancientIdol", "royalSeal", "nobleSignetRing", "jeweledGoblet", "decorativeMask"].includes(id)) itemChance *= 1.35;
        if (!secondaryLootChance(policyEntryChance(itemChance, id, context), context)) continue;
        generated.push(createCatalogLootEntry(id, entry, sourcePrefix));
        if (!context?.forceAllDrops && generated.length >= 2) break;
      }
    };

    if (options.narrativeItems) addCatalog(NARRATIVE_ITEM_CATALOG, NARRATIVE_DROP_RULES, options.itemSelections?.narrativeItems, "narrative-item");
    if (options.narrativeHooks) addCatalog(NARRATIVE_HOOK_CATALOG, NARRATIVE_HOOK_RULES, options.itemSelections?.narrativeHooks, "narrative-hook");

    if (identity.policy && (!options.narrativeItems || context?.minimumRewardAttempt || Object.keys(NARRATIVE_ITEM_CATALOG).every(id => options.itemSelections?.narrativeItems?.[id] === false))) return generated;

    const addLegacy = (profiles, chanceValue, nameKey, descriptionKey, img, source) => {
      if (!profiles.some(profile => identity.profiles.has(profile)) || !secondaryLootChance(chanceValue, context)) return;
      generated.push({ item: createSimpleLootData(localize(nameKey), localize(descriptionKey), img), quantity: 1, source });
    };
    addLegacy(["arcane", "religious", "merchant", "noble", "traveler"], 2.5, "EASYLOOT.Items.LeatherJournal", "EASYLOOT.Items.LeatherJournalDescription", "icons/sundries/books/book-embossed-jewel-gold-purple.webp", "narrative:journal");
    addLegacy(["noble", "merchant", "entertainer", "criminal", "military"], 3, "EASYLOOT.Items.BottleOfWine", "EASYLOOT.Items.BottleOfWineDescription", "icons/consumables/drinks/wine-amphora-clay-gray.webp", "narrative:wine");
    addLegacy(["maritime", "merchant", "commoner", "traveler"], 0.8, "EASYLOOT.Items.SmallBarrel", "EASYLOOT.Items.SmallBarrelDescription", "icons/containers/barrels/barrel-oak-banded-tan.webp", "narrative:small-barrel");
    if ((identity.profiles.has("noble") || identity.profiles.has("merchant") || identity.profiles.has("criminal") || identity.modifiers.has("hoarder")) && secondaryLootChance(1, context)) {
      generated.push({ item: createSimpleLootData(localize("EASYLOOT.Items.SmallChest"), localize("EASYLOOT.Items.SmallChestDescription"), "icons/containers/chest/chest-reinforced-steel-brown.webp"), quantity: 1, source: "narrative:small-chest" });
    }
    return generated;
  }

  // ============================================================
  // POTIONS WITH FALLBACK
  // ============================================================


  return { generateNarrativeLoot };
}
