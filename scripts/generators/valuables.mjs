import { RING_TABLE, NECKLACE_TABLE, VALUABLE_CHANCES, VALUABLE_ICON_PATHS } from "../rules/valuables.mjs";
import { DEFAULT_RUN_OPTIONS } from "../core/constants.mjs";
import { applyWealthValueBias } from "../core/wealth.mjs";
import { identityMatches } from "../identity/classifier.mjs";
import { policyQualityChance } from "../identity/loot-policy.mjs";
export function createValuableGenerator({ rng, getLootIdentity, getLocalizedEntryName, createPricedLootData, resolveCoreIcon }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function createValuableEntry(table, kind, selection = {}, identity = null, context = null) {
    const allowed = table.filter(entry => selection?.[entry.id] !== false && (!identity || identityMatches(identity, entry)) && (!identity?.policy?.boss || entry.value <= identity.policy.valueLimit));
    const biasedEntries = applyWealthValueBias(allowed, context, entry => entry.weight);
    const selected = weightedTableEntry(biasedEntries, "adjustedWeight");
    if (!selected) return null;

    const isRing = kind === "ring";

    return {
      item: createPricedLootData(
        selected,
        VALUABLE_ICON_PATHS[selected.id]
          ?? resolveCoreIcon(isRing ? "ring" : "necklace", getLocalizedEntryName(selected))
      ),
      quantity: 1,
      source: `valuable:${kind}`
    };
  }

  function generateValuables(actor, creatureType, options = DEFAULT_RUN_OPTIONS.valuables, context = null, itemSelections = {}) {
    const enabledKinds = [
      options.rings ? "ring" : null,
      options.necklaces ? "necklace" : null
    ].filter(Boolean);
    if (!enabledKinds.length) return [];

    const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);
    if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];
    let valuableChance = VALUABLE_CHANCES[creatureType] ?? 0;
    if (identity.profiles.has("noble") || identity.profiles.has("merchant")) valuableChance += 5;
    if (identity.modifiers.has("magical")) valuableChance += 3;
    if (identity.modifiers.has("hoarder") || identity.modifiers.has("funerary")) valuableChance += 8;
    if (!chance(policyQualityChance(valuableChance, context), context)) return [];

    if (context?.forceAllDrops) {
      return enabledKinds.map(kind =>
        createValuableEntry(kind === "ring" ? RING_TABLE : NECKLACE_TABLE, kind, itemSelections?.[kind === "ring" ? "rings" : "necklaces"], identity, context)
      ).filter(Boolean);
    }

    const kind = enabledKinds[randomInt(0, enabledKinds.length - 1)];
    const entry = createValuableEntry(
      kind === "ring" ? RING_TABLE : NECKLACE_TABLE,
      kind,
      itemSelections?.[kind === "ring" ? "rings" : "necklaces"],
      identity,
      context
    );

    return entry ? [entry] : [];
  }


  return { createValuableEntry, generateValuables };
}
