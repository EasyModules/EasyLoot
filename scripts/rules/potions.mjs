export const POTION_TYPES = new Set([
  "humanoid",
  "giant",
  "fey",
  "celestial",
  "fiend"
]);

export const POTION_RULES = [
  {
    maxCR: 2,
    chance: 6,
    weights: {
      "Potion of Healing": 100
    }
  },
  {
    maxCR: 4,
    chance: 13,
    weights: {
      "Potion of Healing": 75,
      "Potion of Greater Healing": 25
    }
  },
  {
    maxCR: 6,
    chance: 17,
    weights: {
      "Potion of Healing": 65,
      "Potion of Greater Healing": 35
    }
  },
  {
    maxCR: 8,
    chance: 25,
    weights: {
      "Potion of Healing": 52,
      "Potion of Greater Healing": 32,
      "Potion of Superior Healing": 16
    }
  },
  {
    maxCR: 10,
    chance: 31,
    weights: {
      "Potion of Healing": 48,
      "Potion of Greater Healing": 33,
      "Potion of Superior Healing": 19
    }
  },
  {
    maxCR: 14,
    chance: 41,
    weights: {
      "Potion of Healing": 42,
      "Potion of Greater Healing": 30,
      "Potion of Superior Healing": 20,
      "Potion of Supreme Healing": 8
    }
  },
  {
    maxCR: 20,
    chance: 49,
    weights: {
      "Potion of Healing": 38,
      "Potion of Greater Healing": 29,
      "Potion of Superior Healing": 21,
      "Potion of Supreme Healing": 12
    }
  },
  {
    maxCR: 30,
    chance: 59,
    weights: {
      "Potion of Healing": 35,
      "Potion of Greater Healing": 28,
      "Potion of Superior Healing": 23,
      "Potion of Supreme Healing": 14
    }
  }
];

export const POTION_ALIASES = {
  "Potion of Healing": [
    "Potion of Healing",
    "Healing Potion",
    "Poção de Cura"
  ],

  "Potion of Greater Healing": [
    "Potion of Greater Healing",
    "Greater Healing Potion",
    "Poção de Cura Maior"
  ],

  "Potion of Superior Healing": [
    "Potion of Superior Healing",
    "Superior Healing Potion",
    "Poção de Cura Superior"
  ],

  "Potion of Supreme Healing": [
    "Potion of Supreme Healing",
    "Supreme Healing Potion",
    "Poção de Cura Suprema"
  ]
};

// ============================================================
// SUPPLIES
// ============================================================

