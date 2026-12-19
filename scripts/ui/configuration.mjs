import { DEFAULT_LOOT_ICON, CURRENCY_VALUES_CP } from "../core/constants.mjs";
import { normalizeRunOptions } from "../core/configuration.mjs";
import { escapeAttribute, normalizeName, normalizeLootIcon } from "../core/normalization.mjs";
import { NARRATIVE_ITEM_CATALOG, NARRATIVE_HOOK_CATALOG } from "../rules/narrative.mjs";
import { GEM_TABLES, GEM_ICON_BY_KEY } from "../rules/gems.mjs";
import { RING_TABLE, NECKLACE_TABLE, VALUABLE_ICON_PATHS } from "../rules/valuables.mjs";
import { UTILITY_RULES, UTILITY_ICON_MAP, utilityRuleId } from "../rules/utility.mjs";
import { ICON_FALLBACKS } from "../integrations/loot-icons.mjs";
export function createConfigurationUi({ foundry, Hooks, window, Dialog, localize, format, getSavedConfiguration, saveConfiguration, generateLoot, getLocalizedEntryName }) {
function readItemSelection(root, category) {
  return Object.fromEntries(
    [...(root?.querySelectorAll?.(`[data-item-category="${category}"]`) ?? [])]
      .map(input => [input.dataset.itemId, Boolean(input.checked)])
  );
}

function getGemCatalog() {
  const catalog = {};
  for (const table of Object.values(GEM_TABLES)) {
    for (const gem of table) {
      const id = normalizeName(getLocalizedEntryName(gem)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (!id || catalog[id]) continue;
      catalog[id] = {
        nameKey: gem.nameKey,
        img: GEM_ICON_BY_KEY[gem.nameKey] ?? ICON_FALLBACKS.gem,
        value: gem.value
      };
    }
  }
  return catalog;
}

function tableCatalog(table, kind) {
  return Object.fromEntries(table.map(entry => [entry.id, {
    nameKey: entry.nameKey,
    value: entry.value,
    img: VALUABLE_ICON_PATHS[entry.id] ?? ICON_FALLBACKS[kind]
  }]));
}

function getUtilityCatalog(category = null) {
  return Object.fromEntries(UTILITY_RULES.flatMap((rule, index) => {
    const ruleCategory = rule.category ?? "miscellaneous";
    if (category && ruleCategory !== category) return [];
    const id = utilityRuleId(rule, index);
    const label = rule.aliases?.[0] ?? localize("EASYLOOT.Config.Catalog.GamingSets");
    return [[id, {
      label: rule.fallback?.nameKey ? localize(rule.fallback.nameKey) : label,
      img: rule.fallback?.img ?? UTILITY_ICON_MAP[id] ?? DEFAULT_LOOT_ICON
    }]];
  }));
}

function getSupplyCatalog() {
  return {
    torch: { label: localize("EASYLOOT.Items.Torch"), img: "icons/sundries/lights/torch-brown-lit.webp" },
    rations: { label: localize("EASYLOOT.Items.Rations"), img: "icons/consumables/food/berries-ration-round-red.webp" },
    ...getUtilityCatalog("supplies")
  };
}

function hiddenCatalogInputs(category, catalog, selection = {}) {
  return Object.keys(catalog).map(id => `<input type="checkbox" hidden data-item-category="${category}" data-item-id="${id}" ${checked(selection?.[id] !== false)}>`).join("");
}

function configurableToggle({ name, label, enabled, category, catalog, selection, hint = "", compact = false }) {
  return `<div class="configurable-toggle el-toggle-card${compact ? " compact" : ""}">
    <label class="el-toggle-main">
      <span class="el-toggle-copy"><strong>${label}</strong>${hint ? `<small>${hint}</small>` : ""}</span>
      <input class="el-switch-input" type="checkbox" name="${name}" ${checked(enabled)}>
    </label>
    <button type="button" class="catalog-config-button" data-config-category="${category}" title="${localize("EASYLOOT.Actions.ConfigureItems")}" aria-label="${localize("EASYLOOT.Actions.ConfigureItems")}"><i class="fas fa-gear"></i></button>
    ${hiddenCatalogInputs(category, catalog, selection)}
  </div>`;
}

function simpleToggle({ name, label, enabled, hint = "" }) {
  return `<label class="el-toggle-card el-toggle-main el-toggle-simple">
    <span class="el-toggle-copy"><strong>${label}</strong>${hint ? `<small>${hint}</small>` : ""}</span>
    <input class="el-switch-input" type="checkbox" name="${name}" ${checked(enabled)}>
  </label>`;
}

function catalogRows(catalog, category, selection = {}) {
  return Object.entries(catalog).map(([id, entry]) => {
    const base = entry.label ?? localize(entry.nameKey);
    const label = Number.isFinite(Number(entry.value)) ? `${base} — ${entry.value} GP` : base;
    return `<label class="catalog-item-row">
      <input type="checkbox" data-modal-item-category="${category}" data-item-id="${id}" ${checked(selection[id] !== false)}>
      <img src="${escapeAttribute(entry.img)}" alt="" width="32" height="32">
      <span>${label}</span>
    </label>`;
  }).join("");
}

async function openCatalogConfiguration(parent, category, title, catalog) {
  const selection = Object.fromEntries([...parent.querySelectorAll(`[data-item-category="${category}"]`)].map(input => [input.dataset.itemId, input.checked]));
  const content = `<div class="easy-loot-catalog-window"><div class="catalog-actions"><button type="button" data-modal-action="all">${localize("EASYLOOT.Actions.EnableAll")}</button><button type="button" data-modal-action="none">${localize("EASYLOOT.Actions.DisableAll")}</button></div><div class="catalog-grid">${catalogRows(catalog, category, selection)}</div></div>`;
  const DialogV2 = foundry?.applications?.api?.DialogV2;
  let result = null;
  if (DialogV2?.wait) {
    const hook = Hooks.on("renderDialogV2", (_app, element) => {
      const root = element?.[0] ?? element;
      const window = root?.querySelector?.(".easy-loot-catalog-window");
      if (!window) return;
      for (const button of window.querySelectorAll("[data-modal-action]")) button.addEventListener("click", () => {
        const state = button.dataset.modalAction === "all";
        for (const input of window.querySelectorAll("[data-modal-item-category]")) input.checked = state;
      });
    });
    try {
      result = await DialogV2.wait({window:{title,icon:"fas fa-gear",resizable:true},position:{width:520,height:600},content,buttons:[{action:"cancel",label:localize("EASYLOOT.Actions.Cancel")},{action:"save",label:localize("EASYLOOT.Actions.SaveConfiguration"),default:true,callback:(_e,b)=>Object.fromEntries([...b.form.querySelectorAll("[data-modal-item-category]")].map(i=>[i.dataset.itemId,i.checked]))}],rejectClose:false});
    } finally { Hooks.off("renderDialogV2", hook); }
  } else {
    result = await new Promise(resolve => new Dialog({title,content:`<form>${content}</form>`,buttons:{cancel:{label:localize("EASYLOOT.Actions.Cancel"),callback:()=>resolve(null)},save:{label:localize("EASYLOOT.Actions.SaveConfiguration"),callback:html=>{const root=html?.[0]??html;resolve(Object.fromEntries([...root.querySelectorAll("[data-modal-item-category]")].map(i=>[i.dataset.itemId,i.checked])));}}},default:"save",render:html=>{const root=html?.[0]??html;for(const b of root.querySelectorAll("[data-modal-action]"))b.addEventListener("click",()=>{const state=b.dataset.modalAction==="all";for(const i of root.querySelectorAll("[data-modal-item-category]"))i.checked=state;});},close:()=>resolve(null)},{width:520,height:600,resizable:true}).render(true));
  }
  if (!result || result === "cancel") return;
  for (const input of parent.querySelectorAll(`[data-item-category="${category}"]`)) input.checked = result[input.dataset.itemId] !== false;
}

function getCatalogDefinitions() {
  return {
    gems: { title: localize("EASYLOOT.Config.Catalog.GemList"), catalog: getGemCatalog() },
    rings: { title: localize("EASYLOOT.Config.Valuables.Rings"), catalog: tableCatalog(RING_TABLE, "ring") },
    necklaces: { title: localize("EASYLOOT.Config.Valuables.Necklaces"), catalog: tableCatalog(NECKLACE_TABLE, "necklace") },
    narrativeItems: { title: localize("EASYLOOT.Config.Catalog.NarrativeItems"), catalog: NARRATIVE_ITEM_CATALOG },
    narrativeHooks: { title: localize("EASYLOOT.Config.Catalog.NarrativeHooks"), catalog: NARRATIVE_HOOK_CATALOG },
    usefulTools: { title: localize("EASYLOOT.Config.OtherDrops.UsefulTools"), catalog: getUtilityCatalog("tools") },
    supplies: { title: localize("EASYLOOT.Config.Catalog.Supplies"), catalog: getSupplyCatalog() },
    miscellaneous: { title: localize("EASYLOOT.Config.OtherDrops.Miscellaneous"), catalog: getUtilityCatalog("miscellaneous") }
  };
}

function readConfigurationForm(root) {
  const has = name => Boolean(root?.querySelector?.(`[name="${name}"]:checked`));

  return normalizeRunOptions({
    currencies: {
      cp: has("cp"),
      sp: has("sp"),
      ep: has("ep"),
      gp: has("gp"),
      pp: has("pp")
    },
    primaryCurrency: root?.querySelector?.('[name="primaryCurrency"]')?.value ?? "gp",
    wealthLevel: root?.querySelector?.('[name="wealthLevel"]')?.value ?? "normal",
    valuables: {
      gems: has("gems"),
      rings: has("rings"),
      necklaces: has("necklaces")
    },
    itemSelections: {
      gems: readItemSelection(root, "gems"),
      narrativeItems: readItemSelection(root, "narrativeItems"),
      narrativeHooks: readItemSelection(root, "narrativeHooks"),
      rings: readItemSelection(root, "rings"),
      necklaces: readItemSelection(root, "necklaces"),
      usefulTools: readItemSelection(root, "usefulTools"),
      supplies: readItemSelection(root, "supplies"),
      miscellaneous: readItemSelection(root, "miscellaneous")
    },
    narrativeItems: has("narrativeItems"),
    narrativeHooks: has("narrativeHooks"),
    healingPotions: has("healingPotions"),
    spellScrolls: has("spellScrolls"),
    spellScrollMode: root?.querySelector?.('[name="spellScrollMode"]')?.value ?? "known",
    usefulTools: has("usefulTools"),
    supplies: has("supplies"),
    miscellaneous: has("miscellaneous"),
    carryingItems: has("carryingItems"),
    automaticLootMode: root?.querySelector?.('[name="automaticLootMode"]')?.value ?? "off",
    deleteTokens: has("deleteTokens"),
    lootIcon: root?.querySelector?.('[name="lootIcon"]')?.value
      ?? root?.querySelector?.('[name="lootIcon"]')?.getAttribute?.("value")
      ?? DEFAULT_LOOT_ICON
  });
}

function checked(value) {
  return value ? "checked" : "";
}

function buildConfigurationFields(current) {
  return `
    <header class="el-config-header">
      <div class="el-config-mark"><i class="fas fa-sack-dollar" aria-hidden="true"></i></div>
      <div class="el-config-heading">
        <h1>${localize("EASYLOOT.Config.Header.Title")}</h1>
        <p>${localize("EASYLOOT.Config.Header.Subtitle")}</p>
      </div>
    </header>

    <nav class="el-tabs" aria-label="${localize("EASYLOOT.Config.Tabs.Label")}">
      <button type="button" class="active" data-el-tab="treasure"><i class="fas fa-coins" aria-hidden="true"></i><span>${localize("EASYLOOT.Config.Tabs.Treasure")}</span></button>
      <button type="button" data-el-tab="drops"><i class="fas fa-gem" aria-hidden="true"></i><span>${localize("EASYLOOT.Config.Tabs.Drops")}</span></button>
      <button type="button" data-el-tab="token"><i class="fas fa-chess-pawn" aria-hidden="true"></i><span>${localize("EASYLOOT.Config.Tabs.Token")}</span></button>
    </nav>

    <div class="el-panel-stack">
      <section class="el-panel active" data-el-panel="treasure">
        <div class="el-section-title">
          <div><span class="el-kicker">${localize("EASYLOOT.Config.Tabs.Treasure")}</span><h2>${localize("EASYLOOT.Config.Currency.Title")}</h2></div>
          <i class="fas fa-coins" aria-hidden="true"></i>
        </div>
        <p class="el-hint">${localize("EASYLOOT.Config.Currency.Hint")}</p>

        <div class="el-setting-grid el-setting-grid-two">
          <label class="el-setting-card">
            <span><strong>${localize("EASYLOOT.Config.Currency.Primary")}</strong><small>${localize("EASYLOOT.Config.Currency.PrimaryHint")}</small></span>
            <select name="primaryCurrency">
              <option value="gp" ${current.primaryCurrency === "gp" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.Gold")}</option>
              <option value="sp" ${current.primaryCurrency === "sp" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.Silver")}</option>
              <option value="cp" ${current.primaryCurrency === "cp" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.Copper")}</option>
              <option value="ep" ${current.primaryCurrency === "ep" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.Electrum")}</option>
              <option value="pp" ${current.primaryCurrency === "pp" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.Platinum")}</option>
              <option value="none" ${current.primaryCurrency === "none" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.NoPrimary")}</option>
            </select>
          </label>
          <label class="el-setting-card">
            <span><strong>${localize("EASYLOOT.Config.Currency.WealthLevel")}</strong><small>${localize("EASYLOOT.Config.Currency.WealthLevelHint")}</small></span>
            <select name="wealthLevel">
              <option value="veryLow" ${current.wealthLevel === "veryLow" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.WealthVeryLow")}</option>
              <option value="low" ${current.wealthLevel === "low" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.WealthLow")}</option>
              <option value="normal" ${current.wealthLevel === "normal" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.WealthNormal")}</option>
              <option value="high" ${current.wealthLevel === "high" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.WealthHigh")}</option>
              <option value="veryHigh" ${current.wealthLevel === "veryHigh" ? "selected" : ""}>${localize("EASYLOOT.Config.Currency.WealthVeryHigh")}</option>
            </select>
          </label>
        </div>

        <h3 class="el-subtitle">${localize("EASYLOOT.Config.Currency.Denominations")}</h3>
        <div class="el-coin-grid">
          <label class="el-coin-option"><input type="checkbox" name="cp" ${checked(current.currencies.cp)}><span><b>CP</b><small>${localize("EASYLOOT.Config.Currency.Copper")}</small></span></label>
          <label class="el-coin-option"><input type="checkbox" name="sp" ${checked(current.currencies.sp)}><span><b>SP</b><small>${localize("EASYLOOT.Config.Currency.Silver")}</small></span></label>
          <label class="el-coin-option"><input type="checkbox" name="ep" ${checked(current.currencies.ep)}><span><b>EP</b><small>${localize("EASYLOOT.Config.Currency.Electrum")}</small></span></label>
          <label class="el-coin-option"><input type="checkbox" name="gp" ${checked(current.currencies.gp)}><span><b>GP</b><small>${localize("EASYLOOT.Config.Currency.Gold")}</small></span></label>
          <label class="el-coin-option"><input type="checkbox" name="pp" ${checked(current.currencies.pp)}><span><b>PP</b><small>${localize("EASYLOOT.Config.Currency.Platinum")}</small></span></label>
        </div>

        <div class="el-section-title el-section-title-spaced">
          <div><h2>${localize("EASYLOOT.Config.Valuables.Title")}</h2><p>${localize("EASYLOOT.Config.Valuables.Hint")}</p></div>
          <i class="fas fa-gem" aria-hidden="true"></i>
        </div>
        <div class="el-toggle-grid el-toggle-grid-three">
          ${configurableToggle({name:"gems",label:localize("EASYLOOT.Config.Valuables.Gems"),enabled:current.valuables.gems,category:"gems",catalog:getGemCatalog(),selection:current.itemSelections.gems,compact:true})}
          ${configurableToggle({name:"rings",label:localize("EASYLOOT.Config.Valuables.Rings"),enabled:current.valuables.rings,category:"rings",catalog:tableCatalog(RING_TABLE,"ring"),selection:current.itemSelections.rings,compact:true})}
          ${configurableToggle({name:"necklaces",label:localize("EASYLOOT.Config.Valuables.Necklaces"),enabled:current.valuables.necklaces,category:"necklaces",catalog:tableCatalog(NECKLACE_TABLE,"necklace"),selection:current.itemSelections.necklaces,compact:true})}
        </div>
      </section>

      <section class="el-panel" data-el-panel="drops">
        <div class="el-section-title">
          <div><span class="el-kicker">${localize("EASYLOOT.Config.Tabs.Drops")}</span><h2>${localize("EASYLOOT.Config.OtherDrops.Title")}</h2><p>${localize("EASYLOOT.Config.OtherDrops.Hint")}</p></div>
          <i class="fas fa-box-open" aria-hidden="true"></i>
        </div>

        <div class="el-toggle-grid el-toggle-grid-two">
          ${simpleToggle({name:"healingPotions",label:localize("EASYLOOT.Config.OtherDrops.HealingPotions"),enabled:current.healingPotions,hint:localize("EASYLOOT.Config.OtherDrops.HealingPotionsHint")})}
          ${simpleToggle({name:"carryingItems",label:localize("EASYLOOT.Config.OtherDrops.CarryingItems"),enabled:current.carryingItems,hint:localize("EASYLOOT.Config.OtherDrops.CarryingItemsHint")})}
          ${configurableToggle({name:"usefulTools",label:localize("EASYLOOT.Config.OtherDrops.UsefulTools"),enabled:current.usefulTools,category:"usefulTools",catalog:getUtilityCatalog("tools"),selection:current.itemSelections.usefulTools,hint:localize("EASYLOOT.Config.OtherDrops.UsefulToolsHint")})}
          ${configurableToggle({name:"supplies",label:localize("EASYLOOT.Config.Catalog.Supplies"),enabled:current.supplies,category:"supplies",catalog:getSupplyCatalog(),selection:current.itemSelections.supplies,hint:localize("EASYLOOT.Config.Catalog.SuppliesHint")})}
          ${configurableToggle({name:"miscellaneous",label:localize("EASYLOOT.Config.OtherDrops.Miscellaneous"),enabled:current.miscellaneous,category:"miscellaneous",catalog:getUtilityCatalog("miscellaneous"),selection:current.itemSelections.miscellaneous,hint:localize("EASYLOOT.Config.OtherDrops.MiscellaneousHint")})}
        </div>

        <div class="el-scroll-card">
          <div class="el-scroll-toggle">
            <span class="el-icon-badge"><i class="fas fa-scroll" aria-hidden="true"></i></span>
            <label class="el-toggle-main">
              <span class="el-toggle-copy"><strong>${localize("EASYLOOT.Config.OtherDrops.SpellScrolls")}</strong><small>${localize("EASYLOOT.Config.OtherDrops.SpellScrollsHint")}</small></span>
              <input class="el-switch-input" type="checkbox" name="spellScrolls" ${checked(current.spellScrolls)}>
            </label>
          </div>
          <label class="el-scroll-mode"><span>${localize("EASYLOOT.Config.Scrolls.Mode")}</span><select name="spellScrollMode"><option value="known" ${current.spellScrollMode === "known" ? "selected" : ""}>${localize("EASYLOOT.Config.Scrolls.KnownShort")}</option><option value="random" ${current.spellScrollMode === "random" ? "selected" : ""}>${localize("EASYLOOT.Config.Scrolls.RandomShort")}</option></select></label>
        </div>

        <div class="el-section-title el-section-title-spaced">
          <div><h2>${localize("EASYLOOT.Config.Catalog.NarrativeTitle")}</h2><p>${localize("EASYLOOT.Config.Catalog.NarrativeIntro")}</p></div>
          <i class="fas fa-feather-pointed" aria-hidden="true"></i>
        </div>
        <div class="el-toggle-grid el-toggle-grid-two">
          ${configurableToggle({name:"narrativeItems",label:localize("EASYLOOT.Config.Catalog.NarrativeItems"),enabled:current.narrativeItems,category:"narrativeItems",catalog:NARRATIVE_ITEM_CATALOG,selection:current.itemSelections.narrativeItems,hint:localize("EASYLOOT.Config.Catalog.NarrativeItemsHint")})}
          ${configurableToggle({name:"narrativeHooks",label:localize("EASYLOOT.Config.Catalog.NarrativeHooks"),enabled:current.narrativeHooks,category:"narrativeHooks",catalog:NARRATIVE_HOOK_CATALOG,selection:current.itemSelections.narrativeHooks,hint:localize("EASYLOOT.Config.Catalog.NarrativeHooksHint")})}
        </div>
      </section>

      <section class="el-panel" data-el-panel="token">
        <div class="el-section-title">
          <div><span class="el-kicker">${localize("EASYLOOT.Config.Tabs.Token")}</span><h2>${localize("EASYLOOT.Config.TokenHandling.Title")}</h2><p>${localize("EASYLOOT.Config.TokenHandling.Intro")}</p></div>
          <i class="fas fa-chess-pawn" aria-hidden="true"></i>
        </div>
        <div class="el-field-stack">
          <label class="el-field-label" for="easy-loot-automatic-mode">
            <strong>${localize("EASYLOOT.Config.TokenHandling.AutomaticModeLabel")}</strong>
            <small>${localize("EASYLOOT.Config.TokenHandling.AutomaticModeHint")}</small>
          </label>
          <select id="easy-loot-automatic-mode" name="automaticLootMode">
            <option value="off" ${current.automaticLootMode === "off" ? "selected" : ""}>${localize("EASYLOOT.Config.TokenHandling.AutomaticModeOff")}</option>
            <option value="death" ${current.automaticLootMode === "death" ? "selected" : ""}>${localize("EASYLOOT.Config.TokenHandling.AutomaticModeDeath")}</option>
            <option value="combat-end" ${current.automaticLootMode === "combat-end" ? "selected" : ""}>${localize("EASYLOOT.Config.TokenHandling.AutomaticModeCombatEnd")}</option>
          </select>
        </div>
        ${simpleToggle({name:"deleteTokens",label:localize("EASYLOOT.Config.TokenHandling.DeleteLabel"),enabled:current.deleteTokens,hint:localize("EASYLOOT.Config.TokenHandling.DeleteHint")})}

        <div class="el-section-title el-section-title-spaced">
          <div><h2>${localize("EASYLOOT.Config.Appearance.Title")}</h2><p>${localize("EASYLOOT.Config.Appearance.Hint")}</p></div>
          <i class="fas fa-image" aria-hidden="true"></i>
        </div>
        <div class="loot-icon-picker">
          <div class="loot-icon-frame"><img class="loot-icon-preview" src="${escapeAttribute(current.lootIcon)}" alt="" width="88" height="88"></div>
          <div class="loot-icon-controls">
            <div class="el-field-label"><strong>${localize("EASYLOOT.Config.Appearance.Image")}</strong><small>${localize("EASYLOOT.Config.Appearance.ImageHint")}</small></div>
            <file-picker name="lootIcon" type="imagevideo" value="${escapeAttribute(current.lootIcon)}"></file-picker>
            <button type="button" class="loot-icon-reset" data-default-icon="${escapeAttribute(DEFAULT_LOOT_ICON)}">
              <i class="fas fa-rotate-left" aria-hidden="true"></i>
              ${localize("EASYLOOT.Actions.RestoreDefault")}
            </button>
          </div>
        </div>
        <div class="el-note"><i class="fas fa-circle-info" aria-hidden="true"></i><span>${localize("EASYLOOT.Config.Appearance.Note")}</span></div>
      </section>
    </div>`;
}

function setupConfigurationInteractions(root) {
  const container = root?.querySelector?.(".easy-loot-config")
    ? root.querySelector(".easy-loot-config")
    : root?.matches?.(".easy-loot-config")
      ? root
      : null;

  if (!container || container.dataset.easyLootReady === "true") return;
  container.dataset.easyLootReady = "true";

  const tabButtons = [...container.querySelectorAll("[data-el-tab]")];
  const panels = [...container.querySelectorAll("[data-el-panel]")];
  const activateTab = tabId => {
    for (const button of tabButtons) {
      const active = button.dataset.elTab === tabId;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    }
    for (const panel of panels) panel.classList.toggle("active", panel.dataset.elPanel === tabId);
  };
  for (const button of tabButtons) button.addEventListener("click", () => activateTab(button.dataset.elTab));

  const preview = container.querySelector(".loot-icon-preview");
  const picker = container.querySelector('[name="lootIcon"]');
  const reset = container.querySelector(".loot-icon-reset");

  const readPickerValue = () => normalizeLootIcon(
    picker?.value ?? picker?.getAttribute?.("value") ?? DEFAULT_LOOT_ICON
  );

  const updatePreview = () => {
    if (preview) preview.src = readPickerValue();
  };

  picker?.addEventListener?.("change", updatePreview);
  picker?.addEventListener?.("input", updatePreview);

  const definitions = getCatalogDefinitions();
  for (const button of container.querySelectorAll("[data-config-category]")) {
    button.addEventListener("click", async () => {
      const category = button.dataset.configCategory;
      const definition = definitions[category];
      if (definition) await openCatalogConfiguration(container, category, definition.title, definition.catalog);
    });
  }

  reset?.addEventListener("click", () => {
    const defaultIcon = reset.dataset.defaultIcon || DEFAULT_LOOT_ICON;
    if (picker) {
      picker.value = defaultIcon;
      picker.setAttribute?.("value", defaultIcon);
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (preview) preview.src = defaultIcon;
  });
}

async function openConfiguration() {
  const current = getSavedConfiguration();
  const fields = buildConfigurationFields(current);

  const DialogV2 = foundry?.applications?.api?.DialogV2;
  if (DialogV2?.wait) {
    let dialogHookId = null;
    let applicationHookId = null;
    const attach = (_app, element) => {
      const root = element?.[0] ?? element;
      if (!root?.querySelector?.(".easy-loot-config")) return;
      setupConfigurationInteractions(root);
      if (dialogHookId !== null) Hooks.off("renderDialogV2", dialogHookId);
      if (applicationHookId !== null) Hooks.off("renderApplicationV2", applicationHookId);
    };
    dialogHookId = Hooks.on("renderDialogV2", attach);
    applicationHookId = Hooks.on("renderApplicationV2", attach);

    let result = null;
    try {
      result = await DialogV2.wait({
        window: {
          title: localize("EASYLOOT.Config.WindowTitle"),
          icon: "fas fa-sack-dollar",
          resizable: true
        },
        position: {
          width: Math.min(840, Math.max(600, window.innerWidth - 96))
        },
        content: `<div class="easy-loot-config">${fields}</div>`,
        buttons: [
          { action: "cancel", label: localize("EASYLOOT.Actions.Cancel") },
          {
            action: "save",
            label: localize("EASYLOOT.Actions.SaveConfiguration"),
            icon: "fas fa-floppy-disk",
            default: true,
            callback: (_event, button) => readConfigurationForm(button.form)
          }
        ],
        rejectClose: false
      });
    } finally {
      if (dialogHookId !== null) Hooks.off("renderDialogV2", dialogHookId);
      if (applicationHookId !== null) Hooks.off("renderApplicationV2", applicationHookId);
    }

    if (!result || result === "cancel") return null;
    return saveConfiguration(result);
  }

  return new Promise(resolve => {
    new Dialog({
      title: localize("EASYLOOT.Config.WindowTitle"),
      content: `<form class="easy-loot-config">${fields}</form>`,
      buttons: {
        cancel: {
          label: localize("EASYLOOT.Actions.Cancel"),
          callback: () => resolve(null)
        },
        save: {
          icon: '<i class="fas fa-floppy-disk"></i>',
          label: localize("EASYLOOT.Actions.SaveConfiguration"),
          callback: async html => {
            const root = html?.[0] ?? html;
            const form = root?.querySelector?.("form.easy-loot-config");
            const options = form ? readConfigurationForm(form) : current;
            resolve(await saveConfiguration(options));
          }
        }
      },
      default: "save",
      render: html => setupConfigurationInteractions(html?.[0] ?? html),
      close: () => resolve(null)
    }, {
      width: Math.min(840, Math.max(600, window.innerWidth - 96)),
      resizable: true
    }).render(true);
  });
}

async function configureAndGenerate(options = {}) {
  const configuration = await openConfiguration();
  if (!configuration) return { successCount: 0, failureCount: 0, skippedCount: 0, cancelled: true };
  return generateLoot({ ...configuration, ...options });
}



return { readItemSelection, getGemCatalog, tableCatalog, getUtilityCatalog, getSupplyCatalog, getCatalogDefinitions, readConfigurationForm, buildConfigurationFields, setupConfigurationInteractions, openConfiguration, configureAndGenerate };
}
