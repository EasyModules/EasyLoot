import { normalizeName } from "../core/normalization.mjs";
export const MISC_UTILITY_NAMES = new Set([
  "parchment", "parchment (one sheet)",
  "vial", "vial (empty)", "empty vial",
  "ink pen", "pen", "ink", "ink (1 ounce bottle)", "ink bottle",
  "chalk", "chalk (1 piece)",
  "flask", "flask (empty)", "empty flask",
  "backpack", "sack", "blanket", "bedroll",
  "basket", "iron pot", "pot, iron", "mess kit"
]);

// ============================================================
// AUTOMATIC CORE ICON RESOLUTION
// ============================================================

export const UTILITY_RULES = [
  {
    category: "tools",
    aliases: ["Manacles", "Algemas"],
    profiles: ["military", "criminal"],
    chance: 5,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Ball Bearings", "Ball Bearings (Bag of 1,000)"],
    profiles: ["criminal", "criminal"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Caltrops", "Caltrops (Bag of 20)"],
    profiles: ["military", "criminal"],
    chance: 5,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Rope, Hempen", "Hempen Rope", "Rope"],
    profiles: ["traveler", "military", "criminal"],
    chance: 5,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Crowbar"],
    profiles: ["criminal", "criminal"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Magnifying Glass"],
    profiles: ["arcane", "merchant", "artisan", "alchemist", "criminal"],
    families: ["lich", "mind-flayer", "beholder", "sphinx"],
    chance: 4,
    quantity: [1, 1],
    fallback: {
      nameKey: "EASYLOOT.Items.MagnifyingGlass",
      descriptionKey: "EASYLOOT.Items.MagnifyingGlassDescription",
      value: 100,
      img: "icons/tools/scribal/magnifying-glass.webp"
    }
  },
  {
    category: "tools",
    aliases: ["Spectacles", "Glasses", "Eyeglasses"],
    profiles: ["arcane", "merchant", "noble", "artisan", "alchemist"],
    families: ["lich", "mind-flayer", "sphinx"],
    chance: 3,
    quantity: [1, 1],
    fallback: {
      nameKey: "EASYLOOT.Items.Spectacles",
      descriptionKey: "EASYLOOT.Items.SpectaclesDescription",
      value: 25,
      img: "icons/tools/scribal/spectacles-glasses.webp"
    }
  },
  {
    category: "miscellaneous",
    aliases: ["Spool of Thread", "Thread Spool", "Thread"],
    profiles: ["commoner", "artisan", "merchant", "traveler", "entertainer", "criminal", "herbalist"],
    families: ["satyr"],
    excludeFamilies: ["dryad"],
    chance: 7,
    quantity: [1, 2],
    fallback: {
      nameKey: "EASYLOOT.Items.SpoolOfThread",
      descriptionKey: "EASYLOOT.Items.SpoolOfThreadDescription",
      value: 0.1,
      img: "icons/commodities/cloth/thread-spindle-white-needle.webp"
    }
  },
  {
    category: "tools",
    aliases: ["Grappling Hook"],
    profiles: ["criminal", "criminal"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Healer's Kit", "Healers Kit"],
    profiles: ["religious", "military"],
    excludeFamilies: ["lich", "mummy", "mummy-lord", "vampire", "vampire-spawn", "skeleton", "zombie", "devil", "balor", "sphinx", "kuo-toa", "spirit-naga"],
    excludeModifiers: ["incorporeal", "mindless"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Thieves' Tools", "Thieves Tools"],
    profiles: ["criminal"],
    chance: 5,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Disguise Kit"],
    profiles: ["criminal"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Poisoner's Kit", "Poisoners Kit"],
    profiles: ["criminal", "cultist", "alchemist", "herbalist"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Hooded Lantern", "Lantern, Hooded"],
    profiles: ["traveler", "military", "cultist"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Oil", "Oil (Flask)"],
    profiles: ["traveler", "military", "cultist"],
    chance: 10,
    quantity: [1, 2]
  },
  {
    category: "supplies",
    aliases: ["Holy Water", "Holy Water (Flask)"],
    profiles: ["religious"],
    excludeFamilies: ["lich", "mummy", "mummy-lord", "vampire", "vampire-spawn", "devil", "balor", "erinyes", "sphinx", "kuo-toa", "spirit-naga"],
    excludeTypes: ["fiend", "undead"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Antitoxin"],
    profiles: ["traveler", "criminal", "herbalist", "alchemist"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Acid", "Acid (Vial)"],
    profiles: ["arcane", "criminal", "alchemist"],
    chance: 2,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Alchemist's Fire", "Alchemists Fire"],
    profiles: ["arcane", "military", "alchemist"],
    chance: 2,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Basic Poison", "Poison, Basic"],
    profiles: ["criminal", "cultist", "artisan", "alchemist", "herbalist"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Parchment", "Parchment (One Sheet)"],
    profiles: ["arcane", "cultist", "religious", "arcane", "criminal"],
    chance: 15,
    quantity: [1, 3]
  },
  {
    category: "supplies",
    aliases: ["Vial", "Vial (Empty)", "Empty Vial"],
    profiles: ["arcane", "cultist", "religious", "criminal", "artisan", "alchemist", "herbalist"],
    chance: 15,
    quantity: [1, 2]
  },
  {
    category: "miscellaneous",
    aliases: ["Dagger"],
    profiles: ["criminal", "criminal", "cultist", "arcane"],
    chance: 25,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Ink Pen", "Pen"],
    profiles: ["arcane", "arcane", "traveler"],
    chance: 10,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Ink", "Ink (1 Ounce Bottle)", "Ink Bottle"],
    profiles: ["arcane", "arcane", "traveler"],
    chance: 8,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Chalk", "Chalk (1 Piece)"],
    profiles: ["arcane", "cultist", "traveler"],
    chance: 10,
    quantity: [1, 3]
  },
  {
    category: "supplies",
    aliases: ["Flask", "Flask (Empty)", "Empty Flask"],
    profiles: ["traveler", "cultist", "artisan"],
    chance: 10,
    quantity: [1, 2]
  },
  {
    category: "supplies",
    aliases: ["Tinderbox"],
    profiles: ["traveler", "military", "criminal"],
    chance: 15,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Waterskin"],
    profiles: ["traveler", "military", "criminal"],
    chance: 15,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Map or Scroll Case", "Scroll Case", "Map Case"],
    profiles: ["arcane", "arcane", "traveler", "criminal"],
    chance: 8,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Herbalism Kit", "Herbalism Kit (5 GP)"],
    profiles: ["hunter", "religious", "herbalist", "alchemist"],
    chance: 5,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    choices: [
      ["Dice Set", "Gaming Set, Dice", "Dice"],
      ["Dragonchess Set", "Gaming Set, Dragonchess", "Dragonchess"],
      ["Playing Card Set", "Playing Cards", "Gaming Set, Playing Cards"]
    ],
    profiles: ["entertainer"],
    chance: 8,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Hammer"],
    profiles: ["traveler", "military", "criminal"],
    chance: 8,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Piton", "Pitons"],
    profiles: ["traveler", "military", "criminal"],
    chance: 12,
    quantity: [1, 4]
  },
  {
    category: "miscellaneous",
    aliases: ["Backpack"],
    profiles: ["traveler"],
    chance: 10,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Sack"],
    profiles: ["traveler", "criminal"],
    chance: 15,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Blanket"],
    profiles: ["traveler", "military"],
    chance: 10,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Bedroll"],
    profiles: ["traveler", "military", "criminal"],
    chance: 10,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Bullseye Lantern", "Lantern, Bullseye"],
    profiles: ["military", "criminal"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Net"],
    profiles: ["criminal", "military", "maritime"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Chain", "Chain (10 feet)", "Chain (10 Feet)"],
    profiles: ["military", "criminal", "traveler"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Signal Whistle", "Whistle"],
    profiles: ["military", "traveler", "criminal"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "supplies",
    aliases: ["Signal Horn", "Horn"],
    profiles: ["military", "criminal", "traveler"],
    chance: 2,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Miner's Pick", "Miners Pick", "Pick"],
    profiles: ["artisan", "traveler", "criminal"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Shovel"],
    profiles: ["artisan", "traveler", "military"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Fishing Tackle"],
    profiles: ["maritime", "traveler"],
    chance: 4,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Basket"],
    profiles: ["traveler", "artisan"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Iron Pot", "Pot, Iron"],
    profiles: ["traveler", "criminal", "herbalist", "alchemist"],
    chance: 3,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Mess Kit"],
    profiles: ["traveler", "military", "criminal"],
    chance: 2,
    quantity: [1, 1]
  },
  {
    category: "tools",
    aliases: ["Portable Ram"],
    profiles: ["military", "criminal"],
    chance: 0.5,
    quantity: [1, 1]
  },
  {
    category: "miscellaneous",
    aliases: ["Club"],
    profiles: ["criminal", "military"],
    chance: 5,
    quantity: [1, 1]
  }
];

// ============================================================
// BASIC UTILITIES
// ============================================================

export const UTILITY_ICON_MAP = Object.freeze({
  "manacles": "icons/sundries/survival/cuffs-shackles-steel.webp",
  "ball-bearings": "icons/weapons/ammunition/shot-round-brown.webp",
  "caltrops": "icons/weapons/thrown/bomb-spiked-purple.webp",
  "rope-hempen": "icons/sundries/survival/rope-wrapped-brown.webp",
  "crowbar": "icons/tools/hand/pry-bar-hook-steel.webp",
  "magnifying-glass": "icons/tools/scribal/magnifying-glass.webp",
  "spectacles": "icons/tools/scribal/spectacles-glasses.webp",
  "spool-of-thread": "icons/commodities/cloth/thread-spindle-white-needle.webp",
  "grappling-hook": "icons/tools/fishing/hook-multi-steel-brown.webp",
  "healer-s-kit": "icons/containers/bags/sack-leather-brown-green.webp",
  "healers-kit": "icons/containers/bags/sack-leather-brown-green.webp",
  "thieves-tools": "icons/tools/hand/lockpicks-steel-grey.webp",
  "thieves-tools": "icons/tools/hand/lockpicks-steel-grey.webp",
  "disguise-kit": "icons/equipment/back/cloak-hooded-blue.webp",
  "poisoner-s-kit": "icons/containers/bags/pouch-gold-green.webp",
  "poisoners-kit": "icons/containers/bags/pouch-gold-green.webp",
  "hooded-lantern": "icons/sundries/lights/lantern-iron-yellow.webp",
  "oil": "icons/consumables/potions/bottle-bulb-empty-glass.webp",
  "holy-water": "icons/consumables/potions/potion-bottle-corked-white.webp",
  "antitoxin": "icons/consumables/potions/bottle-round-corked-pink.webp",
  "acid": "icons/consumables/potions/bottle-round-corked-green.webp",
  "alchemist-s-fire": "icons/consumables/potions/bottle-round-label-cork-yellow.webp",
  "basic-poison": "icons/consumables/potions/potion-bottle-skull-label-poison-teal.webp",
  "parchment": "icons/sundries/scrolls/scroll-plain-tan.webp",
  "vial": "icons/consumables/potions/vial-cork-empty.webp",
  "dagger": "icons/weapons/daggers/dagger-straight-blue.webp",
  "ink-pen": "icons/tools/scribal/pen-steel-grey-brown.webp",
  "ink": "icons/tools/scribal/ink-quill-red.webp",
  "chalk": "icons/commodities/stone/stone-pile-grey.webp",
  "flask": "icons/consumables/potions/bottle-bulb-empty-glass.webp",
  "tinderbox": "icons/sundries/lights/torch-black.webp",
  "waterskin": "icons/sundries/survival/waterskin-leather-brown.webp",
  "map-or-scroll-case": "icons/containers/bags/case-scroll-leather-tan.webp",
  "herbalism-kit": "icons/containers/bags/pouch-leather-green.webp",
  "dice-set": "icons/sundries/gaming/dice-runed-brown.webp",
  "hammer": "icons/tools/hand/hammer-cobbler-steel.webp",
  "piton": "icons/tools/fasteners/nail-steel.webp",
  "backpack": "icons/containers/bags/pack-simple-leather.webp",
  "sack": "icons/containers/bags/sack-cloth-orange.webp",
  "blanket": "icons/sundries/survival/bedroll-pink.webp",
  "bedroll": "icons/sundries/survival/bedroll-grey.webp",
  "bullseye-lantern": "icons/sundries/lights/lantern-iron-yellow.webp",
  "net": "icons/tools/fishing/net-simple-brown.webp",
  "chain": "icons/tools/fasteners/chain-steel-grey.webp",
  "signal-whistle": "icons/tools/instruments/pipe-flute-brown.webp",
  "signal-horn": "icons/tools/instruments/horn-flared-wood.webp",
  "miner-s-pick": "icons/weapons/axes/pickaxe-double-brown.webp",
  "miners-pick": "icons/weapons/axes/pickaxe-double-brown.webp",
  "shovel": "icons/tools/hand/shovel-spade-steel-grey.webp",
  "fishing-tackle": "icons/tools/fishing/rod-brown-gold.webp",
  "basket": "icons/containers/misc/basket-handle-woven-gold.webp",
  "iron-pot": "icons/tools/laboratory/cauldron-filled-gold.webp",
  "mess-kit": "icons/tools/cooking/fork-steel-tan.webp",
  "portable-ram": "icons/weapons/maces/mace-skull-ram.webp",
  "club": "icons/weapons/clubs/club-banded-brown.webp"
});

export function utilityRuleId(rule, index) {
  const source = rule.aliases?.[0] ?? rule.choices?.[0]?.[0] ?? `utility-${index}`;
  return normalizeName(source).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

