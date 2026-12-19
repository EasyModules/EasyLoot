import { MODULE_ID, DEFAULT_RUN_OPTIONS } from "./core/constants.mjs";
import { normalizeRunOptions } from "./core/configuration.mjs";
import { NARRATIVE_ITEM_CATALOG, NARRATIVE_HOOK_CATALOG } from "./rules/narrative.mjs";
import { RING_TABLE, NECKLACE_TABLE } from "./rules/valuables.mjs";
import { resolveLootPolicy } from "./identity/loot-policy.mjs";
export function registerEasyLoot({ game, ui, foundry, Hooks, FormApplication, console, localize, openConfiguration, configureAndGenerate, generateLoot, getSavedConfiguration, saveConfiguration, getLootIdentity, getCreatureType, getGemCatalog, tableCatalog, getUtilityCatalog, getSupplyCatalog, ensureWorldMacros, refreshAutomaticLootHpCache, handleWorldItemCacheInvalidation, clearItemLookupCaches }) {
const EasyLootSettingsMenuBase = FormApplication ?? foundry?.applications?.api?.ApplicationV2;

class EasyLootSettingsMenu extends EasyLootSettingsMenuBase {
  render(_force = false, _options = {}) {
    void openConfiguration();
    return this;
  }
}

Hooks.once("init", () => {
  game.settings.registerMenu(MODULE_ID, "configurationMenu", {
    name: localize("EASYLOOT.Config.WindowTitle"),
    label: localize("EASYLOOT.Config.WindowTitle"),
    hint: localize("EASYLOOT.Settings.ConfigurationHint"),
    icon: "fas fa-sack-dollar",
    type: EasyLootSettingsMenu,
    restricted: true
  });

  game.settings.register(MODULE_ID, "lootConfiguration", {
    name: localize("EASYLOOT.Config.WindowTitle"),
    hint: localize("EASYLOOT.Settings.ConfigurationHint"),
    scope: "world",
    config: false,
    type: Object,
    default: foundry.utils.deepClone(DEFAULT_RUN_OPTIONS)
  });
});

Hooks.on("createItem", handleWorldItemCacheInvalidation);
Hooks.on("updateItem", handleWorldItemCacheInvalidation);
Hooks.on("deleteItem", handleWorldItemCacheInvalidation);
Hooks.on("createCompendium", clearItemLookupCaches);
Hooks.on("deleteCompendium", clearItemLookupCaches);

Hooks.once("ready", async () => {
  if (game.user?.isGM) {
    try {
      const rawConfiguration = game.settings.get(MODULE_ID, "lootConfiguration") ?? {};
      const needsMigration =
        Object.prototype.hasOwnProperty.call(rawConfiguration, "lootRepresentation") ||
        Object.prototype.hasOwnProperty.call(rawConfiguration, "automaticLootOnDeath") ||
        !["off", "death", "combat-end"].includes(rawConfiguration.automaticLootMode);

      if (needsMigration) {
        await game.settings.set(
          MODULE_ID,
          "lootConfiguration",
          normalizeRunOptions(rawConfiguration)
        );
      }
    } catch (error) {
      console.warn("EasyLoot | Could not migrate legacy loot configuration.", error);
    }
  }

  refreshAutomaticLootHpCache();

  const api = Object.freeze({
    generate: generateLoot,
    generateLoot,
    configureAndGenerate,
    openConfiguration,
    openConfig: openConfiguration,
    configure: openConfiguration,
    getConfiguration: getSavedConfiguration,
    saveConfiguration,
    getLootIdentity: actor => { const identity = getLootIdentity(actor, getCreatureType(actor)); return { profiles: [...identity.profiles], profileWeights: Object.fromEntries(identity.profileWeights), modifiers: [...identity.modifiers], families: [...identity.families], subtype: identity.subtype, signals: foundry.utils.deepClone(identity.signals), recognition: foundry.utils.deepClone(identity.recognition) }; },
    getLootPolicy: actor => { const identity = resolveLootPolicy(getLootIdentity(actor, getCreatureType(actor)), actor.system?.details?.cr); return { profiles: [...identity.profiles], profileWeights: Object.fromEntries(identity.profileWeights), families: [...identity.families], modifiers: [...identity.modifiers], ...foundry.utils.deepClone(identity.policy) }; },
    getItemCatalog: () => foundry.utils.deepClone({ narrativeItems: NARRATIVE_ITEM_CATALOG, narrativeHooks: NARRATIVE_HOOK_CATALOG, gems: getGemCatalog(), rings: tableCatalog(RING_TABLE, "ring"), necklaces: tableCatalog(NECKLACE_TABLE, "necklace"), usefulTools: getUtilityCatalog("tools"), supplies: getSupplyCatalog(), miscellaneous: getUtilityCatalog("miscellaneous") }),
    testDrops: (options = {}) => generateLoot({
      ...options,
      forceAllDrops: true,
      deleteTokens: options.deleteTokens ?? false
    }),
    ensureWorldMacros,
    version: "2.0.0"
  });

  game.easyLoot = api;
  // Backward-compatible alias for worlds/macros created before the EasyLoot rename.
  game.autoLoot = api;

  const module = game.modules.get(MODULE_ID);
  if (module) module.api = api;

  try {
    await ensureWorldMacros();
  } catch (error) {
    console.error("EasyLoot | Could not create the world macros.", error);
    ui.notifications.warn(localize("EASYLOOT.Errors.MacroCreationFailed"));
  }

  Hooks.callAll("easyLootReady", api);
  Hooks.callAll("autoLootReady", api);
});

}
