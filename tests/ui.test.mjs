import assert from "node:assert/strict";
import { test } from "node:test";
import { createConfigurationUi } from "../scripts/ui/configuration.mjs";
import { normalizeRunOptions } from "../scripts/core/configuration.mjs";

test("configuration catalogs and markup render through real ES imports; cancel cleans temporary hooks", async () => {
  const hooks = new Map(); let serial = 0, saved = 0;
  const configuration = normalizeRunOptions({ lootIcon: "icons/svg/chest.svg" });
  const ui = createConfigurationUi({
    localize: key => key, format: key => key, getLocalizedEntryName: entry => entry.nameKey,
    getSavedConfiguration: () => configuration, saveConfiguration: async value => { saved++; return value; },
    generateLoot: () => assert.fail("Cancellation must not generate loot"), window: { innerWidth: 1280 },
    Hooks: { on: (name, fn) => { hooks.set(++serial, fn); return serial; }, off: (name, id) => hooks.delete(id) },
    foundry: { applications: { api: { DialogV2: { wait: async options => {
      assert.match(options.content, /easy-loot-config/);
      assert.match(options.content, /icons\/svg\/chest.svg/);
      return "cancel";
    } } } } }
  });
  assert.ok(Object.keys(ui.getGemCatalog()).length > 0);
  assert.ok(Object.keys(ui.getCatalogDefinitions()).length >= 8);
  assert.equal((await ui.configureAndGenerate()).cancelled, true);
  assert.equal(saved, 0); assert.equal(hooks.size, 0);
});

test("form reading preserves scalar options and per-item exclusions", () => {
  const values = { primaryCurrency: "sp", wealthLevel: "rich", spellScrollMode: "random", automaticLootMode: "combat-end", lootIcon: "icons/svg/chest.svg" };
  const enabled = new Set(["sp", "gems", "supplies", "carryingItems"]);
  const root = {
    querySelector: selector => { const name = selector.match(/name="([^"]+)"/)[1]; return selector.endsWith(":checked") ? (enabled.has(name) ? {} : null) : { value: values[name] }; },
    querySelectorAll: selector => [{ dataset: { itemId: "excluded" }, checked: false }, { dataset: { itemId: "included" }, checked: true }]
  };
  const ui = createConfigurationUi({});
  const result = ui.readConfigurationForm(root);
  assert.equal(result.primaryCurrency, "sp"); assert.equal(result.automaticLootMode, "combat-end");
  assert.equal(result.spellScrollMode, "random"); assert.equal(result.carryingItems, true);
  assert.equal(result.itemSelections.gems.excluded, false); assert.equal(result.itemSelections.gems.included, true);
});
