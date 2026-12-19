// EasyLoot-owned preferences for existing catalog entries, not new item grants.
export const TREASURE_PREFERENCES = Object.freeze({
  arcana: ["spellComponentsPouch", "oldBook", "hourglass"],
  armaments: ["ceremonialDagger", "signetRing"],
  implements: ["compass", "sextant", "hourglass"],
  individual: ["pocketWatch", "familyBrooch", "perfume", "handMirror"],
  relics: ["smallIdol", "religiousTome", "ancientIdol", "ceremonialMask"]
});
export const AFFINITY_PREFERENCES = Object.freeze({
  aquatic: ["compass", "sextant", "markedMap"],
  forest: ["exoticFeather", "boneCharm", "markedMap"],
  primal: ["exoticFeather", "boneCharm"], fey: ["exoticFeather", "musicBox"],
  underground: ["candle", "markedMap"], mountain: ["compass", "markedMap"],
  desert: ["compass", "markedMap"], swamp: ["boneCharm", "markedMap"],
  grassland: ["compass", "markedMap"], hill: ["compass", "markedMap"], urban: ["sealedLetter", "ornateKey"],
  arcane: ["spellComponentsPouch", "oldBook", "hourglass"],
  divine: ["smallIdol", "religiousTome"], radiant: ["smallIdol", "religiousTome"],
  bone: ["boneCharm", "smallIdol"], blood: ["vialOfBlood"], necrotic: ["boneCharm", "vialOfBlood"],
  infernal: ["ceremonialDagger", "smallIdol"], abyssal: ["ceremonialDagger", "smallIdol"],
  planar: ["oldBook", "smallIdol"]
});
export const RANK_PREFERENCES = Object.freeze(["signetRing", "royalSeal", "sealedLetter", "nobleLedger", "familyBrooch"]);
export const DOCUMENT_LOOT_IDS = Object.freeze(["sealedLetter", "markedMap", "oldBook", "nobleLedger", "religiousTome"]);
export const STATE_PREFERENCES = Object.freeze({
  mechanical: ["hourglass", "ornateKey"], undead: ["boneCharm"], corrupted: ["vialOfBlood"],
  cursed: ["smallIdol"], possessed: ["smallIdol"], avatar: ["smallIdol"],
  thrall: ["sealedLetter"], servant: ["sealedLetter"], spawn: ["vialOfBlood"]
});
export const BOSS_REWARD_RULES = Object.freeze({ legendaryMoney: 0.2, lairMoney: 0.1, legendaryChance: 5, lairChance: 3, minimumRangeShare: 0.25, valueBias: 0.25 });
