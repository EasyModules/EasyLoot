import { MODULE_ID, DEFAULT_LOOT_ICON } from "../core/constants.mjs";
import { normalizeLootIcon } from "../core/normalization.mjs";
export function getLootIcon(configuration = null) {
  if (configuration) return normalizeLootIcon(configuration.lootIcon);

  try {
    const saved = game.settings.get(MODULE_ID, "lootConfiguration");
    return normalizeLootIcon(saved?.lootIcon);
  } catch (_error) {
    return DEFAULT_LOOT_ICON;
  }
}

