export const LOOTABLE_TYPES = new Set([
  "weapon",
  "equipment",
  "consumable",
  "tool",
  "loot",
  "container"
]);

export const EXCLUDED_ITEM_NAMES = [
  "bite",
  "claw",
  "talon",
  "slam",
  "gore",
  "tail",
  "tentacle",
  "pseudopod",
  "beak",
  "hoof",
  "hooves",
  "sting",
  "multiattack",
  "unarmed strike",

  "mordida",
  "garra",
  "garras",
  "cauda",
  "tentáculo",
  "tentaculo",
  "pseudópode",
  "pseudopode",
  "bico",
  "casco",
  "ferrão",
  "ferrao",
  "multiataque",
  "ataque desarmado"
];


export const NON_LOOTABLE_ATTACK_NAMES = Object.freeze([
  "hurl flame", "wing attack", "spit poison", "rock", "fist", "dread scythe", "deadly ray",
  "slaying longbow", "balor longsword", "balor whip"
]);

export const PHYSICAL_WEAPON_ALIASES = Object.freeze({
  "deva mace": "Mace", "mace": "Mace",
  "erinyes longsword": "Longsword", "erinyes longbow": "Longbow",
  "djinni scimitar": "Scimitar", "scimitar": "Scimitar",
  "heavy club": "Greatclub", "spiked shield": "Shield", "poisoned dart": "Dart",
  "spiked bone club": "Club", "harpoon": "Spear"
});

