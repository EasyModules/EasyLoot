import { MODULE_ID } from "./constants.mjs";
export function createLootDataHelpers({ localize, format }) {
  function getLocalizedEntryName(entry) {
    return entry?.nameKey ? localize(entry.nameKey) : String(entry?.name ?? "");
  }

  function createPricedLootData(entry, image) {
    return {
      name: format("EASYLOOT.Items.PricedName", {
        name: getLocalizedEntryName(entry),
        value: entry.value
      }),
      type: "loot",
      img: image,
      system: {
        quantity: 1,
        price: {
          value: entry.value,
          denomination: "gp"
        },
        description: {
          value: `<p>${format("EASYLOOT.Items.ValuableDescription", { value: entry.value })}</p>`
        }
      }
    };
  }

  function createCatalogLootEntry(id, entry, sourcePrefix) {
    const item = createSimpleLootData(localize(entry.nameKey), localize(entry.descriptionKey), entry.img);
    item.system.price = { value: Number(entry.value ?? 0), denomination: "gp" };
    item.flags = { [MODULE_ID]: { catalogId: id, catalogGroup: entry.group ?? sourcePrefix } };
    return { item, quantity: 1, source: `${sourcePrefix}:${id}` };
  }

  function createSimpleLootData(name, description, image) {
    return {
      name,
      type: "loot",
      img: image,
      system: {
        quantity: 1,
        description: {
          value: `<p>${description}</p>`
        }
      }
    };
  }


  return { getLocalizedEntryName, createPricedLootData, createCatalogLootEntry, createSimpleLootData };
}
