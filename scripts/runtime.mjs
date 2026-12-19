import { createRng } from "./core/rng.mjs";
import { preloadVisualIcons, resolveCoreIcon } from "./integrations/loot-icons.mjs";
import { getActorSpells, getCasterMaximumSpellLevel, convertSpellToScroll } from "./integrations/spell-scrolls.mjs";
import { NARRATIVE_ITEM_CATALOG, NARRATIVE_HOOK_CATALOG } from "./rules/narrative.mjs";
import { GEM_TABLES, GEM_ICON_BY_KEY } from "./rules/gems.mjs";
import { RING_TABLE, NECKLACE_TABLE, VALUABLE_ICON_PATHS } from "./rules/valuables.mjs";
import { UTILITY_RULES, UTILITY_ICON_MAP, utilityRuleId } from "./rules/utility.mjs";
import { createLootGenerators } from "./services/generators.mjs";
import { createLootPreload } from "./services/preload.mjs";
import { createLootPlanBuilder } from "./services/loot-plan.mjs";
import { createLootMaterializer } from "./services/materialize.mjs";
import { createLootService } from "./services/generate-loot.mjs";
import { localize, format } from "./integrations/localization.mjs";
import { getLootIcon } from "./integrations/loot-settings.mjs";
import { getItemQuantity, removePlutoniumFlags, cloneItemData, hasItemNamed, itemHasMagicalProperty, getItemRarities, isSpecialOrMagicalItem } from "./integrations/item-data.mjs";
import { clearItemLookupCaches, handleWorldItemCacheInvalidation, getWorldRulesYear, normalizeRulesYear, isPackSourceEnabled, getSourcePriority, loadItemIndexes, findItemDocument, findCanonicalItemDocument } from "./integrations/item-catalog.mjs";
import { getNpcGear } from "./integrations/npc-gear.mjs";
import { createEmptyPile, markEasyLootPile, enforcePileAppearance, cleanPileState, addItemsToPile, addCoinsToPile } from "./integrations/item-piles.mjs";
import { getCreatureType, getCreatureSubtype, getLootIdentity, getLootProfiles, isGoblinoidFey } from "./integrations/creature-identity.mjs";
import { normalizeIdentityText, containsIdentityTerm } from "./identity/text.mjs";
import { profileMatchStrength, identityMatches } from "./identity/classifier.mjs";
import { MODULE_ID, DEFAULT_LOOT_ICON, CURRENCY_VALUES_CP, DEFAULT_RUN_OPTIONS } from "./core/constants.mjs";
import { normalizeLootIcon, escapeAttribute, normalizeName, normalizeCR } from "./core/normalization.mjs";
import { normalizeWealthLevel, getWealthLevelMultiplier, getWealthValueBias, applyWealthValueBias } from "./core/wealth.mjs";
import { normalizeCurrencySelection, normalizePrimaryCurrency, normalizeRunOptions } from "./core/configuration.mjs";
import { randomUnit, randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry } from "./core/rng.mjs";
import { createRunContext, createCreatureContext } from "./core/context.mjs";
import { createConfigurationUi } from "./ui/configuration.mjs";
import { createLootAutomation } from "./automation/lifecycle.mjs";
import { createManagedMacros } from "./integrations/macros.mjs";
import { createConfigurationStore } from "./integrations/configuration.mjs";
import { createTokenAccess } from "./integrations/tokens.mjs";
import { registerEasyLoot } from "./bootstrap.mjs";

// Foundry initializes game/canvas/UI after loading ES modules. Resolve them on use.
function deferredGlobal(name) {
  return new Proxy({}, { get(_target, key) {
    const owner = globalThis[name];
    const value = owner?.[key];
    return typeof value === "function" ? value.bind(owner) : value;
  }, set(_target, key, value) { globalThis[name][key] = value; return true; } });
}
const environment = { game: deferredGlobal("game"), canvas: deferredGlobal("canvas"), foundry, Hooks, ui: deferredGlobal("ui"), console, CONST, Macro: deferredGlobal("Macro"), window: globalThis.window, Dialog: globalThis.Dialog, FormApplication: globalThis.FormApplication };
const { hasNonGmOwner, isProtectedPlayerToken, resolveRequestedTokens } = createTokenAccess(environment);
const ensureWorldMacros = createManagedMacros({ ...environment, getLootIcon, localize });
const { getSavedConfiguration, saveConfiguration } = createConfigurationStore({ ...environment, localize, ensureWorldMacros });
const lootGenerators = createLootGenerators({ rng: createRng(), getLootIdentity, isGoblinoidFey, localize, format, locale: () => game.i18n.lang, resolveCoreIcon, hasItemNamed, findItemDocument, cloneItemData, getActorSpells, getCasterMaximumSpellLevel, convertSpellToScroll, getWorldRulesYear, loadItemIndexes, isPackSourceEnabled, getSourcePriority, readProperty: (object, path) => foundry.utils.getProperty(object, path) });
const { getLocalizedEntryName, createPricedLootData, createCatalogLootEntry, createSimpleLootData, getLootRange, getMoneyDropChance, rollWealthMultiplier, getContextualPrimaryCurrency, chooseCurrencyCount, distributeCurrencyValue, getCurrencyMultiplier, generateCoins, getGemTierWeights, createGemData, generateGems, createValuableEntry, generateValuables, generateNarrativeLoot, getPotionRule, potionFallbackOrder, generatePotion, canCarrySupplies, generateSupplies, generateUtilityItems, getMaximumScrollLevel, getRandomSystemSpell, generateSpellScroll } = lootGenerators;
const { preloadCommonLootItems } = createLootPreload({ findItemDocument });
const buildLootPlan = createLootPlanBuilder({ generators: lootGenerators, getNpcGear, format });
const materializeLootPlan = createLootMaterializer({ createEmptyPile, cleanPileState, addItemsToPile, addCoinsToPile, enforcePileAppearance, markEasyLootPile });
const { generateLoot } = createLootService({ isGM: () => game.user.isGM, isModuleActive: id => game.modules.get(id)?.active, getItemPilesApi: () => game.itempiles?.API, notify: { error: message => ui.notifications.error(message), warn: message => ui.notifications.warn(message), info: message => ui.notifications.info(message) }, logger: console, localize, format, resolveRequestedTokens, getSavedConfiguration, preloadCommonLootItems, preloadVisualIcons, isProtectedPlayerToken, getCreatureType, getLootIdentity, buildLootPlan, materializeLootPlan });

const { readItemSelection, getGemCatalog, tableCatalog, getUtilityCatalog, getSupplyCatalog, getCatalogDefinitions, readConfigurationForm, buildConfigurationFields, setupConfigurationInteractions, openConfiguration, configureAndGenerate } = createConfigurationUi({ ...environment, localize, format, getSavedConfiguration, saveConfiguration, generateLoot, getLocalizedEntryName });
const automation = createLootAutomation({ ...environment, getSavedConfiguration, isProtectedPlayerToken, generateLoot });
const { actorHpValue, updateTouchesHpValue, isAutomaticLootExecutor, rememberAutomaticLootActorHp, refreshAutomaticLootHpCache, getCanvasTokensForActor, processAutomaticLootDeath, snapshotCombatEndCandidates, processCombatEndLoot } = automation;
registerEasyLoot({ ...environment, localize, openConfiguration, configureAndGenerate, generateLoot, getSavedConfiguration, saveConfiguration, getLootIdentity, getCreatureType, getGemCatalog, tableCatalog, getUtilityCatalog, getSupplyCatalog, ensureWorldMacros, refreshAutomaticLootHpCache, handleWorldItemCacheInvalidation, clearItemLookupCaches });
