import { MODULE_ID, DEFAULT_RUN_OPTIONS } from "../core/constants.mjs";
import { normalizeRunOptions } from "../core/configuration.mjs";
import { escapeAttribute } from "../core/normalization.mjs";
export function createConfigurationStore({ game, ui, Hooks, localize, ensureWorldMacros }) {
function getSavedConfiguration() {
  try {
    const saved = game.settings.get(MODULE_ID, "lootConfiguration");
    return normalizeRunOptions(saved ?? DEFAULT_RUN_OPTIONS);
  } catch (_error) {
    return normalizeRunOptions(DEFAULT_RUN_OPTIONS);
  }
}

async function saveConfiguration(options) {
  const normalized = normalizeRunOptions(options);
  await game.settings.set(MODULE_ID, "lootConfiguration", normalized);

  ui.notifications.info(`
    <div style="display:flex;align-items:center;gap:10px">
      <img src="${escapeAttribute(normalized.lootIcon)}" width="36" height="36" style="border:0;object-fit:contain">
      <div><strong>EasyLoot</strong><br>${localize("EASYLOOT.Notifications.ConfigurationSaved")}</div>
    </div>
  `);

  await ensureWorldMacros();

  Hooks.callAll("easyLootConfigurationSaved", normalized);
  // Legacy event retained for integrations created before the EasyLoot rename.
  Hooks.callAll("autoLootConfigurationSaved", normalized);
  return normalized;
}

// ============================================================
// EXECUTION AND PUBLIC API
// ============================================================


return { getSavedConfiguration, saveConfiguration };
}
