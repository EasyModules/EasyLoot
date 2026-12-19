export const GEM_TABLES = {
  25: [
    { nameKey: "EASYLOOT.Items.Azurite", value: 5 },
    { nameKey: "EASYLOOT.Items.Obsidian", value: 10 },
    { nameKey: "EASYLOOT.Items.LapisLazuli", value: 15 },
    { nameKey: "EASYLOOT.Items.Malachite", value: 20 },
    { nameKey: "EASYLOOT.Items.Turquoise", value: 25 }
  ],
  100: [
    { nameKey: "EASYLOOT.Items.Bloodstone", value: 35 },
    { nameKey: "EASYLOOT.Items.Moonstone", value: 65 },
    { nameKey: "EASYLOOT.Items.Citrine", value: 80 },
    { nameKey: "EASYLOOT.Items.Zircon", value: 100 }
  ],
  300: [
    { nameKey: "EASYLOOT.Items.Amber", value: 125 },
    { nameKey: "EASYLOOT.Items.Amethyst", value: 150 },
    { nameKey: "EASYLOOT.Items.Pearl", value: 200 },
    { nameKey: "EASYLOOT.Items.Jade", value: 250 },
    { nameKey: "EASYLOOT.Items.Aquamarine", value: 300 }
  ],
  1000: [
    { nameKey: "EASYLOOT.Items.Topaz", value: 400 },
    { nameKey: "EASYLOOT.Items.Emerald", value: 500 },
    { nameKey: "EASYLOOT.Items.BlueSapphire", value: 600 },
    { nameKey: "EASYLOOT.Items.Ruby", value: 750 },
    { nameKey: "EASYLOOT.Items.Diamond", value: 1000 }
  ]
};

/*
 * Base gem chances by creature type.
 * Beasts have a 0% chance and therefore do not generate gems.
 */
export const GEM_CHANCES = {
  humanoid: 8,
  beast: 0,
  undead: 18,
  construct: 3,
  dragon: 22,
  elemental: 0,
  fey: 12,
  fiend: 9,
  celestial: 15,
  aberration: 6,
  monstrosity: 6,
  ooze: 1,
  plant: 2,
  giant: 10
};

// ============================================================
// POTIONS
// ============================================================

export const GEM_ICON_BY_KEY = Object.freeze({
  "EASYLOOT.Items.Azurite": "icons/commodities/gems/gem-fragments-turquoise.webp",
  "EASYLOOT.Items.Obsidian": "icons/commodities/gems/gem-faceted-round-black.webp",
  "EASYLOOT.Items.LapisLazuli": "icons/commodities/gems/gem-rough-cushion-blue.webp",
  "EASYLOOT.Items.Malachite": "icons/commodities/gems/gem-rough-cushion-green.webp",
  "EASYLOOT.Items.Turquoise": "icons/commodities/gems/gem-rough-rose-teal.webp",
  "EASYLOOT.Items.Bloodstone": "icons/commodities/gems/gem-rough-rectangle-red.webp",
  "EASYLOOT.Items.Moonstone": "icons/commodities/gems/pearl-water.webp",
  "EASYLOOT.Items.Citrine": "icons/commodities/gems/gem-faceted-octagon-yellow.webp",
  "EASYLOOT.Items.Zircon": "icons/commodities/gems/gem-faceted-round-black.webp",
  "EASYLOOT.Items.Amber": "icons/commodities/gems/gem-amber-insect-orange.webp",
  "EASYLOOT.Items.Amethyst": "icons/commodities/gems/gem-cut-faceted-princess-purple.webp",
  "EASYLOOT.Items.Pearl": "icons/commodities/gems/pearl-natural.webp",
  "EASYLOOT.Items.Jade": "icons/commodities/gems/gem-faceted-large-green.webp",
  "EASYLOOT.Items.Aquamarine": "icons/commodities/gems/gem-rough-cushion-blue.webp",
  "EASYLOOT.Items.Topaz": "icons/commodities/gems/gem-faceted-octagon-yellow.webp",
  "EASYLOOT.Items.Emerald": "icons/commodities/gems/gem-rough-cushion-green.webp",
  // Blue Sapphire and Zircon artwork were exchanged for clearer visual distinction.
  "EASYLOOT.Items.BlueSapphire": "icons/commodities/gems/gem-faceted-round-teal.webp",
  "EASYLOOT.Items.Ruby": "icons/commodities/gems/gem-faceted-radiant-red.webp",
  // Diamond and Aquamarine artwork were exchanged; Diamond remains the highest-value gem.
  "EASYLOOT.Items.Diamond": "icons/commodities/gems/gem-faceted-radiant-teal.webp"
});

