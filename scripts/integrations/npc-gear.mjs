import { normalizeName } from "../core/normalization.mjs";
import { LOOTABLE_TYPES, EXCLUDED_ITEM_NAMES, NON_LOOTABLE_ATTACK_NAMES, PHYSICAL_WEAPON_ALIASES } from "../rules/gear.mjs";
import { getLootIdentity, getCreatureType } from "./creature-identity.mjs";
import { getItemQuantity, cloneItemData, isSpecialOrMagicalItem } from "./item-data.mjs";
import { findCanonicalItemDocument, normalizeRulesYear, getWorldRulesYear } from "./item-catalog.mjs";
export function isExcludedItem(item) {
  const normalized =
    normalizeName(item.name);

  return EXCLUDED_ITEM_NAMES.some(name => {
    const excluded = normalizeName(name);

    return (
      normalized === excluded ||
      normalized.startsWith(`${excluded} `) ||
      normalized.endsWith(` ${excluded}`)
    );
  });
}

export function isNaturalWeapon(item) {
  if (item?.type !== "weapon") {
    return false;
  }

  /*
   * In dnd5e 5.3, attacks such as Deadly Ray and Dread Scythe
   * may be weapon Items with the Natural subtype.
   */
  const weaponType =
    foundry.utils.getProperty(
      item,
      "system.type.value"
    ) ??
    foundry.utils.getProperty(
      item,
      "system.type"
    ) ??
    foundry.utils.getProperty(
      item,
      "system.weaponType"
    ) ??
    "";

  const normalizedType =
    normalizeName(
      typeof weaponType === "string"
        ? weaponType
        : weaponType?.value
    );

  return (
    normalizedType === "natural" ||
    normalizedType === "natural weapon" ||
    normalizedType === "naturalweapon"
  );
}

// ============================================================
// WORLD AND COMPENDIUM ITEM LOOKUP
// ============================================================

export function getItemActivities(item) {
  const activities = foundry.utils.getProperty(item, "system.activities");
  if (!activities) return [];
  if (activities instanceof Map || activities instanceof Collection) return Array.from(activities.values());
  if (Array.isArray(activities)) return activities;
  if (typeof activities === "object") return Object.values(activities);
  return [];
}

export function isSpellLikeAttackItem(item) {
  if (item?.type !== "weapon") return false;
  const name = normalizeName(item.name);
  if (NON_LOOTABLE_ATTACK_NAMES.some(term => name.includes(term))) return true;
  return getItemActivities(item).some(activity => {
    const classification = normalizeName(activity?.attack?.type?.classification ?? activity?.attack?.type ?? activity?.type ?? "");
    const activation = normalizeName(activity?.activation?.type ?? "");
    return classification === "spell" || activation === "legendary" || activation === "lair";
  });
}

export function getBaseItemIdentifier(item) {
  const value = foundry.utils.getProperty(item, "system.type.baseItem") ?? foundry.utils.getProperty(item, "system.baseItem") ?? "";
  return String(value ?? "").trim();
}

export async function resolvePhysicalCarriedItem(item, actor) {
  if (item.type !== "weapon") return item;
  if (isNaturalWeapon(item) || isSpellLikeAttackItem(item)) return null;

  const actorName = normalizeName(actor?.name);
  const itemName = normalizeName(item.name);
  if ((actorName.includes("balor") && ["longsword", "whip"].some(x => itemName.includes(x))) ||
      (actorName.includes("solar") && itemName.includes("slaying longbow")) ||
      (actorName.includes("iron golem") && itemName.includes("sword"))) return null;

  const preferredRules = normalizeRulesYear(
    foundry.utils.getProperty(item, "system.source.rules")
  ) ?? getWorldRulesYear();

  const baseItem = getBaseItemIdentifier(item);
  if (baseItem) {
    const canonicalByName = await findCanonicalItemDocument(item.name, "weapon", { preferredRules });
    if (canonicalByName) return canonicalByName;
  }

  const alias = Object.entries(PHYSICAL_WEAPON_ALIASES).find(([term]) => itemName.includes(term))?.[1];
  if (alias) return await findCanonicalItemDocument(
    alias,
    alias === "Shield" ? "equipment" : "weapon",
    { preferredRules }
  ) ?? item;

  const canonical = await findCanonicalItemDocument(item.name, "weapon", { preferredRules });
  if (canonical) return canonical;

  // A weapon-shaped NPC action with no canonical equipment counterpart is a stat-block feature, not loot.
  return null;
}

export function itemHasSystemProperty(item, property) {
  const properties = foundry.utils.getProperty(item, "system.properties");
  const wanted = String(property ?? "").trim();
  if (!wanted || !properties) return false;

  if (typeof properties.has === "function") {
    return properties.has(wanted);
  }

  if (Array.isArray(properties)) {
    return properties.includes(wanted);
  }

  if (typeof properties === "object") {
    return Boolean(properties[wanted]);
  }

  return false;
}

export async function resolveNativeNpcGear(item) {
  if (!itemHasSystemProperty(item, "gear")) return null;

  const asGear = item?.system?.asGear;
  if (typeof asGear !== "function") {
    // Older dnd5e versions or third-party data may expose the flag without the helper.
    return item;
  }

  try {
    return await asGear.call(item.system) ?? item;
  } catch (error) {
    console.warn(
      `EasyLoot | Native dnd5e NPC Gear resolution failed for "${item.name}". Falling back to legacy gear detection.`,
      error
    );
    return null;
  }
}

export async function getNpcGear(actor) {
  const accepted = [];
  const identity = getLootIdentity(actor, getCreatureType(actor));
  if (identity.modifiers.has("incorporeal")) return accepted;

  for (const item of actor.items) {
    if (!LOOTABLE_TYPES.has(item.type) || isExcludedItem(item) || isNaturalWeapon(item)) continue;

    const quantity = getItemQuantity(item);
    const nativeGear = itemHasSystemProperty(item, "gear");
    let sourceItem = null;
    let source = "actor.items";

    /*
     * dnd5e 5.3+ marks physical NPC inventory with the `gear` property and
     * exposes system.asGear() to retrieve the claimable form of that Item.
     * Prefer that supported system API for 2024 NPCs instead of trying to
     * reconstruct the item from its stat-block name.
     */
    if (nativeGear) {
      sourceItem = await resolveNativeNpcGear(item);
      if (sourceItem) source = "dnd5e-native-gear";
    }

    /*
     * Preserve the previous resolver as a compatibility fallback for 2014,
     * homebrew, imported, and third-party Actors that do not use native Gear.
     */
    if (!sourceItem) {
      if (isSpellLikeAttackItem(item)) continue;

      sourceItem = item;
      source = "actor.items";

      if (item.type === "weapon") {
        sourceItem = await resolvePhysicalCarriedItem(item, actor);
        if (!sourceItem) continue;
        source = sourceItem === item ? "actor.items" : "canonical-weapon";
      } else if (!isSpecialOrMagicalItem(item) && ["equipment", "tool", "consumable"].includes(item.type)) {
        const preferredRules = normalizeRulesYear(
          foundry.utils.getProperty(item, "system.source.rules")
        ) ?? getWorldRulesYear();
        const canonical = await findCanonicalItemDocument(item.name, item.type, { preferredRules });
        if (canonical) { sourceItem = canonical; source = "canonical"; }
      }
    }

    // Mindless creatures retain only unequivocal physical gear; personal loot is generated nowhere else.
    if (identity.modifiers.has("mindless") && !["weapon", "equipment"].includes(sourceItem.type)) continue;

    accepted.push({
      item: cloneItemData(sourceItem, quantity),
      quantity,
      source,
      sourceItemId: item.id ?? item._id ?? null,
      sourceContainerId: foundry.utils.getProperty(item, "system.container") ?? null
    });
  }
  return accepted;
}

