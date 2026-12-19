import { normalizeRunOptions } from "../core/configuration.mjs";
import { normalizeCR } from "../core/normalization.mjs";
import { createRunContext } from "../core/context.mjs";
import { ABSOLUTE_NO_LOOT_TYPES } from "../rules/currency.mjs";
export function createLootService({ isGM, isModuleActive, getItemPilesApi, notify, logger, localize, format, resolveRequestedTokens, getSavedConfiguration, preloadCommonLootItems, preloadVisualIcons, isProtectedPlayerToken, getCreatureType, getLootIdentity, buildLootPlan, materializeLootPlan }) {
  async function generateLoot({
    tokens = null,
    forceAllDrops = false,
    deleteTokens,
    currencies,
    primaryCurrency,
    wealthLevel,
    valuables,
    itemSelections,
    narrativeItems,
    narrativeHooks,
    healingPotions,
    spellScrolls,
    spellScrollMode,
    usefulTools,
    supplies,
    miscellaneous,
    carryingItems,
    lootIcon
  } = {}) {
    if (!isGM()) {
      notify.error(localize("EASYLOOT.Errors.GMOnly"));
      return { successCount: 0, failureCount: 0, cancelled: true };
    }

    const selectedTokens = resolveRequestedTokens(tokens);
    const savedConfiguration = getSavedConfiguration();
    const runOptions = normalizeRunOptions({
      currencies: currencies ?? savedConfiguration.currencies,
      primaryCurrency: primaryCurrency ?? savedConfiguration.primaryCurrency,
      wealthLevel: wealthLevel ?? savedConfiguration.wealthLevel,
      valuables: valuables ?? savedConfiguration.valuables,
      itemSelections: itemSelections ?? savedConfiguration.itemSelections,
      narrativeItems: narrativeItems ?? savedConfiguration.narrativeItems,
      narrativeHooks: narrativeHooks ?? savedConfiguration.narrativeHooks,
      healingPotions: healingPotions ?? savedConfiguration.healingPotions,
      spellScrolls: spellScrolls ?? savedConfiguration.spellScrolls,
      spellScrollMode: spellScrollMode ?? savedConfiguration.spellScrollMode,
      usefulTools: usefulTools ?? savedConfiguration.usefulTools,
      supplies: supplies ?? savedConfiguration.supplies,
      miscellaneous: miscellaneous ?? savedConfiguration.miscellaneous,
      carryingItems: carryingItems ?? savedConfiguration.carryingItems,
      deleteTokens: deleteTokens ?? savedConfiguration.deleteTokens,
      lootIcon: lootIcon ?? savedConfiguration.lootIcon
    });
    const shouldDeleteTokens = runOptions.deleteTokens;

    if (!selectedTokens.length) {
      notify.warn(localize("EASYLOOT.Errors.SelectToken"));
      return { successCount: 0, failureCount: 0, cancelled: true };
    }

    const missingDependencies = [
      ["item-piles", "Item Piles"],
      ["itempilesdnd5e", "Item Piles: D&D 5e"]
    ].filter(([id]) => !isModuleActive(id));

    if (missingDependencies.length) {
      const names = missingDependencies.map(([, name]) => name).join(" and ");
      notify.error(format("EASYLOOT.Errors.MissingDependencies", { names }));
      return { successCount: 0, failureCount: selectedTokens.length, cancelled: true };
    }

    const itemPilesApi = getItemPilesApi();

    if (!itemPilesApi?.createItemPile || !itemPilesApi?.addItems || !itemPilesApi?.addCurrencies) {
      notify.error(localize("EASYLOOT.Errors.ItemPilesApiMissing"));
      return { successCount: 0, failureCount: selectedTokens.length, cancelled: true };
    }

    const runContext = createRunContext(forceAllDrops, runOptions);

    try {
      await Promise.all([
        preloadCommonLootItems(),
        preloadVisualIcons()
      ]);
    } catch (error) {
      logger.error("EasyLoot | Failed to preload required data.", error);
      notify.error(localize("EASYLOOT.Errors.PreloadFailed"));
      return {
        successCount: 0,
        failureCount: selectedTokens.length,
        cancelled: true,
        forceAllDrops: Boolean(forceAllDrops),
        deletedTokens: false
      };
    }

    let successCount = 0;
    let failureCount = 0;
    let skippedCount = 0;

    for (const token of selectedTokens) {
      let pile = null;

      try {
        const actor = token.actor;

        if (!actor) {
          throw new Error(
            "The token has no Actor."
          );
        }

        if (isProtectedPlayerToken(token)) {
          skippedCount++;
          notify.warn(format("EASYLOOT.Notifications.PlayerProtected", { name: token.name }));
          continue;
        }

        const cr =
          normalizeCR(
            actor.system?.details?.cr
          );

        const creatureType =
          getCreatureType(actor);

        const lootIdentity = getLootIdentity(actor, creatureType);
        const intelligentElemental = ["djinni", "efreeti", "dao", "marid"].some(family => lootIdentity.families.has(family));
        if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !(creatureType === "elemental" && intelligentElemental)) {
          skippedCount++;
          notify.info(format("EASYLOOT.Notifications.CreatureTypeSkipped", { name: token.name }));
          if (shouldDeleteTokens) await token.document.delete();
          continue;
        }

        if (lootIdentity.modifiers.has("incorporeal")) {
          skippedCount++;
          notify.info(format("EASYLOOT.Notifications.IncorporealSkipped", { name: token.name }));
          if (shouldDeleteTokens) await token.document.delete();
          continue;
        }

        const plan = await buildLootPlan({ actor, cr, creatureType, lootIdentity, runOptions, runContext });
        pile = await materializeLootPlan(token, plan, runOptions);

        if (shouldDeleteTokens) {
          await token.document.delete();
        }

        successCount++;
      } catch (error) {
        failureCount++;

        logger.error(
          `EasyLoot | Error processing "${token.name}":`,
          error
        );

        /*
         * Preserve both the source token and any incomplete pile for inspection.
         */
        notify.error(
          format("EASYLOOT.Errors.TokenFailed", { name: token.name })
        );
      }
    }

    if (successCount) {
      notify.info(
        format("EASYLOOT.Notifications.PilesCreated", { count: successCount })
      );
    }

    if (failureCount) {
      notify.warn(
        format("EASYLOOT.Notifications.TokensPreserved", { count: failureCount })
      );
    }


    return {
      successCount,
      failureCount,
      skippedCount,
      cancelled: false,
      forceAllDrops: Boolean(forceAllDrops),
      deletedTokens: Boolean(shouldDeleteTokens)
    };
  }



  return { generateLoot };
}
