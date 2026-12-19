import { normalizeName } from "../core/normalization.mjs";
export function getItemQuantity(item) {
  const value = Number(
    foundry.utils.getProperty(
      item,
      "system.quantity"
    ) ?? 1
  );

  return Number.isFinite(value) && value > 0
    ? value
    : 1;
}

export function removePlutoniumFlags(itemData) {
  const data =
    foundry.utils.deepClone(itemData);

  if (
    data.flags &&
    typeof data.flags === "object"
  ) {
    for (const key of Object.keys(data.flags)) {
      if (
        key.toLowerCase().includes("plutonium")
      ) {
        delete data.flags[key];
      }
    }
  }

  return data;
}

export function cloneItemData(item, quantity = null) {
  const rawData =
    typeof item.toObject === "function"
      ? item.toObject()
      : foundry.utils.deepClone(item);

  const data =
    removePlutoniumFlags(rawData);

  delete data._id;
  delete data.folder;
  delete data.sort;
  delete data.ownership;

  if (quantity !== null) {
    foundry.utils.setProperty(
      data,
      "system.quantity",
      quantity
    );
  }

  return data;
}

export function hasItemNamed(items, aliases) {
  const list = Array.isArray(aliases)
    ? aliases
    : [aliases];

  const normalizedAliases =
    list.map(normalizeName);

  return items.some(item =>
    normalizedAliases.includes(
      normalizeName(item.name)
    )
  );
}

export function itemHasMagicalProperty(item) {
  const properties =
    foundry.utils.getProperty(
      item,
      "system.properties"
    );

  if (properties instanceof Set) {
    return properties.has("mgc");
  }

  if (Array.isArray(properties)) {
    return properties.includes("mgc");
  }

  if (
    properties &&
    typeof properties === "object"
  ) {
    return Boolean(
      properties.mgc ??
      properties.magical
    );
  }

  return false;
}

export function getItemRarities(item) {
  const modern = foundry.utils.getProperty(item, "system.rarities");
  let values = [];

  if (modern instanceof Set) values = [...modern];
  else if (Array.isArray(modern)) values = modern;
  else if (modern && typeof modern === "object") {
    values = Object.entries(modern)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([rarity]) => rarity);
  } else if (typeof modern === "string") values = [modern];

  if (!values.length) {
    const legacy = foundry.utils.getProperty(item, "system.rarity");
    if (legacy) values = [legacy];
  }

  return values.map(normalizeName).filter(Boolean);
}

export function isSpecialOrMagicalItem(item) {
  const name = normalizeName(item?.name);
  const rarities = getItemRarities(item);

  const magicalBonus = Number(
    foundry.utils.getProperty(item, "system.magicalBonus") ?? 0
  );

  return (
    itemHasMagicalProperty(item) ||
    magicalBonus > 0 ||
    rarities.some(rarity => !["none", "mundane"].includes(rarity)) ||
    /\+\s*[1-9]\b/.test(name)
  );
}

