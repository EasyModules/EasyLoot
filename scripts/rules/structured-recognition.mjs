// Semantic mappings owned by EasyLoot. These mappings do not authorize drops.
export const CLASS_PROFILE_SIGNALS = Object.freeze({
  barbarian: ["military"], fighter: ["military"], paladin: ["military", "religious"],
  rogue: ["criminal"], ranger: ["traveler", "hunter"], monk: ["religious"],
  cleric: ["religious"], druid: ["religious"], bard: ["entertainer"],
  wizard: ["arcane"], sorcerer: ["arcane"], warlock: ["arcane"], artificer: ["artisan"]
});
export const HABITAT_AFFINITY_SIGNALS = Object.freeze({
  arctic: "frost", coastal: "aquatic", underwater: "aquatic", desert: "desert",
  forest: "forest", grassland: "grassland", hill: "hill", mountain: "mountain",
  planar: "planar", swamp: "swamp", underdark: "underground", urban: "urban"
});
export const TREASURE_SIGNAL_IDS = Object.freeze(["any", "arcana", "armaments", "implements", "individual", "relics"]);
