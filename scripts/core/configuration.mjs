import { CURRENCY_VALUES_CP, DEFAULT_RUN_OPTIONS } from "./constants.mjs";
import { normalizeLootIcon } from "./normalization.mjs";
import { normalizeWealthLevel } from "./wealth.mjs";
export function normalizeCurrencySelection(selection = {}) {
  const normalized = {};
  for (const key of Object.keys(CURRENCY_VALUES_CP)) {
    normalized[key] = Boolean(selection?.[key]);
  }
  return normalized;
}

export function normalizePrimaryCurrency(value) {
  const key = String(value ?? "gp").toLowerCase();
  return key === "none" || Object.hasOwn(CURRENCY_VALUES_CP, key) ? key : "gp";
}

export function normalizeRunOptions(options = {}) {
  return {
    currencies: normalizeCurrencySelection(options.currencies ?? DEFAULT_RUN_OPTIONS.currencies),
    primaryCurrency: normalizePrimaryCurrency(options.primaryCurrency ?? DEFAULT_RUN_OPTIONS.primaryCurrency),
    wealthLevel: normalizeWealthLevel(options.wealthLevel ?? DEFAULT_RUN_OPTIONS.wealthLevel),
    valuables: {
      gems: options.valuables?.gems ?? DEFAULT_RUN_OPTIONS.valuables.gems,
      rings: options.valuables?.rings ?? DEFAULT_RUN_OPTIONS.valuables.rings,
      necklaces: options.valuables?.necklaces ?? DEFAULT_RUN_OPTIONS.valuables.necklaces
    },
    itemSelections: {
      gems: { ...(DEFAULT_RUN_OPTIONS.itemSelections.gems ?? {}), ...(options.itemSelections?.gems ?? {}) },
      narrativeItems: { ...DEFAULT_RUN_OPTIONS.itemSelections.narrativeItems, ...(options.itemSelections?.narrativeItems ?? {}) },
      narrativeHooks: { ...DEFAULT_RUN_OPTIONS.itemSelections.narrativeHooks, ...(options.itemSelections?.narrativeHooks ?? {}) },
      rings: { ...DEFAULT_RUN_OPTIONS.itemSelections.rings, ...(options.itemSelections?.rings ?? {}) },
      necklaces: { ...DEFAULT_RUN_OPTIONS.itemSelections.necklaces, ...(options.itemSelections?.necklaces ?? {}) },
      usefulTools: { ...(options.itemSelections?.usefulTools ?? {}) },
      supplies: { ...DEFAULT_RUN_OPTIONS.itemSelections.supplies, ...(options.itemSelections?.supplies ?? {}) },
      miscellaneous: { ...(options.itemSelections?.miscellaneous ?? {}) }
    },
    narrativeItems: options.narrativeItems ?? DEFAULT_RUN_OPTIONS.narrativeItems,
    narrativeHooks: options.narrativeHooks ?? DEFAULT_RUN_OPTIONS.narrativeHooks,
    healingPotions: options.healingPotions ?? DEFAULT_RUN_OPTIONS.healingPotions,
    spellScrolls: options.spellScrolls ?? DEFAULT_RUN_OPTIONS.spellScrolls,
    spellScrollMode: ["known", "random"].includes(options.spellScrollMode) ? options.spellScrollMode : DEFAULT_RUN_OPTIONS.spellScrollMode,
    usefulTools: options.usefulTools ?? DEFAULT_RUN_OPTIONS.usefulTools,
    supplies: options.supplies ?? DEFAULT_RUN_OPTIONS.supplies,
    miscellaneous: options.miscellaneous ?? DEFAULT_RUN_OPTIONS.miscellaneous,
    carryingItems: options.carryingItems ?? DEFAULT_RUN_OPTIONS.carryingItems,
    automaticLootMode: ["off", "death", "combat-end"].includes(options.automaticLootMode)
      ? options.automaticLootMode
      : options.automaticLootOnDeath === true
        ? "death"
        : DEFAULT_RUN_OPTIONS.automaticLootMode,
    deleteTokens: options.deleteTokens ?? DEFAULT_RUN_OPTIONS.deleteTokens,
    lootIcon: normalizeLootIcon(options.lootIcon ?? DEFAULT_RUN_OPTIONS.lootIcon)
  };
}

