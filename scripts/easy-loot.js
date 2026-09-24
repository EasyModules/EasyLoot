/*
 * EasyLoot v1.0.4
 * Foundry Virtual Tabletop v13–v14 | D&D 5e 5.3+ | Item Piles 3.3+
 *
 * Generates thematic loot, preserves eligible carried equipment, creates an
 * Item Pile, transfers items and currency, cleans inherited token state, and
 * deletes the source token only after successful pile creation when enabled.
 */

const MODULE_ID = "easy-loot";

function localize(key) {
  return game.i18n.localize(key);
}

function format(key, data = {}) {
  return game.i18n.format(key, data);
}
const DEFAULT_LOOT_ICON = "modules/easy-loot/assets/EasyLoot.png";

function normalizeLootIcon(value) {
  const path = String(value ?? "").trim();
  // Migrate the former core bag default to the module-owned EasyLoot artwork.
  if (!path || path === "icons/svg/item-bag.svg") return DEFAULT_LOOT_ICON;
  return path;
}

function getLootIcon(configuration = null) {
  if (configuration) return normalizeLootIcon(configuration.lootIcon);

  try {
    const saved = game.settings.get(MODULE_ID, "lootConfiguration");
    return normalizeLootIcon(saved?.lootIcon);
  } catch (_error) {
    return DEFAULT_LOOT_ICON;
  }
}

function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}


const CURRENCY_VALUES_CP = Object.freeze({
  cp: 1,
  sp: 10,
  ep: 50,
  gp: 100,
  pp: 1000
});

const WEALTH_LEVEL_MULTIPLIERS = Object.freeze({
  veryLow: 0.50,
  low: 0.75,
  normal: 1.00,
  high: 1.25,
  veryHigh: 1.50
});

const WEALTH_VALUE_BIASES = Object.freeze({
  veryLow: -1.50,
  low: -0.75,
  normal: 0,
  high: 0.75,
  veryHigh: 1.50
});

function normalizeWealthLevel(value) {
  return Object.hasOwn(WEALTH_LEVEL_MULTIPLIERS, value) ? value : "normal";
}

function getWealthLevelMultiplier(context = null) {
  return WEALTH_LEVEL_MULTIPLIERS[normalizeWealthLevel(context?.wealthLevel)] ?? 1;
}

function getWealthValueBias(context = null) {
  return WEALTH_VALUE_BIASES[normalizeWealthLevel(context?.wealthLevel)] ?? 0;
}

function applyWealthValueBias(entries, context = null, baseWeight = () => 1) {
  if (!entries?.length) return [];
  const bias = getWealthValueBias(context);
  if (!bias) return entries.map(entry => ({ ...entry, adjustedWeight: Math.max(0.001, Number(baseWeight(entry)) || 1) }));

  const values = entries.map(entry => Math.max(0.01, Number(entry.value) || 0.01));
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const span = Math.max(0.01, maxValue - minValue);

  return entries.map(entry => {
    const normalizedValue = 0.1 + 0.9 * ((Math.max(0.01, Number(entry.value) || 0.01) - minValue) / span);
    const valueFactor = Math.pow(normalizedValue, bias);
    return {
      ...entry,
      adjustedWeight: Math.max(0.001, (Number(baseWeight(entry)) || 1) * valueFactor)
    };
  });
}

const DEFAULT_RUN_OPTIONS = Object.freeze({
  currencies: Object.freeze({ cp: false, sp: true, ep: false, gp: true, pp: false }),
  primaryCurrency: "gp",
  wealthLevel: "normal",
  valuables: Object.freeze({ gems: true, rings: true, necklaces: true }),
  itemSelections: Object.freeze({
    gems: Object.freeze({}),
    narrativeItems: Object.freeze({pocketWatch: true, signetRing: true, candle: true, spellComponentsPouch: true, boneCharm: true, smallIdol: true, ceremonialDagger: true, musicBox: true, lute: true, drum: true, harp: true, flute: true, doll: true, vialOfBlood: true, hourglass: true, perfume: true, handMirror: true, familyBrooch: true, compass: true, sextant: true, ceremonialMask: true, nobleMask: true, oldBook: true, nobleLedger: true, religiousTome: true, goblet: true, exoticFeather: true, ornateCrown: true, goldenChalice: true, ancientIdol: true, royalSeal: true, nobleSignetRing: true, jeweledGoblet: true, decorativeMask: true}),
    narrativeHooks: Object.freeze({sealedLetter: true, markedMap: true, ornateKey: true}),
    rings: Object.freeze({plainCopperBand: true, engravedSilverRing: true, tealInlaySignetRing: true, blueCabochonRing: true, orangeGemRing: true, greenNotchedRing: true, purpleFacetedRing: true, wingedSapphireRing: true}),
    necklaces: Object.freeze({bronzeHookNecklace: true, carvedStoneAmulet: true, spiralStoneAmulet: true, geometricEnamelAmulet: true, bronzeBlueGemPendant: true, blueFacetedPendant: true, greenFacetedPendant: true, redFacetedPendant: true}),
    usefulTools: Object.freeze({}),
    supplies: Object.freeze({torch: true, rations: true}),
    miscellaneous: Object.freeze({})
  }),
  narrativeItems: true,
  narrativeHooks: false,
  healingPotions: true,
  spellScrolls: true,
  spellScrollMode: "known",
  usefulTools: true,
  supplies: true,
  miscellaneous: true,
  carryingItems: true,
  automaticLootMode: "off",
  deleteTokens: true,
  lootIcon: DEFAULT_LOOT_ICON
});


const NARRATIVE_ITEM_CATALOG = Object.freeze({
  pocketWatch: { nameKey: "EASYLOOT.Items.PocketWatch", descriptionKey: "EASYLOOT.Items.PocketWatchDescription", img: "icons/tools/navigation/watch-simple-blue.webp", value: 15, group: "personal" },
  signetRing: { nameKey: "EASYLOOT.Items.SignetRing", descriptionKey: "EASYLOOT.Items.SignetRingDescription", img: "icons/equipment/finger/ring-band-engraved-silver-teal.webp", value: 12, group: "personal" },
  candle: { nameKey: "EASYLOOT.Items.Candle", descriptionKey: "EASYLOOT.Items.CandleDescription", img: "icons/sundries/lights/candle-unlit-grey.webp", value: 0.01, group: "curiosities" },
  spellComponentsPouch: { nameKey: "EASYLOOT.Items.SpellComponentsPouch", descriptionKey: "EASYLOOT.Items.SpellComponentsPouchDescription", img: "icons/containers/bags/pouch-leather-brown-green.webp", value: 25, group: "arcane" },
  boneCharm: { nameKey: "EASYLOOT.Items.BoneCharm", descriptionKey: "EASYLOOT.Items.BoneCharmDescription", img: "icons/equipment/neck/collar-carved-bone-teeth-ring.webp", value: 2, group: "religious" },
  smallIdol: { nameKey: "EASYLOOT.Items.SmallIdol", descriptionKey: "EASYLOOT.Items.SmallIdolDescription", img: "icons/commodities/treasure/figurine-idol.webp", value: 5, group: "religious" },
  ceremonialDagger: { nameKey: "EASYLOOT.Items.CeremonialDagger", descriptionKey: "EASYLOOT.Items.CeremonialDaggerDescription", img: "icons/weapons/daggers/dagger-jeweled-purple.webp", value: 15, group: "religious" },
  musicBox: { nameKey: "EASYLOOT.Items.MusicBox", descriptionKey: "EASYLOOT.Items.MusicBoxDescription", img: "icons/containers/boxes/crate-tech-red.webp", value: 20, group: "music" },
  lute: { nameKey: "EASYLOOT.Items.Lute", descriptionKey: "EASYLOOT.Items.LuteDescription", img: "icons/tools/instruments/lute-gold-brown.webp", value: 35, group: "music" },
  drum: { nameKey: "EASYLOOT.Items.Drum", descriptionKey: "EASYLOOT.Items.DrumDescription", img: "icons/tools/instruments/drum-brown-red.webp", value: 6, group: "music" },
  harp: { nameKey: "EASYLOOT.Items.Harp", descriptionKey: "EASYLOOT.Items.HarpDescription", img: "icons/tools/instruments/harp-gold-glowing.webp", value: 50, group: "music" },
  flute: { nameKey: "EASYLOOT.Items.Flute", descriptionKey: "EASYLOOT.Items.FluteDescription", img: "icons/tools/instruments/flute-simple-wood.webp", value: 2, group: "music" },
  doll: { nameKey: "EASYLOOT.Items.VoodooDoll", descriptionKey: "EASYLOOT.Items.VoodooDollDescription", img: "icons/magic/control/voodoo-doll-pain-damage-tan.webp", value: 1, group: "personal" },
  vialOfBlood: { nameKey: "EASYLOOT.Items.VialOfBlood", descriptionKey: "EASYLOOT.Items.VialOfBloodDescription", img: "icons/consumables/potions/bottle-round-corked-orante-red.webp", value: 1, group: "arcane" },
  hourglass: { nameKey: "EASYLOOT.Items.Hourglass", descriptionKey: "EASYLOOT.Items.HourglassDescription", img: "icons/tools/navigation/hourglass-yellow.webp", value: 25, group: "curiosities" },
  perfume: { nameKey: "EASYLOOT.Items.Perfume", descriptionKey: "EASYLOOT.Items.PerfumeDescription", img: "icons/consumables/potions/bottle-pear-corked-labeled-ornamental-purple.webp", value: 5, group: "personal" },
  handMirror: { nameKey: "EASYLOOT.Items.HandMirror", descriptionKey: "EASYLOOT.Items.HandMirrorDescription", img: "icons/sundries/survival/mirror-plain.webp", value: 5, group: "personal" },
  familyBrooch: { nameKey: "EASYLOOT.Items.FamilyBrooch", descriptionKey: "EASYLOOT.Items.FamilyBroochDescription", img: "icons/commodities/treasure/brooch-jeweled-green.webp", value: 10, group: "personal" },
  compass: { nameKey: "EASYLOOT.Items.Compass", descriptionKey: "EASYLOOT.Items.CompassDescription", img: "icons/tools/navigation/compass-brass-blue-red.webp", value: 25, group: "navigation" },
  sextant: { nameKey: "EASYLOOT.Items.Sextant", descriptionKey: "EASYLOOT.Items.SextantDescription", img: "icons/tools/navigation/sextant-brass-brown.webp", value: 40, group: "navigation" },
  ceremonialMask: { nameKey: "EASYLOOT.Items.CeremonialMask", descriptionKey: "EASYLOOT.Items.CeremonialMaskDescription", img: "icons/equipment/head/mask-carved-face-orange.webp", value: 8, group: "masks" },
  nobleMask: { nameKey: "EASYLOOT.Items.NobleMask", descriptionKey: "EASYLOOT.Items.NobleMaskDescription", img: "icons/commodities/treasure/mask-jeweled-gold.webp", value: 30, group: "masks" },
  oldBook: { nameKey: "EASYLOOT.Items.OldBook", descriptionKey: "EASYLOOT.Items.OldBookDescription", img: "icons/sundries/books/book-simple-brown.webp", value: 2, group: "books" },
  nobleLedger: { nameKey: "EASYLOOT.Items.NobleLedger", descriptionKey: "EASYLOOT.Items.NobleLedgerDescription", img: "icons/sundries/books/book-embossed-clasp-gold-brown.webp", value: 10, group: "books" },
  religiousTome: { nameKey: "EASYLOOT.Items.ReligiousTome", descriptionKey: "EASYLOOT.Items.ReligiousTomeDescription", img: "icons/sundries/books/book-symbol-canterbury-cross.webp", value: 15, group: "books" },
  goblet: { nameKey: "EASYLOOT.Items.Goblet", descriptionKey: "EASYLOOT.Items.GobletDescription", img: "icons/commodities/treasure/goblet-worn-gold.webp", value: 10, group: "curiosities" },
  exoticFeather: { nameKey: "EASYLOOT.Items.ExoticFeather", descriptionKey: "EASYLOOT.Items.ExoticFeatherDescription", img: "icons/commodities/materials/feather-colored-blue.webp", value: 2, group: "curiosities" },
  ornateCrown: { nameKey: "EASYLOOT.Items.OrnateCrown", descriptionKey: "EASYLOOT.Items.OrnateCrownDescription", img: "icons/equipment/head/crown-feather-brown.webp", value: 250, group: "treasure" },
  goldenChalice: { nameKey: "EASYLOOT.Items.GoldenChalice", descriptionKey: "EASYLOOT.Items.GoldenChaliceDescription", img: "icons/commodities/treasure/cup-trophy-gold.webp", value: 100, group: "treasure" },
  ancientIdol: { nameKey: "EASYLOOT.Items.AncientIdol", descriptionKey: "EASYLOOT.Items.AncientIdolDescription", img: "icons/commodities/treasure/statue-carved-figurehead.webp", value: 75, group: "treasure" },
  royalSeal: { nameKey: "EASYLOOT.Items.RoyalSeal", descriptionKey: "EASYLOOT.Items.RoyalSealDescription", img: "icons/tools/fasteners/plating-ring-metal-housing.webp", value: 50, group: "treasure" },
  nobleSignetRing: { nameKey: "EASYLOOT.Items.NobleSignetRing", descriptionKey: "EASYLOOT.Items.NobleSignetRingDescription", img: "icons/equipment/finger/ring-band-engraved-scrolls-silver.webp", value: 75, group: "treasure" },
  jeweledGoblet: { nameKey: "EASYLOOT.Items.JeweledGoblet", descriptionKey: "EASYLOOT.Items.JeweledGobletDescription", img: "icons/containers/kitchenware/goblet-jeweled-gold-white.webp", value: 125, group: "treasure" },
  decorativeMask: { nameKey: "EASYLOOT.Items.DecorativeMask", descriptionKey: "EASYLOOT.Items.DecorativeMaskDescription", img: "icons/equipment/head/mask-wooden-feathered-blue.webp", value: 80, group: "treasure" }
});

const NARRATIVE_HOOK_CATALOG = Object.freeze({
  sealedLetter: { nameKey: "EASYLOOT.Items.SealedLetter", descriptionKey: "EASYLOOT.Items.SealedLetterDescription", img: "icons/sundries/documents/document-sealed-red-yellow.webp", value: 0 },
  markedMap: { nameKey: "EASYLOOT.Items.MarkedMap", descriptionKey: "EASYLOOT.Items.MarkedMapDescription", img: "icons/tools/navigation/map-marked-red.webp", value: 0 },
  ornateKey: { nameKey: "EASYLOOT.Items.OrnateKey", descriptionKey: "EASYLOOT.Items.OrnateKeyDescription", img: "icons/sundries/misc/key-steel-grey.webp", value: 0 }
});


const NARRATIVE_DROP_RULES = Object.freeze({
  pocketWatch: { profiles: ["noble", "merchant"], chance: 8 },
  signetRing: { profiles: ["noble", "merchant", "military"], families: ["vampire", "djinni", "efreeti", "dao", "marid"], chance: 10 },
  candle: { profiles: ["commoner", "arcane", "religious", "cultist", "traveler"], chance: 12 },
  spellComponentsPouch: { profiles: ["arcane"], chance: 18 },
  boneCharm: { profiles: ["tribal", "hunter", "cultist"], modifiers: ["funerary"], chance: 10 },
  smallIdol: { profiles: ["religious", "cultist", "tribal"], modifiers: ["funerary"], chance: 9 },
  ceremonialDagger: { profiles: ["cultist", "religious", "tribal"], modifiers: ["funerary"], chance: 7 },
  musicBox: { profiles: ["noble", "merchant", "entertainer"], chance: 4 },
  lute: { profiles: ["entertainer", "traveler"], chance: 7 },
  drum: { profiles: ["entertainer", "tribal"], chance: 8 },
  harp: { profiles: ["entertainer", "noble"], chance: 4 },
  flute: { profiles: ["entertainer", "traveler", "tribal"], chance: 8 },
  doll: { profiles: ["cultist"], families: ["hag"], chance: 8 },
  vialOfBlood: { profiles: ["cultist"], families: ["vampire", "vampire-spawn", "hag"], chance: 16 },
  hourglass: { profiles: ["arcane", "noble"], chance: 6 },
  perfume: { profiles: ["noble", "merchant", "entertainer"], chance: 7 },
  handMirror: { profiles: ["noble", "merchant", "entertainer"], chance: 6 },
  familyBrooch: { profiles: ["noble", "commoner"], modifiers: ["funerary"], chance: 6 },
  compass: { profiles: ["traveler", "maritime", "military", "hunter"], chance: 7 },
  sextant: { profiles: ["maritime"], families: ["marid"], excludeTypes: ["dragon"], chance: 1.5 },
  ceremonialMask: { profiles: ["tribal", "cultist"], modifiers: ["funerary"], chance: 6 },
  nobleMask: { profiles: ["noble", "entertainer"], families: ["djinni", "efreeti", "dao", "marid"], chance: 4 },
  oldBook: { profiles: ["arcane", "religious"], families: ["lich", "hag"], chance: 10 },
  nobleLedger: { profiles: ["noble", "merchant"], chance: 7 },
  religiousTome: { profiles: ["religious", "cultist"], modifiers: ["funerary"], chance: 9 },
  goblet: { profiles: ["noble", "religious", "merchant"], modifiers: ["funerary"], chance: 6 },
  exoticFeather: { profiles: ["traveler", "hunter", "tribal", "noble"], families: ["djinni"], chance: 4 },
  ornateCrown: { profiles: ["noble"], modifiers: ["hoarder"], families: ["dragon", "vampire", "lich", "djinni", "efreeti", "dao", "marid"], chance: 2.5 },
  goldenChalice: { profiles: ["noble", "religious"], modifiers: ["hoarder", "funerary"], families: ["dragon", "vampire", "lich", "mummy-lord", "djinni", "efreeti", "dao", "marid"], chance: 3.5 },
  ancientIdol: { profiles: ["religious", "cultist", "tribal"], modifiers: ["funerary", "hoarder"], families: ["dragon", "lich", "mummy", "mummy-lord", "hag"], chance: 4 },
  royalSeal: { profiles: ["noble", "military", "merchant"], modifiers: ["hoarder"], families: ["dragon", "vampire", "djinni", "efreeti", "dao", "marid"], chance: 2.5 },
  nobleSignetRing: { profiles: ["noble", "merchant", "military"], modifiers: ["hoarder", "funerary"], families: ["dragon", "vampire", "mummy-lord", "djinni", "efreeti", "dao", "marid"], chance: 4 },
  jeweledGoblet: { profiles: ["noble", "religious", "merchant"], modifiers: ["hoarder", "funerary"], families: ["dragon", "vampire", "lich", "djinni", "efreeti", "dao", "marid"], chance: 3.5 },
  decorativeMask: { profiles: ["noble", "entertainer", "cultist", "tribal"], modifiers: ["hoarder", "funerary"], families: ["dragon", "hag", "djinni", "efreeti", "dao", "marid"], chance: 3.5 }
});

const NARRATIVE_HOOK_RULES = Object.freeze({
  sealedLetter: { profiles: ["noble", "merchant", "military", "criminal", "arcane", "religious"], chance: 5 },
  markedMap: { profiles: ["traveler", "maritime", "military", "criminal", "hunter"], chance: 5 },
  ornateKey: { profiles: ["noble", "merchant", "criminal", "cultist"], modifiers: ["funerary"], chance: 4 }
});

function defaultCatalogSelection(catalog, enabled = true) {
  return Object.fromEntries(Object.keys(catalog).map(id => [id, enabled]));
}

const MISC_UTILITY_NAMES = new Set([
  "parchment", "parchment (one sheet)",
  "vial", "vial (empty)", "empty vial",
  "ink pen", "pen", "ink", "ink (1 ounce bottle)", "ink bottle",
  "chalk", "chalk (1 piece)",
  "flask", "flask (empty)", "empty flask",
  "backpack", "sack", "blanket", "bedroll",
  "basket", "iron pot", "pot, iron", "mess kit"
]);

const LOOTABLE_TYPES = new Set([
  "weapon",
  "equipment",
  "consumable",
  "tool",
  "loot",
  "container"
]);

const EXCLUDED_ITEM_NAMES = [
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


// ============================================================
// AUTOMATIC CORE ICON RESOLUTION
// ============================================================

const ICON_FOLDERS = {
  gem: "icons/commodities/gems",
  ring: "icons/equipment/finger",
  necklace: "icons/equipment/neck"
};

const ICON_FALLBACKS = {
  gem: "icons/commodities/gems/gem-faceted-round-white.webp",
  ring: "icons/equipment/finger/ring-band-copper.webp",
  necklace: "icons/equipment/neck/necklace-simple-stone.webp"
};

const GEM_COLOR_HINTS = {
  azurite: ["blue", "azure"],
  "banded agate": ["agate", "striped", "banded", "brown"],
  "blue quartz": ["blue", "cyan", "quartz"],
  "eye agate": ["agate", "eye", "brown"],
  hematite: ["black", "gray", "grey", "metal"],
  "lapis lazuli": ["lapis", "blue", "gold"],
  malachite: ["green", "emerald"],
  "moss agate": ["green", "moss", "agate"],
  obsidian: ["black", "dark"],
  rhodochrosite: ["pink", "rose", "red"],
  "tiger eye": ["amber", "brown", "gold", "yellow"],
  turquoise: ["turquoise", "cyan", "teal", "blue"],
  bloodstone: ["blood", "red", "green"],
  carnelian: ["orange", "red", "amber"],
  chalcedony: ["white", "pale", "blue"],
  chrysoprase: ["green", "apple"],
  citrine: ["yellow", "gold", "amber"],
  jasper: ["red", "brown"],
  moonstone: ["moon", "white", "blue", "pale"],
  onyx: ["onyx", "black", "dark"],
  quartz: ["quartz", "white", "clear", "crystal"],
  sardonyx: ["red", "brown", "onyx"],
  "star rose quartz": ["rose", "pink", "quartz"],
  zircon: ["clear", "white", "blue"],
  amber: ["amber", "orange", "gold"],
  amethyst: ["amethyst", "purple", "violet"],
  chrysoberyl: ["yellow", "green", "gold"],
  coral: ["coral", "red", "pink"],
  garnet: ["garnet", "red", "dark"],
  jade: ["jade", "green"],
  jet: ["black", "dark"],
  pearl: ["pearl", "white", "round"],
  spinel: ["spinel", "red", "blue"],
  tourmaline: ["tourmaline", "pink", "green"],
  alexandrite: ["purple", "green"],
  aquamarine: ["aquamarine", "cyan", "blue"],
  "black pearl": ["pearl", "black", "dark"],
  "blue spinel": ["blue", "spinel"],
  peridot: ["peridot", "green", "lime"],
  topaz: ["topaz", "yellow", "gold", "blue"],
  "black opal": ["opal", "black", "dark"],
  "blue sapphire": ["sapphire", "blue"],
  emerald: ["emerald", "green"],
  "fire opal": ["opal", "fire", "orange", "red"],
  opal: ["opal", "white", "rainbow"],
  "star ruby": ["ruby", "red", "star"],
  "star sapphire": ["sapphire", "blue", "star"],
  "yellow sapphire": ["sapphire", "yellow", "gold"],
  "black sapphire": ["sapphire", "black", "dark"],
  diamond: ["diamond", "white", "clear"],
  jacinth: ["orange", "red", "amber"],
  ruby: ["ruby", "red"]
};

const iconLibrary = {
  loaded: false,
  loading: null,
  files: { gem: [], ring: [], necklace: [] },
  neutral: { ...ICON_FALLBACKS }
};

function iconFileText(path) {
  const filename = String(path ?? "").split("/").at(-1) ?? "";
  return normalizeName(filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
}

async function browseIconFolder(path, depth = 0) {
  if (depth > 3) return [];

  const Picker = foundry?.applications?.apps?.FilePicker ?? globalThis.FilePicker;

  if (!Picker?.browse) return [];

  try {
    const result = await Picker.browse("public", path, {
      extensions: [".webp", ".png", ".jpg", ".jpeg", ".svg"]
    });

    const files = Array.isArray(result?.files) ? result.files : [];
    const dirs = Array.isArray(result?.dirs) ? result.dirs : [];
    const nested = await Promise.all(dirs.map(dir => browseIconFolder(dir, depth + 1)));
    return [...files, ...nested.flat()];
  } catch {
    return [];
  }
}

function chooseNeutralIcon(kind, files) {
  const hints = kind === "gem"
    ? ["gem", "faceted", "round", "white", "clear", "crystal"]
    : kind === "ring"
      ? ["ring", "band", "simple", "plain"]
      : ["necklace", "simple", "plain", "stone", "cord"];

  let best = null;
  let bestScore = 0;

  for (const file of files) {
    const text = iconFileText(file);
    let score = 0;
    for (const hint of hints) if (text.includes(hint)) score += 2;
    if (text.includes("demonic") || text.includes("skull") || text.includes("magic")) score -= 4;
    if (score > bestScore) {
      best = file;
      bestScore = score;
    }
  }

  return best ?? ICON_FALLBACKS[kind];
}

async function preloadVisualIcons() {
  if (iconLibrary.loaded) return;
  if (iconLibrary.loading) return iconLibrary.loading;

  iconLibrary.loading = (async () => {
    for (const [kind, folder] of Object.entries(ICON_FOLDERS)) {
      const files = await browseIconFolder(folder);
      iconLibrary.files[kind] = [...new Set(files)];
      iconLibrary.neutral[kind] = chooseNeutralIcon(kind, iconLibrary.files[kind]);
    }
    iconLibrary.loaded = true;
  })().finally(() => {
    iconLibrary.loading = null;
  });

  return iconLibrary.loading;
}

function scoreIcon(file, exactTerms, relatedTerms) {
  const text = iconFileText(file);
  let score = 0;

  for (const term of exactTerms) {
    const normalized = normalizeName(term);
    if (!normalized) continue;
    if (text === normalized) score += 30;
    else if (text.includes(normalized)) score += 18;
  }

  for (const term of relatedTerms) {
    const normalized = normalizeName(term);
    if (normalized && text.includes(normalized)) score += 4;
  }

  return score;
}

function resolveCoreIcon(kind, itemName) {
  const files = iconLibrary.files[kind] ?? [];
  const normalizedName = normalizeName(itemName)
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(ring|necklace)\b/g, "")
    .trim();

  let exactTerms = [normalizedName];
  let relatedTerms = [];

  if (kind === "gem") {
    relatedTerms = GEM_COLOR_HINTS[normalizedName] ?? [];
  } else if (kind === "ring") {
    relatedTerms = normalizedName.includes("gold")
      ? ["gold", "golden"]
      : normalizedName.includes("silver")
        ? ["silver", "white"]
        : normalizedName.includes("copper")
          ? ["copper", "orange", "brown"]
          : ["bronze", "brown", "copper"];
  } else if (kind === "necklace") {
    relatedTerms = GEM_COLOR_HINTS[normalizedName] ?? [normalizedName];
  }

  let best = null;
  let bestScore = 0;
  for (const file of files) {
    const score = scoreIcon(file, exactTerms, relatedTerms);
    if (score > bestScore) {
      best = file;
      bestScore = score;
    }
  }

  // Require a meaningful match; otherwise use the neutral fallback icon.
  return bestScore >= 4 ? best : iconLibrary.neutral[kind] ?? ICON_FALLBACKS[kind];
}

// ============================================================
// CURRENCY BY CR — BASE VALUE IN GP
// ============================================================

const CR_LOOT_RANGES = {
  "0": [0, 3],
  "0.125": [1, 5],
  "0.25": [2, 8],
  "0.5": [4, 12],
  "1": [6, 18],
  "2": [10, 30],
  "3": [25, 75],
  "4": [30, 105],
  "5": [45, 150],
  "6": [60, 195],
  "7": [80, 250],
  "8": [105, 330],
  "9": [135, 420],
  "10": [180, 525],
  "11": [200, 600],
  "12": [225, 675],
  "13": [250, 775],
  "14": [270, 870],
  "15": [335, 1100],
  "16": [425, 1425],
  "17": [560, 1875],
  "18": [740, 2500],
  "19": [1000, 3300],
  "20": [1350, 4525],
  "21": [1800, 5800],
  "22": [2300, 7500],
  "23": [3050, 9600],
  "24": [3900, 12000],
  "25": [5100, 15350],
  "26": [6750, 19350],
  "27": [8300, 25000],
  "28": [10700, 31200],
  "29": [13800, 38900],
  "30": [17600, 48000]
};

const ABSOLUTE_NO_LOOT_TYPES = new Set(["beast", "elemental"]);

const MONEY_MULTIPLIERS = {
  humanoid: 1,
  giant: 0.8,
  fey: 0.6,
  dragon: 1.5,
  celestial: 0.5,
  fiend: 0.4,
  undead: 0,
  beast: 0,
  construct: 0,
  elemental: 0,
  ooze: 0,
  plant: 0,
  aberration: 0.15,
  monstrosity: 0.15
};

// ============================================================
// GEMS
// ============================================================

const GEM_TABLES = {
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
const GEM_CHANCES = {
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

const POTION_TYPES = new Set([
  "humanoid",
  "giant",
  "fey",
  "celestial",
  "fiend"
]);

const POTION_RULES = [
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

const POTION_ALIASES = {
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

const SUPPLY_TYPES = new Set([
  "humanoid",
  "giant"
]);

function isGoblinoidFey(actor, creatureType) {
  if (creatureType !== "fey") return false;

  const name = normalizeName(actor?.name);

  return [
    "goblin",
    "hobgoblin",
    "bugbear"
  ].some(term => name.includes(term));
}

function canCarrySupplies(actor, creatureType) {
  const identity = getLootIdentity(actor, creatureType);
  return !identity.modifiers.has("incorporeal") && !identity.modifiers.has("mindless") && (
    SUPPLY_TYPES.has(creatureType) ||
    isGoblinoidFey(actor, creatureType) ||
    ["commoner", "military", "criminal", "traveler", "merchant", "noble", "arcane", "religious", "cultist", "entertainer", "hunter", "maritime", "tribal", "artisan", "alchemist", "herbalist"]
      .some(profile => identity.profiles.has(profile))
  );
}

const LOOT_PROFILE_TERMS = Object.freeze({
  commoner: ["commoner", "peasant", "villager", "servant", "laborer", "worker", "farmer", "prisoner", "citizen"],
  military: ["guard", "captain", "commander", "warrior", "soldier", "knight", "veteran", "warlord", "gladiator", "mercenary", "legionnaire", "sentinel", "warden", "champion", "general", "raider"],
  criminal: ["bandit", "pirate", "spy", "assassin", "infiltrator", "thief", "smuggler", "thug", "deceiver", "brigand", "outlaw", "cutthroat", "enforcer"],
  traveler: ["traveler", "scout", "ranger", "pilgrim", "nomad", "messenger", "caravan", "adventurer", "explorer", "pathfinder", "wanderer"],
  merchant: ["merchant", "trader", "guild agent", "caravan master", "shopkeeper", "vendor", "broker"],
  noble: ["noble", "baron", "duke", "prince", "princess", "queen", "king", "lord", "lady", "emperor", "empress", "chieftain", "matriarch", "patriarch"],
  arcane: ["mage", "archmage", "apprentice", "wizard", "sorcerer", "warlock", "witch", "hexer", "geomancer", "pyromancer", "arcanist", "necromancer", "enchanter", "conjurer", "illusionist", "evoker", "diviner", "spellcaster", "magus"],
  religious: ["priest", "priestess", "acolyte", "cleric", "druid", "shaman", "hierophant", "healer", "monk", "oracle", "prophet", "bishop", "inquisitor"],
  cultist: ["cultist", "fanatic", "zealot", "occultist", "blood priest", "dark priest"],
  entertainer: ["bard", "minstrel", "entertainer", "musician", "performer", "satyr", "faun", "skald"],
  hunter: ["hunter", "trapper", "ranger", "scout", "tracker", "stalker"],
  maritime: ["sailor", "pirate", "mariner", "corsair", "buccaneer", "fisher", "fisherman", "navigator"],
  tribal: ["goblin", "hobgoblin", "bugbear", "kobold", "orc", "lizardfolk", "grimlock", "tribal warrior", "gnoll", "troglodyte", "bullywug"],
  artisan: ["miner", "smith", "blacksmith", "mason", "engineer", "sapper", "artisan", "builder", "craftsman", "tinker"],
  alchemist: ["alchemist", "apothecary", "potion maker", "potionmaster", "toxicologist"],
  herbalist: ["herbalist", "herbal healer", "greenkeeper", "forager", "botanist"]
});

const FAMILY_ALIASES = Object.freeze({
  "mind flayer": ["mind flayer", "illithid"],
  drow: ["drow", "dark elf"],
  duergar: ["duergar", "gray dwarf", "grey dwarf"],
  "yuan-ti": ["yuan ti", "yuan-ti", "serpentfolk"],
  genie: ["genie", "genasi noble"],
  lycanthrope: ["lycanthrope", "werewolf", "wererat", "wereboar", "weretiger", "werebear"],
  goblinoid: ["goblin", "hobgoblin", "bugbear"]
});

const CREATURE_FAMILY_RULES = Object.freeze([
  { family: "dragon", terms: ["dragon", "dragon turtle", "drake"], profiles: [], modifiers: ["hoarder", "magical"] },
  { family: "djinni", terms: ["djinni", "djinn"], profiles: ["noble", "traveler"], modifiers: ["magical", "planar"] },
  { family: "efreeti", terms: ["efreeti", "efreet"], profiles: ["noble", "military"], modifiers: ["magical", "planar"] },
  { family: "dao", terms: ["dao"], profiles: ["noble", "merchant"], modifiers: ["magical", "planar", "hoarder"] },
  { family: "marid", terms: ["marid"], profiles: ["noble", "maritime"], modifiers: ["magical", "planar"] },
  { family: "hag", terms: ["hag"], profiles: ["arcane", "cultist", "alchemist"], modifiers: ["magical"] },
  { family: "dryad", terms: ["dryad", "hamadryad"], profiles: ["herbalist"], modifiers: ["magical"] },
  { family: "satyr", terms: ["satyr", "faun"], profiles: ["entertainer", "herbalist"], modifiers: ["magical"] },
  { family: "mummy-lord", terms: ["mummy lord"], profiles: ["religious", "noble", "arcane"], modifiers: ["funerary", "hoarder", "magical"] },
  { family: "mummy", terms: ["mummy"], profiles: ["religious"], modifiers: ["funerary"] },
  { family: "vampire-spawn", terms: ["vampire spawn"], profiles: [], modifiers: ["magical"] },
  { family: "vampire", terms: ["vampire"], profiles: ["noble", "arcane"], modifiers: ["magical"] },
  { family: "skeleton", terms: ["skeleton"], profiles: [], modifiers: ["mindless"] },
  { family: "zombie", terms: ["zombie"], profiles: [], modifiers: ["mindless"] },
  { family: "lich", terms: ["lich"], profiles: ["arcane"], modifiers: ["magical", "hoarder"] },
  { family: "mind-flayer", terms: ["mind flayer", "illithid"], profiles: ["arcane", "noble"], modifiers: ["magical"] },
  { family: "beholder", terms: ["beholder"], profiles: [], modifiers: ["magical", "hoarder"] },
  { family: "orc", terms: ["orc"], profiles: ["tribal"], modifiers: [] },
  { family: "goblin", terms: ["goblin"], profiles: ["tribal"], modifiers: [] },
  { family: "hobgoblin", terms: ["hobgoblin"], profiles: ["tribal", "military"], modifiers: [] },
  { family: "bugbear", terms: ["bugbear"], profiles: ["tribal", "criminal"], modifiers: [] },
  { family: "kobold", terms: ["kobold"], profiles: ["tribal", "artisan"], modifiers: [] },
  { family: "gnoll", terms: ["gnoll"], profiles: ["tribal", "hunter"], modifiers: [] },
  { family: "lizardfolk", terms: ["lizardfolk"], profiles: ["tribal", "hunter", "herbalist"], modifiers: [] },
  { family: "drow", terms: ["drow", "dark elf"], profiles: ["noble", "military"], modifiers: [] },
  { family: "duergar", terms: ["duergar", "gray dwarf", "grey dwarf"], profiles: ["artisan", "military"], modifiers: [] },
  { family: "yuan-ti", terms: ["yuan ti", "yuan-ti", "serpentfolk"], profiles: ["cultist", "noble"], modifiers: ["magical"] },
  { family: "sahuagin", terms: ["sahuagin"], profiles: ["maritime", "tribal", "military"], modifiers: [] },
  { family: "kuo-toa", terms: ["kuo toa", "kuo-toa"], profiles: ["maritime", "religious", "tribal"], modifiers: [] },
  { family: "lycanthrope", terms: ["werewolf", "wererat", "wereboar", "weretiger", "werebear", "lycanthrope"], profiles: ["hunter"], modifiers: ["magical"] },
  { family: "guardian-naga", terms: ["guardian naga"], profiles: ["arcane", "religious"], modifiers: ["magical", "hoarder"] },
  { family: "spirit-naga", terms: ["spirit naga"], profiles: ["arcane", "cultist"], modifiers: ["magical", "hoarder"] },
  { family: "naga", terms: ["naga"], profiles: ["arcane"], modifiers: ["magical", "hoarder"] },
  { family: "sphinx", terms: ["sphinx"], profiles: ["noble", "arcane", "religious"], modifiers: ["magical", "hoarder"] },
  { family: "giant-hill", terms: ["hill giant"], profiles: ["tribal"], modifiers: ["hoarder"] },
  { family: "giant-stone", terms: ["stone giant"], profiles: ["artisan", "tribal"], modifiers: [] },
  { family: "giant-frost", terms: ["frost giant"], profiles: ["military", "tribal"], modifiers: [] },
  { family: "giant-fire", terms: ["fire giant"], profiles: ["military", "artisan"], modifiers: ["hoarder"] },
  { family: "giant-cloud", terms: ["cloud giant"], profiles: ["noble"], modifiers: ["hoarder", "magical"] },
  { family: "giant-storm", terms: ["storm giant"], profiles: ["noble", "maritime"], modifiers: ["hoarder", "magical"] },
  { family: "death-knight", terms: ["death knight"], profiles: ["military", "noble", "arcane"], modifiers: ["magical", "hoarder"] },
  { family: "wight", terms: ["wight"], profiles: ["military"], modifiers: [] },
  { family: "rakshasa", terms: ["rakshasa"], profiles: ["noble", "arcane", "criminal"], modifiers: ["magical", "planar"] },
  { family: "succubus", terms: ["succubus", "incubus"], profiles: ["noble", "criminal"], modifiers: ["magical", "planar"] },
  { family: "pit-fiend", terms: ["pit fiend"], profiles: ["noble", "military"], modifiers: ["hoarder", "planar"] },
  { family: "balor", terms: ["balor"], profiles: ["military"], modifiers: ["magical", "planar"] },
  { family: "deva", terms: ["deva"], profiles: ["religious", "military"], modifiers: ["magical", "planar"] },
  { family: "solar", terms: ["solar"], profiles: ["religious", "military"], modifiers: ["magical", "planar"] },
  { family: "erinyes", terms: ["erinyes"], profiles: ["military", "noble"], modifiers: ["planar"] },
  { family: "devil", terms: ["devil", "imp", "lemure"], profiles: ["military"], modifiers: ["planar"] }
]);

const INCORPOREAL_TERMS = Object.freeze(["shadow", "specter", "spectre", "ghost", "wraith", "will o wisp", "invisible stalker", "banshee", "poltergeist"]);
const SALVAGEABLE_TERMS = Object.freeze(["golem", "animated armor", "shield guardian", "construct", "modron"]);

function normalizeIdentityText(value) {
  return normalizeName(value)
    .replace(/\([^)]*\)/g, " ")
    .replace(/[-_/,:;]+/g, " ")
    .replace(/\b(?:legacy|classic|variant|2024|2014)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getCreatureSubtype(actor) {
  const candidates = [
    foundry.utils.getProperty(actor, "system.details.type.subtype"),
    foundry.utils.getProperty(actor, "system.details.type.custom"),
    foundry.utils.getProperty(actor, "system.details.race"),
    foundry.utils.getProperty(actor, "system.details.species")
  ];
  return normalizeIdentityText(candidates.filter(Boolean).join(" "));
}

function containsIdentityTerm(text, term) {
  const normalizedTerm = normalizeIdentityText(term);
  if (!normalizedTerm) return false;
  return (` ${text} `).includes(` ${normalizedTerm} `);
}

function getLootIdentity(actor, creatureType) {
  const name = normalizeIdentityText(actor?.name);
  const subtype = getCreatureSubtype(actor);
  const identityText = `${name} ${subtype}`.trim();
  const profiles = new Set();
  const profileWeights = new Map();
  const modifiers = new Set();
  const families = new Set();

  const addProfile = (profile, weight = 1) => {
    const bounded = Math.max(0.2, Math.min(1, Number(weight) || 1));
    profiles.add(profile);
    profileWeights.set(profile, Math.max(profileWeights.get(profile) ?? 0, bounded));
  };

  // Explicit family/lineage evidence is primary. This makes third-party Orcs,
  // Drow, Hags, etc. inherit the same base rules as their SRD counterparts.
  for (const rule of CREATURE_FAMILY_RULES) {
    if (!rule.terms.some(term => containsIdentityTerm(identityText, term))) continue;
    families.add(rule.family);
    rule.profiles.forEach(profile => addProfile(profile, 1));
    rule.modifiers.forEach(modifier => modifiers.add(modifier));
  }

  // Role/title words add secondary context rather than expanding every pool at full weight.
  for (const [profile, terms] of Object.entries(LOOT_PROFILE_TERMS)) {
    if (!terms.some(term => containsIdentityTerm(identityText, term))) continue;
    addProfile(profile, profileWeights.has(profile) ? 1 : 0.6);
  }

  if (creatureType === "humanoid" && !profiles.size) addProfile("commoner", 0.7);
  if (creatureType === "giant" && !profiles.size) addProfile("tribal", 0.8);
  if (isGoblinoidFey(actor, creatureType)) addProfile("tribal", 1);

  if (creatureType === "dragon") { families.add("dragon"); modifiers.add("hoarder"); modifiers.add("magical"); }
  if (["celestial", "fey"].includes(creatureType)) modifiers.add("magical");
  if (creatureType === "fiend") modifiers.add("planar");
  if (creatureType === "construct") modifiers.add("salvageable");
  if (INCORPOREAL_TERMS.some(term => containsIdentityTerm(identityText, term))) modifiers.add("incorporeal");
  if (SALVAGEABLE_TERMS.some(term => containsIdentityTerm(identityText, term))) modifiers.add("salvageable");
  if (creatureType === "beast") modifiers.add("bestial");

  if (families.has("vampire-spawn")) { profiles.delete("noble"); profiles.delete("arcane"); profileWeights.delete("noble"); profileWeights.delete("arcane"); }
  if (containsIdentityTerm(identityText, "lemure")) { modifiers.add("mindless"); profiles.clear(); profileWeights.clear(); }
  if (creatureType === "ooze") { profiles.clear(); profileWeights.clear(); }
  if (creatureType === "plant" && !families.has("dryad")) { profiles.clear(); profileWeights.clear(); }

  return Object.freeze({ name, subtype, identityText, creatureType, profiles, profileWeights, modifiers, families });
}

function profileMatchStrength(identity, requestedProfiles = []) {
  if (!requestedProfiles?.length) return 0;
  return Math.max(0, ...requestedProfiles.map(profile => identity.profileWeights?.get(profile) ?? (identity.profiles.has(profile) ? 1 : 0)));
}

function getLootProfiles(actor, creatureType) {
  return getLootIdentity(actor, creatureType).profiles;
}

function identityMatches(identity, rule = {}) {
  if (rule.excludeFamilies?.some(value => identity.families.has(value))) return false;
  if (rule.excludeModifiers?.some(value => identity.modifiers.has(value))) return false;
  if (rule.excludeTypes?.includes(identity.creatureType)) return false;
  const checks = [];
  if (rule.profiles?.length) checks.push(rule.profiles.some(value => identity.profiles.has(value)));
  if (rule.modifiers?.length) checks.push(rule.modifiers.some(value => identity.modifiers.has(value)));
  if (rule.families?.length) checks.push(rule.families.some(value => identity.families.has(value)));
  return checks.length ? checks.some(Boolean) : true;
}

/*
 * Special tools are intentionally rare; most rules stay at or below 5%.
 */
const UTILITY_RULES = [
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

function randomInt(min, max) {
  min = Math.ceil(min);
  max = Math.floor(max);

  if (max < min) return min;

  return Math.floor(
    Math.random() * (max - min + 1)
  ) + min;
}

function chance(percent, context = null) {
  if (percent <= 0) return false;
  if (context?.forceAllDrops) return true;
  return Math.random() * 100 < percent;
}

function secondaryLootChance(percent, context = null) {
  const multiplier = Number(context?.crLootMultiplier) || 1;
  return chance(Math.min(100, percent * multiplier), context);
}

function normalizeName(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeCR(value) {
  if (typeof value === "number") {
    return value;
  }

  const text = String(value ?? "0").trim();

  if (text.includes("/")) {
    const [numerator, denominator] =
      text.split("/").map(Number);

    return denominator
      ? numerator / denominator
      : 0;
  }

  const parsed = Number(text);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

function getCreatureType(actor) {
  const raw =
    foundry.utils.getProperty(
      actor,
      "system.details.type.value"
    ) ??
    foundry.utils.getProperty(
      actor,
      "system.details.type"
    ) ??
    "";

  if (typeof raw === "string") {
    return raw.trim().toLowerCase();
  }

  return String(raw?.value ?? "")
    .trim()
    .toLowerCase();
}

function getItemQuantity(item) {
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

function removePlutoniumFlags(itemData) {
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

function cloneItemData(item, quantity = null) {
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

function weightedChoice(weights) {
  const entries = Object.entries(weights);

  const total = entries.reduce(
    (sum, [, weight]) => sum + weight,
    0
  );

  let roll = Math.random() * total;

  for (const [result, weight] of entries) {
    roll -= weight;

    if (roll <= 0) return result;
  }

  return entries.at(-1)?.[0] ?? null;
}

function isExcludedItem(item) {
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

function isNaturalWeapon(item) {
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

function hasItemNamed(items, aliases) {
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

// ============================================================
// WORLD AND COMPENDIUM ITEM LOOKUP
// ============================================================

const itemCache = new Map();
const canonicalItemCache = new Map();
let itemPackIndexes = null;
let itemPackIndexesPromise = null;

function clearItemLookupCaches() {
  itemCache.clear();
  canonicalItemCache.clear();
  itemPackIndexes = null;
  itemPackIndexesPromise = null;
}

function getWorldRulesYear() {
  try {
    const value = game.settings.get("dnd5e", "rulesVersion");
    return value === "legacy" ? "2014" : "2024";
  } catch (_error) {
    return "2024";
  }
}

function normalizeRulesYear(value) {
  const normalized = String(value ?? "").trim();
  if (normalized === "2014" || normalized === "2024") return normalized;
  if (normalized === "legacy") return "2014";
  if (normalized === "modern") return "2024";
  return null;
}

function getPackSourceConfiguration() {
  try {
    return game.settings.get("dnd5e", "packSourceConfiguration") ?? {};
  } catch (_error) {
    return {};
  }
}

function isPackSourceEnabled(pack) {
  return getPackSourceConfiguration()[pack?.collection] !== false;
}

function getPackPackageId(pack) {
  return String(
    pack?.metadata?.packageName ??
    pack?.metadata?.package ??
    pack?.collection?.split(".")?.[0] ??
    ""
  ).trim().toLowerCase();
}

function isPlayersHandbook2024Pack(pack) {
  const packageId = getPackPackageId(pack);
  if (packageId === "dnd-players-handbook") return true;

  const haystack = [
    pack?.collection,
    pack?.metadata?.name,
    pack?.metadata?.label,
    pack?.title
  ].map(value => normalizeName(value)).join(" ");

  return (
    haystack.includes("players handbook") ||
    haystack.includes("player s handbook") ||
    haystack.includes("phb 2024") ||
    haystack.includes("phb24")
  );
}

function getPackDeclaredRules(pack) {
  const sourceBook = String(
    pack?.metadata?.flags?.dnd5e?.sourceBook ??
    pack?.metadata?.flags?.dnd5e?.sourcebook ??
    ""
  ).toLowerCase();
  const collection = String(pack?.collection ?? "").toLowerCase();

  if (
    sourceBook.includes("5.2") ||
    sourceBook.includes("2024") ||
    /^dnd5e\.(?:classes|origins|feats|spells|equipment|monsterfeatures)24$/.test(collection)
  ) return "2024";

  if (
    sourceBook.includes("5.1") ||
    sourceBook.includes("2014") ||
    ["dnd5e.items", "dnd5e.tradegoods", "dnd5e.spells", "dnd5e.backgrounds", "dnd5e.classes", "dnd5e.subclasses", "dnd5e.classfeatures", "dnd5e.races", "dnd5e.monsterfeatures"].includes(collection)
  ) return "2014";

  if (isPlayersHandbook2024Pack(pack)) return "2024";
  return null;
}

function getIndexedItemRules(entry, pack) {
  return (
    normalizeRulesYear(
      foundry.utils.getProperty(entry, "system.source.rules")
    ) ??
    getPackDeclaredRules(pack)
  );
}

function getSourcePriority(pack, entry = null, preferredRules = getWorldRulesYear()) {
  const preferred = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();
  const rules = entry ? getIndexedItemRules(entry, pack) : getPackDeclaredRules(pack);
  const packageId = getPackPackageId(pack);
  const collection = String(pack?.collection ?? "").toLowerCase();
  const sourceBook = String(pack?.metadata?.flags?.dnd5e?.sourceBook ?? "").toLowerCase();
  const phb2024 = isPlayersHandbook2024Pack(pack) && rules !== "2014";
  const srd2024 = packageId === "dnd5e" && (
    sourceBook.includes("5.2") ||
    /^dnd5e\.(?:classes|origins|feats|spells|equipment|monsterfeatures)24$/.test(collection)
  );
  const srd2014 = packageId === "dnd5e" && (
    sourceBook.includes("5.1") ||
    ["dnd5e.items", "dnd5e.tradegoods", "dnd5e.spells", "dnd5e.backgrounds", "dnd5e.classes", "dnd5e.subclasses", "dnd5e.classfeatures", "dnd5e.races", "dnd5e.monsterfeatures"].includes(collection)
  );

  if (preferred === "2024") {
    if (phb2024) return 0;
    if (srd2024) return 10;
    if (rules === "2024") return 20;
    if (!rules) return 30;
    return 40;
  }

  if (srd2014) return 0;
  if (rules === "2014") return 10;
  if (!rules) return 30;
  if (phb2024) return 50;
  return 40;
}

function getLookupContextFingerprint(preferredRules = getWorldRulesYear()) {
  const configuration = getPackSourceConfiguration();
  const sourceState = Object.entries(configuration)
    .filter(([, enabled]) => enabled === false)
    .map(([collection]) => collection)
    .sort()
    .join(",");

  return `${normalizeRulesYear(preferredRules) ?? getWorldRulesYear()}|${sourceState}`;
}

async function loadItemIndexes() {
  if (itemPackIndexes) return itemPackIndexes;
  if (itemPackIndexesPromise) return itemPackIndexesPromise;

  itemPackIndexesPromise = (async () => {
    const packs = game.packs
      .filter(pack => pack.documentName === "Item")
      .sort((a, b) => String(a.collection).localeCompare(String(b.collection)));

    itemPackIndexes = [];

    for (const pack of packs) {
      try {
        const index = await pack.getIndex({
          fields: [
            "name",
            "type",
            "system.level",
            "system.source"
          ]
        });

        itemPackIndexes.push({ pack, index });
      } catch (error) {
        console.debug(`EasyLoot | Could not index compendium "${pack.collection}".`, error);
      }
    }

    return itemPackIndexes;
  })();

  try {
    return await itemPackIndexesPromise;
  } finally {
    itemPackIndexesPromise = null;
  }
}

function getNameMatchScore(candidateName, wantedNames, allowPartial) {
  const candidate = normalizeName(candidateName);
  if (wantedNames.includes(candidate)) return 1000;
  if (!allowPartial) return -1;

  let best = -1;
  for (const wanted of wantedNames) {
    if (!wanted || wanted.length < 3) continue;
    const candidateWords = new Set(candidate.split(" "));
    const wantedWords = wanted.split(" ");
    const allWantedWordsPresent = wantedWords.every(word => candidateWords.has(word));
    if (!allWantedWordsPresent) continue;
    const extraWords = Math.max(0, candidate.split(" ").length - wantedWords.length);
    best = Math.max(best, 500 - extraWords * 10 - Math.abs(candidate.length - wanted.length));
  }
  return best;
}

async function findItemDocument(
  names,
  {
    type = null,
    partial = true,
    preferredRules = getWorldRulesYear()
  } = {}
) {
  const candidates = Array.isArray(names) ? names : [names];
  const wantedNames = candidates.map(normalizeName).filter(Boolean);
  const normalizedPreferredRules = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();

  const cacheKey = JSON.stringify({
    names: wantedNames,
    type,
    partial,
    context: getLookupContextFingerprint(normalizedPreferredRules)
  });

  if (itemCache.has(cacheKey)) return itemCache.get(cacheKey);

  const typeMatches = item => !type || item.type === type;

  /*
   * Exact World Items remain deliberate GM overrides. Compendium matches are
   * then ranked by the active D&D rules edition and Compendium Browser source
   * configuration: PHB 2024 > SRD 5.2 > other 2024 > neutral > 2014 in a
   * modern world, with the legacy ordering reversed for a 2014 world.
   */
  const exactWorldMatch = game.items.find(item =>
    typeMatches(item) && wantedNames.includes(normalizeName(item.name))
  ) ?? null;

  if (exactWorldMatch) {
    itemCache.set(cacheKey, exactWorldMatch);
    return exactWorldMatch;
  }

  const indexes = (await loadItemIndexes())
    .filter(({ pack }) => isPackSourceEnabled(pack));

  const exactCompendiumMatches = [];
  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (type && entry.type !== type) continue;
      if (!wantedNames.includes(normalizeName(entry.name))) continue;
      exactCompendiumMatches.push({
        pack,
        entry,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  exactCompendiumMatches.sort((a, b) =>
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (exactCompendiumMatches.length) {
    const { pack, entry } = exactCompendiumMatches[0];
    const document = await pack.getDocument(entry._id);
    itemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  if (!partial) {
    itemCache.set(cacheKey, null);
    return null;
  }

  const worldMatches = game.items
    .filter(typeMatches)
    .map(item => ({ item, score: getNameMatchScore(item.name, wantedNames, true) }))
    .filter(result => result.score >= 0 && result.score < 1000)
    .sort((a, b) => b.score - a.score);

  if (worldMatches.length) {
    const match = worldMatches[0].item;
    itemCache.set(cacheKey, match);
    return match;
  }

  const partialMatches = [];
  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (type && entry.type !== type) continue;
      const score = getNameMatchScore(entry.name, wantedNames, true);
      if (score < 0 || score >= 1000) continue;
      partialMatches.push({
        pack,
        entry,
        score,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  partialMatches.sort((a, b) =>
    b.score - a.score ||
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (partialMatches.length) {
    const { pack, entry } = partialMatches[0];
    const document = await pack.getDocument(entry._id);
    itemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  itemCache.set(cacheKey, null);
  return null;
}


function itemHasMagicalProperty(item) {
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

function getItemRarities(item) {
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

function isSpecialOrMagicalItem(item) {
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

async function findCanonicalItemDocument(
  name,
  type,
  { preferredRules = getWorldRulesYear() } = {}
) {
  const normalized = normalizeName(name);
  const normalizedPreferredRules = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();
  const cacheKey = `${type}|${normalized}|${getLookupContextFingerprint(normalizedPreferredRules)}`;

  if (canonicalItemCache.has(cacheKey)) return canonicalItemCache.get(cacheKey);

  /*
   * Canonical equipment intentionally searches enabled compendiums before
   * World Items. For carried NPC gear, preferredRules is taken from the
   * original Actor item when available so a legacy NPC does not silently
   * change editions just because the world itself uses 2024 rules.
   */
  const matches = [];
  const indexes = (await loadItemIndexes())
    .filter(({ pack }) => isPackSourceEnabled(pack));

  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (entry.type !== type || normalizeName(entry.name) !== normalized) continue;
      matches.push({
        pack,
        entry,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  matches.sort((a, b) =>
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (matches.length) {
    const { pack, entry } = matches[0];
    const document = await pack.getDocument(entry._id);
    canonicalItemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  const worldItem = game.items.find(item =>
    item.type === type && normalizeName(item.name) === normalized
  ) ?? null;

  canonicalItemCache.set(cacheKey, worldItem);
  return worldItem;
}

async function preloadCommonLootItems() {
  const searches = [
    [["Torch", "Torch (1 Hour)", "Torches"], null],
    [["Rations", "Rations (1 day)", "Ration"], null],
    [["Manacles"], null],
    [["Ball Bearings", "Ball Bearings (Bag of 1,000)"], null],
    [["Caltrops", "Caltrops (Bag of 20)"], null],
    [["Rope, Hempen", "Hempen Rope", "Rope"], null],
    [["Crowbar"], null],
    [["Grappling Hook"], null],
    [["Healer's Kit", "Healers Kit"], null],
    [["Thieves' Tools", "Thieves Tools"], null],
    [["Disguise Kit"], null],
    [["Poisoner's Kit", "Poisoners Kit"], null],
    [["Hooded Lantern", "Lantern, Hooded"], null],
    [["Oil", "Oil (Flask)"], null],
    [["Holy Water", "Holy Water (Flask)"], null],
    [["Antitoxin"], null],
    [["Acid", "Acid (Vial)"], null],
    [["Alchemist's Fire", "Alchemists Fire"], null],
    [["Basic Poison", "Poison, Basic"], null],
    [["Parchment", "Parchment (One Sheet)"], null],
    [["Vial", "Vial (Empty)", "Empty Vial"], null],
    [["Dagger"], "weapon"],
    [["Ink Pen", "Pen"], null],
    [["Ink", "Ink (1 Ounce Bottle)", "Ink Bottle"], null],
    [["Chalk", "Chalk (1 Piece)"], null],
    [["Flask", "Flask (Empty)", "Empty Flask"], null],
    [["Tinderbox"], null],
    [["Waterskin"], null],
    [["Map or Scroll Case", "Scroll Case", "Map Case"], null],
    [["Herbalism Kit", "Herbalism Kit (5 GP)"], null],
    [["Dice Set", "Gaming Set, Dice", "Dice"], null],
    [["Dragonchess Set", "Gaming Set, Dragonchess", "Dragonchess"], null],
    [["Playing Card Set", "Playing Cards", "Gaming Set, Playing Cards"], null],
    [["Hammer"], null],
    [["Piton", "Pitons"], null],
    [["Backpack"], null],
    [["Sack"], null],
    [["Blanket"], null],
    [["Bedroll"], null],
    [["Bullseye Lantern", "Lantern, Bullseye"], null],
    [["Net"], "weapon"],
    [["Chain", "Chain (10 feet)", "Chain (10 Feet)"], null],
    [["Signal Whistle", "Whistle"], null],
    [["Signal Horn", "Horn"], null],
    [["Miner's Pick", "Miners Pick", "Pick"], null],
    [["Shovel"], null],
    [["Fishing Tackle"], null],
    [["Basket"], null],
    [["Iron Pot", "Pot, Iron"], null],
    [["Mess Kit"], null],
    [["Portable Ram"], null],
    [["Club"], "weapon"]
  ];

  await Promise.all(
    searches.map(([aliases, type]) =>
      findItemDocument(
        aliases,
        {
          type,
          partial: true
        }
      )
    )
  );
}

// ============================================================
// NPC EQUIPMENT
// ============================================================

const NON_LOOTABLE_ATTACK_NAMES = Object.freeze([
  "hurl flame", "wing attack", "spit poison", "rock", "fist", "dread scythe", "deadly ray",
  "slaying longbow", "balor longsword", "balor whip"
]);

const PHYSICAL_WEAPON_ALIASES = Object.freeze({
  "deva mace": "Mace", "mace": "Mace",
  "erinyes longsword": "Longsword", "erinyes longbow": "Longbow",
  "djinni scimitar": "Scimitar", "scimitar": "Scimitar",
  "heavy club": "Greatclub", "spiked shield": "Shield", "poisoned dart": "Dart",
  "spiked bone club": "Club", "harpoon": "Spear"
});

function getItemActivities(item) {
  const activities = foundry.utils.getProperty(item, "system.activities");
  if (!activities) return [];
  if (activities instanceof Map || activities instanceof Collection) return Array.from(activities.values());
  if (Array.isArray(activities)) return activities;
  if (typeof activities === "object") return Object.values(activities);
  return [];
}

function isSpellLikeAttackItem(item) {
  if (item?.type !== "weapon") return false;
  const name = normalizeName(item.name);
  if (NON_LOOTABLE_ATTACK_NAMES.some(term => name.includes(term))) return true;
  return getItemActivities(item).some(activity => {
    const classification = normalizeName(activity?.attack?.type?.classification ?? activity?.attack?.type ?? activity?.type ?? "");
    const activation = normalizeName(activity?.activation?.type ?? "");
    return classification === "spell" || activation === "legendary" || activation === "lair";
  });
}

function getBaseItemIdentifier(item) {
  const value = foundry.utils.getProperty(item, "system.type.baseItem") ?? foundry.utils.getProperty(item, "system.baseItem") ?? "";
  return String(value ?? "").trim();
}

async function resolvePhysicalCarriedItem(item, actor) {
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

function itemHasSystemProperty(item, property) {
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

async function resolveNativeNpcGear(item) {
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

async function getNpcGear(actor) {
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

// ============================================================
// CURRENCY
// ============================================================

function getLootRange(cr) {
  const exact =
    CR_LOOT_RANGES[String(cr)];

  if (exact) return exact;

  const rounded = Math.max(
    0,
    Math.min(30, Math.floor(cr))
  );

  return (
    CR_LOOT_RANGES[String(rounded)] ??
    [0, 0]
  );
}

function normalizeCurrencySelection(selection = {}) {
  const normalized = {};
  for (const key of Object.keys(CURRENCY_VALUES_CP)) {
    normalized[key] = Boolean(selection?.[key]);
  }
  return normalized;
}

function normalizePrimaryCurrency(value) {
  const key = String(value ?? "gp").toLowerCase();
  return key === "none" || Object.hasOwn(CURRENCY_VALUES_CP, key) ? key : "gp";
}

function getMoneyDropChance(cr) {
  return Math.min(95, 70 + Math.max(0, Number(cr) || 0) * 2);
}

function rollWealthMultiplier(context = null) {
  const roll = randomInt(1, 100);
  if (roll <= 20) return randomInt(10, 25) / 100;
  if (roll <= 55) return randomInt(25, 55) / 100;
  if (roll <= 90) return randomInt(55, 100) / 100;
  return randomInt(100, 125) / 100;
}

function getContextualPrimaryCurrency(selected, totalCp, cr, context = null) {
  const viable = selected.filter(key => totalCp >= CURRENCY_VALUES_CP[key]);
  const pool = viable.length ? viable : selected;
  if (!pool.length) return null;

  const weights = {};
  for (const key of pool) {
    weights[key] = key === "gp" ? 55 : key === "sp" ? 30 : key === "cp" ? 8 : key === "ep" ? 4 : 3;
    if (key === "pp" && (cr < 8 || totalCp < CURRENCY_VALUES_CP.pp * 2)) weights[key] = 0.5;
    if (key === "ep") weights[key] *= 0.35;
  }
  return weightedChoice(weights) ?? pool[0];
}

function chooseCurrencyCount(selectedCount, context = null) {
  if (selectedCount <= 1) return selectedCount;
  const roll = randomInt(1, 100);
  if (roll <= 65) return 1;
  if (roll <= 95) return Math.min(2, selectedCount);
  return Math.min(3, selectedCount);
}

function distributeCurrencyValue(totalCp, selection, cr = 0, primaryCurrency = "gp", context = null) {
  const selected = Object.keys(CURRENCY_VALUES_CP).filter(key => selection[key]);
  const result = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  if (totalCp <= 0 || !selected.length) return result;

  const configuredPrimary = normalizePrimaryCurrency(primaryCurrency);
  const primary = configuredPrimary !== "none" && selected.includes(configuredPrimary)
    ? configuredPrimary
    : getContextualPrimaryCurrency(selected, totalCp, cr, context);
  if (!primary) return result;

  const primaryValue = CURRENCY_VALUES_CP[primary];
  result[primary] = Math.max(0, Math.floor(totalCp / primaryValue));
  let remainder = totalCp - (result[primary] * primaryValue);

  const denominationCount = chooseCurrencyCount(selected.length, context);
  const candidates = selected
    .filter(key => key !== primary)
    .filter(key => key !== "pp" || (cr >= 8 && totalCp >= CURRENCY_VALUES_CP.pp))
    .filter(key => key !== "ep" || chance(18, context))
    .sort((a, b) => Math.abs(CURRENCY_VALUES_CP[a] - primaryValue) - Math.abs(CURRENCY_VALUES_CP[b] - primaryValue));

  const secondary = [];
  while (secondary.length < denominationCount - 1 && candidates.length) {
    // Prefer denominations nearest to the configured primary. This avoids
    // converting a large share of a gold hoard into thousands of copper coins.
    const candidateWindow = Math.min(2, candidates.length);
    secondary.push(candidates.splice(randomInt(0, candidateWindow - 1), 1)[0]);
  }

  const lower = secondary.filter(key => CURRENCY_VALUES_CP[key] < primaryValue);
  const higher = secondary.filter(key => CURRENCY_VALUES_CP[key] > primaryValue);

  // A configured primary currency represents the hoard's dominant denomination.
  // Lower denominations are incidental change: at most five primary coins or 3%
  // of the primary stack are converted, whichever is lower.
  if (lower.length && result[primary] > 1) {
    const maxConvertible = Math.min(5, Math.max(1, Math.floor(result[primary] * 0.03)));
    const convertedPrimary = randomInt(1, maxConvertible);
    result[primary] -= convertedPrimary;
    remainder += convertedPrimary * primaryValue;
  }

  // Higher denominations may represent a compact part of the treasure, but the
  // selected primary still remains visibly dominant.
  for (const key of higher) {
    const value = CURRENCY_VALUES_CP[key];
    const available = (result[primary] * primaryValue) + remainder;
    const cap = Math.floor((totalCp * 0.12) / value);
    const count = Math.min(cap, Math.floor(available / value));
    if (count <= 0) continue;
    const chosen = randomInt(0, count);
    if (chosen <= 0) continue;
    result[key] += chosen;
    const cost = chosen * value;
    const fromRemainder = Math.min(remainder, cost);
    remainder -= fromRemainder;
    const remainingCost = cost - fromRemainder;
    if (remainingCost > 0) result[primary] = Math.max(0, result[primary] - Math.ceil(remainingCost / primaryValue));
  }

  for (let index = 0; index < lower.length; index++) {
    const key = lower[index];
    const value = CURRENCY_VALUES_CP[key];
    const isLast = index === lower.length - 1;
    const allocation = isLast ? remainder : Math.floor(remainder * randomInt(35, 65) / 100);
    const count = Math.max(0, Math.floor(allocation / value));
    result[key] += count;
    remainder -= count * value;
  }

  // Preserve the rolled total as closely as the enabled denominations allow.
  const remainderPool = [primary, ...secondary]
    .filter(key => CURRENCY_VALUES_CP[key] <= Math.max(remainder, primaryValue))
    .sort((a, b) => CURRENCY_VALUES_CP[b] - CURRENCY_VALUES_CP[a]);
  for (const key of remainderPool) {
    const value = CURRENCY_VALUES_CP[key];
    const count = Math.floor(remainder / value);
    if (count <= 0) continue;
    result[key] += count;
    remainder -= count * value;
  }

  if (!Object.values(result).some(value => value > 0)) result[primary] = 1;
  return result;
}

function getCurrencyMultiplier(creatureType, identity) {
  const intelligentElemental = identity && ["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family));
  if (intelligentElemental) return 1.15;

  // Intelligent undead retain wealth, treasuries, burial goods, or collected coin.
  // Mindless undead still generate no currency.
  if (creatureType === "undead" && identity && !identity.modifiers.has("mindless")) {
    if (identity.families.has("lich")) return 1.25;
    if (identity.families.has("vampire")) return 1.0;
    if (identity.families.has("vampire-spawn")) return 0.15;
    if (identity.families.has("mummy-lord")) return 0.9;
    if (identity.families.has("mummy")) return 0.2;
    if (identity.modifiers.has("hoarder")) return 0.75;
    if (identity.profiles.size) return 0.35;
  }

  return MONEY_MULTIPLIERS[creatureType] ?? 0.1;
}

function generateCoins(cr, creatureType, currencySelection = DEFAULT_RUN_OPTIONS.currencies, primaryCurrency = DEFAULT_RUN_OPTIONS.primaryCurrency, context = null) {
  const identity = context?.lootIdentity;
  const intelligentElemental = identity && ["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family));
  if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !(creatureType === "elemental" && intelligentElemental)) return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  const multiplier = getCurrencyMultiplier(creatureType, identity);
  if (multiplier <= 0 || !chance(getMoneyDropChance(cr), context)) return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

  const [minimum, maximum] = getLootRange(cr);
  const gpValue = randomInt(minimum, maximum) * multiplier * rollWealthMultiplier(context) * getWealthLevelMultiplier(context);
  const totalCp = Math.max(0, Math.round(gpValue * 100));
  return distributeCurrencyValue(totalCp, normalizeCurrencySelection(currencySelection), cr, primaryCurrency, context);
}

// ============================================================
// GEMS
// ============================================================

function getGemTierWeights(cr) {
  if (cr <= 2) return { 25: 100 };
  if (cr <= 4) return { 25: 75, 100: 25 };
  if (cr <= 7) return { 25: 45, 100: 40, 300: 15 };
  if (cr <= 10) return { 25: 25, 100: 40, 300: 30, 1000: 5 };
  if (cr <= 15) return { 100: 25, 300: 50, 1000: 25 };
  return { 300: 45, 1000: 55 };
}

function getLocalizedEntryName(entry) {
  return entry?.nameKey ? localize(entry.nameKey) : String(entry?.name ?? "");
}

function createGemData(cr, selection = {}, context = null) {
  const baseTierWeights = getGemTierWeights(cr);
  const tierEntries = Object.entries(baseTierWeights).map(([tier, weight]) => ({ value: Number(tier), weight: Number(weight) }));
  const biasedTierEntries = applyWealthValueBias(tierEntries, context, entry => entry.weight);
  const tier = Number(weightedChoice(Object.fromEntries(biasedTierEntries.map(entry => [entry.value, entry.adjustedWeight]))));

  const table =
    GEM_TABLES[tier];

  if (!table?.length) return null;

  const available = table.filter(entry => {
    const id = normalizeName(getLocalizedEntryName(entry)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return selection[id] !== false;
  });
  if (!available.length) return null;
  const biasedGems = applyWealthValueBias(available, context);
  const gem = weightedTableEntry(biasedGems, "adjustedWeight");

  if (!gem) return null;

  const gemName = getLocalizedEntryName(gem);
  const gemValue = Number(gem.value ?? tier);

  return {
    name: format("EASYLOOT.Items.PricedName", {
      name: gemName,
      value: gemValue.toLocaleString(game.i18n.lang || "en")
    }),

    type: "loot",

    img: GEM_ICON_BY_KEY[gem.nameKey] ?? resolveCoreIcon("gem", gemName),

    system: {
      quantity: 1,

      price: {
        value: gemValue,
        denomination: "gp"
      },

      description: {
        value:
          `<p>${format("EASYLOOT.Items.GemDescription", {
            value: gemValue.toLocaleString(game.i18n.lang || "en")
          })}</p>`
      }
    }
  };
}

function generateGems(actor, cr, creatureType, context = null, selection = {}) {
  const identity = context?.lootIdentity ?? getLootIdentity(actor, creatureType);
  if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];
  if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family))) return [];

  let gemChance = GEM_CHANCES[creatureType] ?? 2;
  if (identity.modifiers.has("magical")) gemChance += 4;
  if (identity.modifiers.has("hoarder")) gemChance += 10;
  if (identity.modifiers.has("funerary")) gemChance += 7;
  if (identity.profiles.has("noble") || identity.profiles.has("merchant")) gemChance += 3;

  if (!secondaryLootChance(gemChance, context)) return [];

  let quantity = 1;
  if ((cr >= 11 || identity.modifiers.has("hoarder")) && secondaryLootChance(20, context)) quantity++;
  if (cr >= 17 && identity.modifiers.has("hoarder") && secondaryLootChance(20, context)) quantity++;

  return Array.from({ length: quantity }, () => {
    const item = createGemData(cr, selection, context);
    return item ? { item, quantity: 1, source: "gem" } : null;
  }).filter(Boolean);
}

// ============================================================
// VALUABLES AND NARRATIVE LOOT
// ============================================================

const RING_TABLE = [
  { id: "plainCopperBand", nameKey: "EASYLOOT.Items.PlainCopperBand", value: 2, weight: 28, profiles: ["commoner", "criminal", "traveler", "tribal", "artisan"] },
  { id: "engravedSilverRing", nameKey: "EASYLOOT.Items.EngravedSilverRing", value: 8, weight: 22, profiles: ["merchant", "religious", "criminal", "arcane", "artisan"], modifiers: ["funerary"] },
  { id: "tealInlaySignetRing", nameKey: "EASYLOOT.Items.TealInlaySignetRing", value: 12, weight: 16, profiles: ["noble", "merchant", "military"], modifiers: ["funerary"] },
  { id: "blueCabochonRing", nameKey: "EASYLOOT.Items.BlueCabochonRing", value: 18, weight: 12, profiles: ["noble", "merchant", "arcane"], modifiers: ["magical", "funerary"] },
  { id: "orangeGemRing", nameKey: "EASYLOOT.Items.OrangeGemRing", value: 25, weight: 9, profiles: ["noble", "merchant"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "greenNotchedRing", nameKey: "EASYLOOT.Items.GreenNotchedRing", value: 35, weight: 6, profiles: ["noble", "arcane", "religious"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "purpleFacetedRing", nameKey: "EASYLOOT.Items.PurpleFacetedRing", value: 60, weight: 4, profiles: ["noble", "arcane"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "wingedSapphireRing", nameKey: "EASYLOOT.Items.WingedSapphireRing", value: 100, weight: 3, profiles: ["noble"], modifiers: ["magical", "hoarder", "funerary", "planar"] }
];

const NECKLACE_TABLE = [
  { id: "bronzeHookNecklace", nameKey: "EASYLOOT.Items.BronzeHookNecklace", value: 4, weight: 24, profiles: ["commoner", "traveler", "maritime", "criminal"] },
  { id: "carvedStoneAmulet", nameKey: "EASYLOOT.Items.CarvedStoneAmulet", value: 6, weight: 20, profiles: ["tribal", "hunter", "herbalist", "religious"], modifiers: ["funerary"] },
  { id: "spiralStoneAmulet", nameKey: "EASYLOOT.Items.SpiralStoneAmulet", value: 10, weight: 16, profiles: ["religious", "cultist", "tribal", "arcane"], modifiers: ["magical", "funerary"] },
  { id: "geometricEnamelAmulet", nameKey: "EASYLOOT.Items.GeometricEnamelAmulet", value: 15, weight: 13, profiles: ["merchant", "artisan", "noble", "arcane"] },
  { id: "bronzeBlueGemPendant", nameKey: "EASYLOOT.Items.BronzeBlueGemPendant", value: 20, weight: 10, profiles: ["merchant", "noble", "maritime"], modifiers: ["magical", "funerary"] },
  { id: "blueFacetedPendant", nameKey: "EASYLOOT.Items.BlueFacetedPendant", value: 35, weight: 7, profiles: ["noble", "arcane", "maritime"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "greenFacetedPendant", nameKey: "EASYLOOT.Items.GreenFacetedPendant", value: 45, weight: 6, profiles: ["noble", "religious", "herbalist"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "redFacetedPendant", nameKey: "EASYLOOT.Items.RedFacetedPendant", value: 60, weight: 4, profiles: ["noble", "arcane", "cultist"], modifiers: ["magical", "hoarder", "funerary", "planar"] }
];

const VALUABLE_CHANCES = {
  humanoid: 5,
  giant: 3,
  fey: 3,
  celestial: 3,
  dragon: 2,
  fiend: 2,
  undead: 2
};

function weightedTableEntry(table, weightKey = "weight") {
  const total = table.reduce((sum, entry) => sum + Math.max(0, Number(entry?.[weightKey]) || 0), 0);
  if (total <= 0) return table.at(-1) ?? null;
  let roll = Math.random() * total;

  for (const entry of table) {
    roll -= Math.max(0, Number(entry?.[weightKey]) || 0);
    if (roll <= 0) return entry;
  }

  return table.at(-1) ?? null;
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

function createValuableEntry(table, kind, selection = {}, identity = null, context = null) {
  const allowed = table.filter(entry => selection?.[entry.id] !== false && (!identity || identityMatches(identity, entry)));
  const biasedEntries = applyWealthValueBias(allowed, context, entry => entry.weight);
  const selected = weightedTableEntry(biasedEntries, "adjustedWeight");
  if (!selected) return null;

  const isRing = kind === "ring";

  return {
    item: createPricedLootData(
      selected,
      VALUABLE_ICON_PATHS[selected.id]
        ?? resolveCoreIcon(isRing ? "ring" : "necklace", getLocalizedEntryName(selected))
    ),
    quantity: 1,
    source: `valuable:${kind}`
  };
}

function generateValuables(actor, creatureType, options = DEFAULT_RUN_OPTIONS.valuables, context = null, itemSelections = {}) {
  const enabledKinds = [
    options.rings ? "ring" : null,
    options.necklaces ? "necklace" : null
  ].filter(Boolean);
  if (!enabledKinds.length) return [];

  const identity = getLootIdentity(actor, creatureType);
  if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];
  let valuableChance = VALUABLE_CHANCES[creatureType] ?? 0;
  if (identity.profiles.has("noble") || identity.profiles.has("merchant")) valuableChance += 5;
  if (identity.modifiers.has("magical")) valuableChance += 3;
  if (identity.modifiers.has("hoarder") || identity.modifiers.has("funerary")) valuableChance += 8;
  if (!secondaryLootChance(valuableChance, context)) return [];

  if (context?.forceAllDrops) {
    return enabledKinds.map(kind =>
      createValuableEntry(kind === "ring" ? RING_TABLE : NECKLACE_TABLE, kind, itemSelections?.[kind === "ring" ? "rings" : "necklaces"], identity, context)
    ).filter(Boolean);
  }

  const kind = enabledKinds[randomInt(0, enabledKinds.length - 1)];
  const entry = createValuableEntry(
    kind === "ring" ? RING_TABLE : NECKLACE_TABLE,
    kind,
    itemSelections?.[kind === "ring" ? "rings" : "necklaces"],
    identity,
    context
  );

  return entry ? [entry] : [];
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

function generateNarrativeLoot(actor, creatureType, options = {}, context = null) {
  const identity = getLootIdentity(actor, creatureType);
  if (!identity.profiles.size && !identity.modifiers.size && !identity.families.size) return [];
  if (identity.modifiers.has("incorporeal") || identity.modifiers.has("mindless")) return [];

  const generated = [];
  const addCatalog = (catalog, rules, selection, sourcePrefix) => {
    for (const [id, entry] of Object.entries(catalog)) {
      if (selection?.[id] === false) continue;
      const rule = rules[id];
      if (!rule || !identityMatches(identity, rule)) continue;
      let itemChance = rule.chance;
      if (rule.profiles?.length) itemChance *= Math.max(0.35, profileMatchStrength(identity, rule.profiles));
      if (identity.modifiers.has("magical") && ["spellComponentsPouch", "oldBook", "hourglass"].includes(id)) itemChance *= 1.2;
      if (identity.modifiers.has("hoarder") && ["goblet", "familyBrooch", "nobleMask", "musicBox", "ornateCrown", "goldenChalice", "ancientIdol", "royalSeal", "nobleSignetRing", "jeweledGoblet", "decorativeMask"].includes(id)) itemChance *= 1.35;
      if (!secondaryLootChance(itemChance, context)) continue;
      generated.push(createCatalogLootEntry(id, entry, sourcePrefix));
      if (!context?.forceAllDrops && generated.length >= 2) break;
    }
  };

  if (options.narrativeItems) addCatalog(NARRATIVE_ITEM_CATALOG, NARRATIVE_DROP_RULES, options.itemSelections?.narrativeItems, "narrative-item");
  if (options.narrativeHooks) addCatalog(NARRATIVE_HOOK_CATALOG, NARRATIVE_HOOK_RULES, options.itemSelections?.narrativeHooks, "narrative-hook");

  const addLegacy = (profiles, chanceValue, nameKey, descriptionKey, img, source) => {
    if (!profiles.some(profile => identity.profiles.has(profile)) || !secondaryLootChance(chanceValue, context)) return;
    generated.push({ item: createSimpleLootData(localize(nameKey), localize(descriptionKey), img), quantity: 1, source });
  };
  addLegacy(["arcane", "religious", "merchant", "noble", "traveler"], 2.5, "EASYLOOT.Items.LeatherJournal", "EASYLOOT.Items.LeatherJournalDescription", "icons/sundries/books/book-embossed-jewel-gold-purple.webp", "narrative:journal");
  addLegacy(["noble", "merchant", "entertainer", "criminal", "military"], 3, "EASYLOOT.Items.BottleOfWine", "EASYLOOT.Items.BottleOfWineDescription", "icons/consumables/drinks/wine-amphora-clay-gray.webp", "narrative:wine");
  addLegacy(["maritime", "merchant", "commoner", "traveler"], 0.8, "EASYLOOT.Items.SmallBarrel", "EASYLOOT.Items.SmallBarrelDescription", "icons/containers/barrels/barrel-oak-banded-tan.webp", "narrative:small-barrel");
  if ((identity.profiles.has("noble") || identity.profiles.has("merchant") || identity.profiles.has("criminal") || identity.modifiers.has("hoarder")) && secondaryLootChance(1, context)) {
    generated.push({ item: createSimpleLootData(localize("EASYLOOT.Items.SmallChest"), localize("EASYLOOT.Items.SmallChestDescription"), "icons/containers/chest/chest-reinforced-steel-brown.webp"), quantity: 1, source: "narrative:small-chest" });
  }
  return generated;
}

// ============================================================
// POTIONS WITH FALLBACK
// ============================================================

function getPotionRule(cr) {
  return (
    POTION_RULES.find(
      rule => cr <= rule.maxCR
    ) ??
    POTION_RULES.at(-1)
  );
}

function potionFallbackOrder(name) {
  const order = [
    "Potion of Healing",
    "Potion of Greater Healing",
    "Potion of Superior Healing",
    "Potion of Supreme Healing"
  ];

  const index = order.indexOf(name);

  if (index < 0) {
    return order;
  }

  return order
    .slice(0, index + 1)
    .reverse();
}

async function generatePotion(
  cr,
  creatureType,
  context = null
) {
  if (
    !POTION_TYPES.has(creatureType)
  ) {
    return null;
  }

  const rule = getPotionRule(cr);

  if (
    !rule ||
    !chance(rule.chance, context)
  ) {
    return null;
  }

  const selected =
    weightedChoice(rule.weights);

  /*
   * If the selected potion cannot be found,
   * try each lower category.
   */
  for (
    const potionName of
    potionFallbackOrder(selected)
  ) {
    const document =
      await findItemDocument(
        POTION_ALIASES[potionName],
        {
          type: "consumable",
          partial: true
        }
      );

    if (!document) continue;

    return {
      item: cloneItemData(document, 1),
      quantity: 1,
      source: "potion"
    };
  }


  return null;
}

// ============================================================
// TORCHES AND RATIONS
// ============================================================

async function generateSupplies(
  actor,
  cr,
  creatureType,
  existingEntries,
  context = null,
  itemSelections = {}
) {
  if (
    !canCarrySupplies(actor, creatureType)
  ) {
    return [];
  }

  const existingItems =
    existingEntries.map(
      entry => entry.item
    );

  const generated = [];

  const supplySelection = itemSelections?.supplies ?? {};

  if (
    supplySelection.torch !== false &&
    !hasItemNamed(existingItems, [
      "Torch",
      "Torch (1 Hour)",
      "Torch (1 hour)",
      "Torches",
      "Tocha",
      "Tochas"
    ]) &&
    secondaryLootChance(cr >= 3 ? 30 : 22, context)
  ) {
    const torch =
      await findItemDocument(
        [
          "Torch",
          "Torches",
          "Tocha",
          "Tochas"
        ],
        {
          partial: true
        }
      );

    if (torch) {
      const quantity =
        cr >= 3
          ? randomInt(1, 6)
          : randomInt(1, 4);

      const torchItem = cloneItemData(torch, quantity);
      torchItem.img = "icons/sundries/lights/torch-brown-lit.webp";
      generated.push({
        item: torchItem,
        quantity,
        source: "torch"
      });
    }
  }

  if (
    supplySelection.rations !== false &&
    !hasItemNamed(existingItems, [
      "Rations",
      "Rations (1 day)",
      "Ration",
      "Ração",
      "Rações"
    ]) &&
    secondaryLootChance(cr >= 3 ? 25 : 17, context)
  ) {
    const rations =
      await findItemDocument(
        [
          "Rations",
          "Rations (1 day)",
          "Ration",
          "Ração",
          "Rações"
        ],
        {
          partial: true
        }
      );

    if (rations) {
      const quantity =
        cr >= 3
          ? randomInt(1, 4)
          : randomInt(1, 3);

      const rationItem = cloneItemData(rations, quantity);
      rationItem.img = "icons/consumables/food/berries-ration-round-red.webp";
      generated.push({
        item: rationItem,
        quantity,
        source: "rations"
      });
    }
  }

  return generated;
}


async function generateUtilityItems(
  actor,
  creatureType,
  existingEntries,
  { usefulTools = true, miscellaneous = true, itemSelections = {} } = {},
  context = null
) {
  const identity = getLootIdentity(actor, creatureType);

  if (!identity.profiles.size) return [];

  const generated = [];
  const current = [...existingEntries];

  for (const [ruleIndex, rule] of UTILITY_RULES.entries()) {
    const ruleId = utilityRuleId(rule, ruleIndex);
    const ruleCategory = rule.category ?? "miscellaneous";
    if (itemSelections?.[ruleCategory]?.[ruleId] === false) continue;
    const ruleAliases = Array.isArray(rule.aliases) ? rule.aliases : [];
    if (ruleCategory === "tools" && !usefulTools) continue;
    if (ruleCategory === "supplies" && !itemSelections?.__suppliesEnabled) continue;
    if (ruleCategory === "miscellaneous" && !miscellaneous) continue;

    const eligible = identityMatches(identity, rule);

    if (!eligible) continue;
    const profileStrength = rule.profiles?.length ? Math.max(0.35, profileMatchStrength(identity, rule.profiles)) : 1;
    if (!secondaryLootChance(rule.chance * profileStrength, context)) continue;

    /*
     * Some rules represent an exclusive choice.
     * For choice-based rules such as gaming sets, select one option before searching.
     */
    const aliases =
      Array.isArray(rule.choices)
        ? rule.choices[
            randomInt(0, rule.choices.length - 1)
          ]
        : rule.aliases;

    if (
      !aliases?.length ||
      hasItemNamed(
        current.map(entry => entry.item),
        aliases
      )
    ) {
      continue;
    }

    /*
     * Mundane items use exact matching to avoid similarly named variants.
     * Rules with explicit choices may still use partial matching.
     */
    const usePartial =
      !!rule.choices;

    const document =
      await findItemDocument(
        aliases,
        {
          partial: usePartial
        }
      );

    if (!document && !rule.fallback) continue;

    const quantity =
      randomInt(
        rule.quantity[0],
        rule.quantity[1]
      );

    const utilityItem = document
      ? cloneItemData(document, quantity)
      : createSimpleLootData(
          localize(rule.fallback.nameKey),
          localize(rule.fallback.descriptionKey),
          rule.fallback.img
        );

    utilityItem.system.quantity = quantity;
    if (!document && rule.fallback.value != null) {
      utilityItem.system.price = { value: Number(rule.fallback.value), denomination: "gp" };
    }

    // The configuration preview and generated loot must always use the same icon.
    utilityItem.img = rule.fallback?.img ?? UTILITY_ICON_MAP[ruleId] ?? utilityItem.img ?? DEFAULT_LOOT_ICON;

    const entry = {
      item: utilityItem,
      quantity,
      source: "utility"
    };

    generated.push(entry);
    current.push(entry);
  }

  return generated;
}

// ============================================================
// SPELL SCROLLS
// ============================================================

function getMaximumScrollLevel(cr) {
  if (cr <= 2) return 1;
  if (cr <= 4) return 1;
  if (cr <= 6) return 2;
  if (cr <= 8) return 3;
  if (cr <= 10) return 4;
  if (cr <= 12) return 5;
  if (cr <= 16) return 6;
  if (cr <= 20) return 7;
  if (cr <= 24) return 8;

  return 9;
}

function getActorSpells(actor, _cr) {
  const maximum = getCasterMaximumSpellLevel(actor);

  return actor.items.filter(item => {
    if (item.type !== "spell") {
      return false;
    }

    const level = Number(
      foundry.utils.getProperty(
        item,
        "system.level"
      ) ?? 0
    );

    /*
     * Cantrips do not generate spell scrolls.
     */
    return (
      level >= 1 &&
      level <= maximum
    );
  });
}

async function convertSpellToScroll(spell) {
  const ItemClass = CONFIG.Item.documentClass;
  const method = ItemClass?.createScrollFromSpell;

  if (typeof method !== "function") return null;

  const normalizeScrollData = result => {
    if (!result) return null;
    const data = typeof result.toObject === "function"
      ? result.toObject()
      : foundry.utils.deepClone(result);

    delete data._id;
    delete data.folder;
    delete data.sort;
    delete data.ownership;
    foundry.utils.setProperty(data, "system.quantity", 1);
    return data;
  };

  /*
   * dnd5e 5.3+ and 6.x support suppressing the scroll-creation dialog.
   * Pass the real ItemDocument first so owned spells retain their Actor
   * context (including modern spellcasting attack/DC data) during conversion.
   */
  try {
    const result = await method.call(ItemClass, spell, {}, { dialog: false });
    return normalizeScrollData(result);
  } catch (firstError) {
    /*
     * Guarded fallback for third-party/older data that only accepts raw spell
     * data. No DOM automation is used; the conversion remains non-interactive.
     */
    try {
      const spellData = typeof spell?.toObject === "function"
        ? spell.toObject()
        : foundry.utils.deepClone(spell);
      const result = await method.call(ItemClass, spellData, {}, { dialog: false });
      return normalizeScrollData(result);
    } catch (secondError) {
      console.warn(`EasyLoot | Could not create a spell scroll from "${spell?.name ?? "Unknown Spell"}".`, {
        firstError,
        secondError
      });
      return null;
    }
  }
}

function getCasterMaximumSpellLevel(actor) {
  const knownLevels = actor.items.filter(item => item.type === "spell").map(item => Number(item.system?.level ?? 0));
  const slots = actor.system?.spells ?? {};
  const slotLevels = Object.entries(slots).filter(([key, value]) => /^spell[1-9]$/.test(key) && Number(value?.max ?? 0) > 0).map(([key]) => Number(key.replace("spell", "")));
  return Math.min(9, Math.max(0, ...knownLevels, ...slotLevels));
}

async function getRandomSystemSpell(maximumLevel) {
  if (maximumLevel < 1) return null;

  const preferredRules = getWorldRulesYear();
  const indexes = (await loadItemIndexes())
    .filter(({ pack }) => isPackSourceEnabled(pack));
  const candidates = [];

  for (const { pack, index } of indexes) {
    for (const entry of index) {
      const level = Number(foundry.utils.getProperty(entry, "system.level") ?? 0);
      if (entry.type !== "spell" || level < 1 || level > maximumLevel) continue;
      candidates.push({
        pack,
        entry,
        level,
        priority: getSourcePriority(pack, entry, preferredRules)
      });
    }
  }

  if (!candidates.length) return null;

  /*
   * Use only the best available source tier. This prevents PHB/SRD duplicate
   * spells from appearing twice in the random pool and gives the full PHB
   * spell list priority when that source is installed and enabled.
   */
  const bestPriority = Math.min(...candidates.map(candidate => candidate.priority));
  const bestTier = candidates.filter(candidate => candidate.priority === bestPriority);

  const deduplicated = new Map();
  for (const candidate of bestTier) {
    const key = `${normalizeName(candidate.entry.name)}|${candidate.level}`;
    if (!deduplicated.has(key)) deduplicated.set(key, candidate);
  }

  const pool = [...deduplicated.values()];
  if (!pool.length) return null;

  const weighted = pool.map(candidate => ({
    candidate,
    weight: Math.max(1, 10 - candidate.level)
  }));
  const totalWeight = weighted.reduce((sum, result) => sum + result.weight, 0);
  let roll = Math.random() * totalWeight;
  let selected = weighted.at(-1)?.candidate ?? null;

  for (const result of weighted) {
    roll -= result.weight;
    if (roll <= 0) {
      selected = result.candidate;
      break;
    }
  }

  return selected ? selected.pack.getDocument(selected.entry._id) : null;
}

async function generateSpellScroll(
  actor,
  cr,
  context = null,
  mode = "known"
) {
  let spells = getActorSpells(actor, cr);
  if (mode === "random") {
    const maximumLevel = getCasterMaximumSpellLevel(actor);
    const randomSpell = await getRandomSystemSpell(maximumLevel);
    spells = randomSpell ? [randomSpell] : [];
  }

  /*
   * A creature without spells does not qualify.
   * Creatures such as Death Cultists, Mages, and Priests may qualify.
   */
  if (!spells.length) {
    return null;
  }

  if (!chance(15, context)) {
    return null;
  }

  /*
   * Favor lower-level spells:
   * Build a weighted list favoring lower-level spells.
   */
  const weighted = [];

  for (const spell of spells) {
    const level = Math.max(
      1,
      Number(spell.system?.level ?? 1)
    );

    const weight =
      Math.max(1, 10 - level);

    for (
      let i = 0;
      i < weight;
      i++
    ) {
      weighted.push(spell);
    }
  }

  const selected =
    weighted[
      randomInt(0, weighted.length - 1)
    ];

  const scrollData =
    await convertSpellToScroll(selected);

  if (!scrollData) {
    return null;
  }

  return {
    item: scrollData,
    quantity: 1,
    source: `scroll:${selected.name}`
  };
}

// ============================================================
// ITEM PILE
// ============================================================

async function resolvePileToken(result) {
  if (!result) return null;

  if (typeof result === "string") {
    return fromUuid(result);
  }

  if (
    result.documentName === "Token"
  ) {
    return result;
  }

  if (
    result.document?.documentName ===
    "Token"
  ) {
    return result.document;
  }

  const uuid =
    result.tokenUuid ??
    result.uuid ??
    result.token?.uuid ??
    null;

  if (uuid) {
    return fromUuid(uuid);
  }

  return result;
}

async function createEmptyPile(token, { placeBelow = false, lootIcon = getLootIcon(), deleteWhenEmpty = true } = {}) {
  const api =
    game.itempiles.API;

  const flags = {
    [MODULE_ID]: {
      sourceTokenId: token.id,
      sourceActorId:
        token.actor?.id ?? null,
      sourceName: token.name,
      itemPileRole: "loot"
    }
  };

  const gridSize = Number(canvas?.grid?.size ?? canvas?.scene?.grid?.size ?? 100) || 100;
  const tokenHeight = Number(token.document.height ?? 1) || 1;
  const pilePosition = {
    x: token.document.x,
    y: placeBelow
      ? token.document.y + (tokenHeight * gridSize)
      : token.document.y
  };

  const result =
    await api.createItemPile({
      sceneId: canvas.scene.id,

      position: pilePosition,

      actorOverrides: {
        name: format("EASYLOOT.Pile.Name", { name: token.name }),
        img: lootIcon,
        prototypeToken: {
          name: format("EASYLOOT.Pile.Name", { name: token.name }),
          texture: {
            src: lootIcon,
            scaleX: 1,
            scaleY: 1
          },
          width: 0.6,
          height: 0.6
        },
        flags,
        system: {
          attributes: {
            hp: {
              value: 1,
              max: 1,
              temp: 0,
              tempmax: 0
            }
          }
        }
      },

      tokenOverrides: {
        name: format("EASYLOOT.Pile.Name", { name: token.name }),

        texture: {
          src: lootIcon,
          scaleX: 1,
          scaleY: 1
        },

        width: 0.6,
        height: 0.6,

        elevation:
          token.document.elevation ?? 0,

        disposition:
          CONST.TOKEN_DISPOSITIONS.NEUTRAL,

        displayName:
          CONST.TOKEN_DISPLAY_MODES.HOVER,

        actorLink: false,
        flags
      },

      itemPileFlags: {
        enabled: true,
        type: "pile",
        deleteWhenEmpty: Boolean(deleteWhenEmpty),
        displayOne: false,
        displayItemTypes: false,
        canStackItems: true,
        shareItemsEnabled: false,
        shareCurrenciesEnabled: false,
        takeAllEnabled: true,
        splitAllEnabled: false
      }
    });

  return resolvePileToken(result);
}


function hasNonGmOwner(actor) {
  if (!actor) return false;
  if (actor.hasPlayerOwner === true) return true;

  const ownership = actor.ownership ?? {};
  const ownerLevel = CONST.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
  return Object.entries(ownership).some(([userId, level]) => {
    if (userId === "default" || Number(level) < ownerLevel) return false;
    const user = game.users?.get(userId);
    return Boolean(user && !user.isGM);
  });
}

function isProtectedPlayerToken(token) {
  const actor = token?.actor;
  if (!actor) return false;
  return actor.type === "character" || hasNonGmOwner(actor);
}

function easyLootPileMetadata(sourceToken, { generated = true } = {}) {
  return {
    sourceTokenId: sourceToken?.id ?? null,
    sourceActorId: sourceToken?.actor?.id ?? null,
    sourceName: sourceToken?.name ?? null,
    itemPileRole: "loot",
    generated: Boolean(generated)
  };
}

async function markEasyLootPile(pile, sourceToken, options = {}) {
  const tokenDocument = getPileTokenDocument(pile);
  const actor = getPileActor(pile);
  const metadata = easyLootPileMetadata(sourceToken, options);

  if (tokenDocument?.setFlag) {
    for (const [key, value] of Object.entries(metadata)) {
      await tokenDocument.setFlag(MODULE_ID, key, value);
    }
  }

  if (actor?.setFlag) {
    for (const [key, value] of Object.entries(metadata)) {
      try {
        await actor.setFlag(MODULE_ID, key, value);
      } catch (error) {
        console.debug(`EasyLoot | Could not mirror ${key} flag to the pile actor.`, error);
      }
    }
  }

  return pile;
}

function getPileActor(pile) {
  return (
    pile?.actor ??
    pile?.document?.actor ??
    pile?.object?.actor ??
    null
  );
}

function getPileTokenDocument(pile) {
  if (pile?.documentName === "Token") return pile;
  if (pile?.document?.documentName === "Token") return pile.document;
  if (pile?.object?.document?.documentName === "Token") return pile.object.document;
  if (pile?.token?.documentName === "Token") return pile.token;
  return null;
}

async function enforcePileAppearance(pile, lootIcon = getLootIcon()) {
  const pileDocument = getPileTokenDocument(pile);
  const pileActor = getPileActor(pile);
  const pileName = pileDocument?.name ?? pileActor?.name ?? "Loot";

  const actorUpdate = {
    img: lootIcon,
    "prototypeToken.name": pileName,
    "prototypeToken.texture.src": lootIcon,
    "prototypeToken.texture.scaleX": 1,
    "prototypeToken.texture.scaleY": 1,
    "prototypeToken.width": 0.6,
    "prototypeToken.height": 0.6,
    "system.attributes.hp.value": 1,
    "system.attributes.hp.max": 1,
    "system.attributes.hp.temp": 0,
    "system.attributes.hp.tempmax": 0
  };

  const tokenUpdate = {
    name: pileName,
    "texture.src": lootIcon,
    "texture.scaleX": 1,
    "texture.scaleY": 1,
    width: 0.6,
    height: 0.6
  };

  if (pileActor?.update) {
    try {
      await pileActor.update(actorUpdate);
    } catch {
    }
  }

  if (pileDocument?.update) {
    await pileDocument.update(tokenUpdate);
  }

  await new Promise(resolve => requestAnimationFrame(resolve));
  const liveDocument = pileDocument?.id
    ? canvas?.tokens?.get(pileDocument.id)?.document ?? pileDocument
    : pileDocument;

  if (liveDocument?.update && liveDocument.texture?.src !== lootIcon) {
    await liveDocument.update(tokenUpdate);
  }
}

/*
 * Item Piles must not inherit Prone, Dead, overlays, or other combat visuals.
 */
async function cleanPileState(pile) {
  const pileDocument =
    pile?.documentName === "Token"
      ? pile
      : pile?.document?.documentName === "Token"
        ? pile.document
        : pile?.object?.document ?? null;

  const pileActor = getPileActor(pile);

  if (pileActor?.effects?.size) {
    await pileActor.deleteEmbeddedDocuments(
      "ActiveEffect",
      [...pileActor.effects].map(effect => effect.id)
    );
  }

  if (pileDocument?.update) {
    await pileDocument.update({
      effects: [],
      overlayEffect: null
    });
  }

  const combatant =
    pileDocument?.combatant ??
    canvas.tokens?.get(pileDocument?.id)?.combatant ??
    null;

  if (combatant) {
    await combatant.delete();
  }
}

function prepareItemPilePayload(entries) {
  const prepared = entries.map(entry => ({
    entry,
    item: foundry.utils.deepClone(entry.item),
    temporaryId: foundry.utils.randomID()
  }));

  /*
   * Item Piles remaps valid incoming IDs to final embedded Item IDs and knows
   * how to transform dnd5e container references. EasyLoot therefore gives the
   * whole batch unique temporary IDs and reconstructs any Actor inventory
   * hierarchy before handing it off. This avoids orphaned system.container
   * references when source Item IDs were stripped during cloning.
   */
  const sourceToTemporary = new Map();
  for (const record of prepared) {
    const sourceId = String(record.entry.sourceItemId ?? "").trim();
    if (sourceId && !sourceToTemporary.has(sourceId)) {
      sourceToTemporary.set(sourceId, record.temporaryId);
    }
    record.item._id = record.temporaryId;
  }

  for (const record of prepared) {
    const originalContainer = String(record.entry.sourceContainerId ?? "").trim();
    const mappedContainer = originalContainer
      ? sourceToTemporary.get(originalContainer) ?? ""
      : "";

    if (foundry.utils.hasProperty(record.item, "system.container") || originalContainer) {
      foundry.utils.setProperty(record.item, "system.container", mappedContainer);
    }
  }

  return prepared.map(({ entry, item }) => ({
    item,
    quantity: Math.max(1, Number(entry.quantity) || 1)
  }));
}

async function addItemsToPile(
  pile,
  entries
) {
  if (!entries.length) return [];

  const payload = prepareItemPilePayload(entries);
  return game.itempiles.API.addItems(pile, payload);
}

async function addCoinsToPile(
  pile,
  coins
) {
  const currencyString = ["pp", "gp", "ep", "sp", "cp"]
    .filter(key => Number(coins[key]) > 0)
    .map(key => `${Math.max(0, Math.floor(Number(coins[key])))}${key}`)
    .join(" ");

  if (!currencyString) return;

  await game.itempiles.API.addCurrencies(
    pile,
    currencyString
  );
}

// ============================================================
// PERSISTENT CONFIGURATION
// ============================================================

function getSavedConfiguration() {
  try {
    const saved = game.settings.get(MODULE_ID, "lootConfiguration");
    return normalizeRunOptions(saved ?? DEFAULT_RUN_OPTIONS);
  } catch (_error) {
    return normalizeRunOptions(DEFAULT_RUN_OPTIONS);
  }
}

async function saveConfiguration(options) {
  const normalized = normalizeRunOptions(options);
  await game.settings.set(MODULE_ID, "lootConfiguration", normalized);

  ui.notifications.info(`
    <div style="display:flex;align-items:center;gap:10px">
      <img src="${escapeAttribute(normalized.lootIcon)}" width="36" height="36" style="border:0;object-fit:contain">
      <div><strong>EasyLoot</strong><br>${localize("EASYLOOT.Notifications.ConfigurationSaved")}</div>
    </div>
  `);

  await ensureWorldMacros();

  Hooks.callAll("easyLootConfigurationSaved", normalized);
  // Legacy event retained for integrations created before the EasyLoot rename.
  Hooks.callAll("autoLootConfigurationSaved", normalized);
  return normalized;
}

// ============================================================
// EXECUTION AND PUBLIC API
// ============================================================

function resolveRequestedTokens(tokens = null) {
  if (!tokens) return [...(canvas?.tokens?.controlled ?? [])];

  const requested = Array.isArray(tokens) ? tokens : [tokens];

  return requested
    .map(token => {
      if (!token) return null;
      if (token.actor && token.document) return token;
      if (token.object?.actor && token.documentName === "Token") return token.object;
      if (typeof token === "string") return canvas?.tokens?.get(token) ?? null;
      if (token.id) return canvas?.tokens?.get(token.id) ?? token.object ?? null;
      return null;
    })
    .filter(Boolean);
}

function normalizeRunOptions(options = {}) {
  return {
    currencies: normalizeCurrencySelection(options.currencies ?? DEFAULT_RUN_OPTIONS.currencies),
    primaryCurrency: normalizePrimaryCurrency(options.primaryCurrency ?? DEFAULT_RUN_OPTIONS.primaryCurrency),
    wealthLevel: normalizeWealthLevel(options.wealthLevel ?? DEFAULT_RUN_OPTIONS.wealthLevel),
    valuables: {
      gems: options.valuables?.gems ?? DEFAULT_RUN_OPTIONS.valuables.gems,
      rings: options.valuables?.rings ?? DEFAULT_RUN_OPTIONS.valuables.rings,
      necklaces: options.valuables?.necklaces ?? DEFAULT_RUN_OPTIONS.valuables.necklaces
    },
    itemSelections: {
      gems: { ...(DEFAULT_RUN_OPTIONS.itemSelections.gems ?? {}), ...(options.itemSelections?.gems ?? {}) },
      narrativeItems: { ...DEFAULT_RUN_OPTIONS.itemSelections.narrativeItems, ...(options.itemSelections?.narrativeItems ?? {}) },
      narrativeHooks: { ...DEFAULT_RUN_OPTIONS.itemSelections.narrativeHooks, ...(options.itemSelections?.narrativeHooks ?? {}) },
      rings: { ...DEFAULT_RUN_OPTIONS.itemSelections.rings, ...(options.itemSelections?.rings ?? {}) },
      necklaces: { ...DEFAULT_RUN_OPTIONS.itemSelections.necklaces, ...(options.itemSelections?.necklaces ?? {}) },
      usefulTools: { ...(options.itemSelections?.usefulTools ?? {}) },
      supplies: { ...DEFAULT_RUN_OPTIONS.itemSelections.supplies, ...(options.itemSelections?.supplies ?? {}) },
      miscellaneous: { ...(options.itemSelections?.miscellaneous ?? {}) }
    },
    narrativeItems: options.narrativeItems ?? DEFAULT_RUN_OPTIONS.narrativeItems,
    narrativeHooks: options.narrativeHooks ?? DEFAULT_RUN_OPTIONS.narrativeHooks,
    healingPotions: options.healingPotions ?? DEFAULT_RUN_OPTIONS.healingPotions,
    spellScrolls: options.spellScrolls ?? DEFAULT_RUN_OPTIONS.spellScrolls,
    spellScrollMode: ["known", "random"].includes(options.spellScrollMode) ? options.spellScrollMode : DEFAULT_RUN_OPTIONS.spellScrollMode,
    usefulTools: options.usefulTools ?? DEFAULT_RUN_OPTIONS.usefulTools,
    supplies: options.supplies ?? DEFAULT_RUN_OPTIONS.supplies,
    miscellaneous: options.miscellaneous ?? DEFAULT_RUN_OPTIONS.miscellaneous,
    carryingItems: options.carryingItems ?? DEFAULT_RUN_OPTIONS.carryingItems,
    automaticLootMode: ["off", "death", "combat-end"].includes(options.automaticLootMode)
      ? options.automaticLootMode
      : options.automaticLootOnDeath === true
        ? "death"
        : DEFAULT_RUN_OPTIONS.automaticLootMode,
    deleteTokens: options.deleteTokens ?? DEFAULT_RUN_OPTIONS.deleteTokens,
    lootIcon: normalizeLootIcon(options.lootIcon ?? DEFAULT_RUN_OPTIONS.lootIcon)
  };
}

function readItemSelection(root, category) {
  return Object.fromEntries(
    [...(root?.querySelectorAll?.(`[data-item-category="${category}"]`) ?? [])]
      .map(input => [input.dataset.itemId, Boolean(input.checked)])
  );
}

const GEM_ICON_BY_KEY = Object.freeze({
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

const VALUABLE_ICON_PATHS = Object.freeze({
  plainCopperBand: "icons/equipment/finger/ring-band-copper.webp",
  engravedSilverRing: "icons/equipment/finger/ring-band-engraved-scrolls-silver.webp",
  tealInlaySignetRing: "icons/equipment/finger/ring-band-engraved-silver-teal.webp",
  blueCabochonRing: "icons/equipment/finger/ring-cabochon-copper-blue.webp",
  orangeGemRing: "icons/equipment/finger/ring-cabochon-engraved-gold-orange.webp",
  greenNotchedRing: "icons/equipment/finger/ring-cabochon-notched-gold-green.webp",
  purpleFacetedRing: "icons/equipment/finger/ring-faceted-gold-purple.webp",
  wingedSapphireRing: "icons/equipment/finger/ring-winged-gold-blue.webp",
  bronzeHookNecklace: "icons/equipment/neck/necklace-hook-brown.webp",
  carvedStoneAmulet: "icons/equipment/neck/amulet-carved-stone-purple.webp",
  spiralStoneAmulet: "icons/equipment/neck/amulet-carved-stone-spiral-blue.webp",
  geometricEnamelAmulet: "icons/equipment/neck/amulet-geometric-blue-yellow.webp",
  bronzeBlueGemPendant: "icons/equipment/neck/pendant-bronze-gem-blue.webp",
  blueFacetedPendant: "icons/equipment/neck/pendant-faceted-blue.webp",
  greenFacetedPendant: "icons/equipment/neck/pendant-faceted-green.webp",
  redFacetedPendant: "icons/equipment/neck/pendant-faceted-red.webp"
});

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

const UTILITY_ICON_MAP = Object.freeze({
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

function utilityRuleId(rule, index) {
  const source = rule.aliases?.[0] ?? rule.choices?.[0]?.[0] ?? `utility-${index}`;
  return normalizeName(source).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
  if (!result) return;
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

    if (!result) return null;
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

async function generateLoot({
  tokens = null,
  forceAllDrops = false,
  deleteTokens,
  currencies,
  primaryCurrency,
  wealthLevel,
  valuables,
  itemSelections,
  narrativeItems,
  narrativeHooks,
  healingPotions,
  spellScrolls,
  spellScrollMode,
  usefulTools,
  supplies,
  miscellaneous,
  carryingItems,
  lootIcon
} = {}) {
  if (!game.user.isGM) {
    ui.notifications.error(localize("EASYLOOT.Errors.GMOnly"));
    return { successCount: 0, failureCount: 0, cancelled: true };
  }

  const selectedTokens = resolveRequestedTokens(tokens);
  const savedConfiguration = getSavedConfiguration();
  const runOptions = normalizeRunOptions({
    currencies: currencies ?? savedConfiguration.currencies,
    primaryCurrency: primaryCurrency ?? savedConfiguration.primaryCurrency,
    wealthLevel: wealthLevel ?? savedConfiguration.wealthLevel,
    valuables: valuables ?? savedConfiguration.valuables,
    itemSelections: itemSelections ?? savedConfiguration.itemSelections,
    narrativeItems: narrativeItems ?? savedConfiguration.narrativeItems,
    narrativeHooks: narrativeHooks ?? savedConfiguration.narrativeHooks,
    healingPotions: healingPotions ?? savedConfiguration.healingPotions,
    spellScrolls: spellScrolls ?? savedConfiguration.spellScrolls,
    spellScrollMode: spellScrollMode ?? savedConfiguration.spellScrollMode,
    usefulTools: usefulTools ?? savedConfiguration.usefulTools,
    supplies: supplies ?? savedConfiguration.supplies,
    miscellaneous: miscellaneous ?? savedConfiguration.miscellaneous,
    carryingItems: carryingItems ?? savedConfiguration.carryingItems,
    deleteTokens: deleteTokens ?? savedConfiguration.deleteTokens,
    lootIcon: lootIcon ?? savedConfiguration.lootIcon
  });
  const shouldDeleteTokens = runOptions.deleteTokens;

  if (!selectedTokens.length) {
    ui.notifications.warn(localize("EASYLOOT.Errors.SelectToken"));
    return { successCount: 0, failureCount: 0, cancelled: true };
  }

  const missingDependencies = [
    ["item-piles", "Item Piles"],
    ["itempilesdnd5e", "Item Piles: D&D 5e"]
  ].filter(([id]) => !game.modules.get(id)?.active);

  if (missingDependencies.length) {
    const names = missingDependencies.map(([, name]) => name).join(" and ");
    ui.notifications.error(format("EASYLOOT.Errors.MissingDependencies", { names }));
    return { successCount: 0, failureCount: selectedTokens.length, cancelled: true };
  }

  const itemPilesApi = game.itempiles?.API;

  if (!itemPilesApi?.createItemPile || !itemPilesApi?.addItems || !itemPilesApi?.addCurrencies) {
    ui.notifications.error(localize("EASYLOOT.Errors.ItemPilesApiMissing"));
    return { successCount: 0, failureCount: selectedTokens.length, cancelled: true };
  }

  const runContext = Object.freeze({
    forceAllDrops: Boolean(forceAllDrops),
    wealthLevel: runOptions.wealthLevel
  });

  try {
    await Promise.all([
      preloadCommonLootItems(),
      preloadVisualIcons()
    ]);
  } catch (error) {
    console.error("EasyLoot | Failed to preload required data.", error);
    ui.notifications.error(localize("EASYLOOT.Errors.PreloadFailed"));
    return {
      successCount: 0,
      failureCount: selectedTokens.length,
      cancelled: true,
      forceAllDrops: Boolean(forceAllDrops),
      deletedTokens: false
    };
  }

  let successCount = 0;
  let failureCount = 0;
  let skippedCount = 0;

  for (const token of selectedTokens) {
    let pile = null;

    try {
      const actor = token.actor;

      if (!actor) {
        throw new Error(
          "The token has no Actor."
        );
      }

      if (isProtectedPlayerToken(token)) {
        skippedCount++;
        ui.notifications.warn(format("EASYLOOT.Notifications.PlayerProtected", { name: token.name }));
        continue;
      }

      const cr =
        normalizeCR(
          actor.system?.details?.cr
        );

      const creatureType =
        getCreatureType(actor);

      const lootIdentity = getLootIdentity(actor, creatureType);
      const intelligentElemental = ["djinni", "efreeti", "dao", "marid"].some(family => lootIdentity.families.has(family));
      if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !(creatureType === "elemental" && intelligentElemental)) {
        skippedCount++;
        ui.notifications.info(format("EASYLOOT.Notifications.CreatureTypeSkipped", { name: token.name }));
        if (shouldDeleteTokens) await token.document.delete();
        continue;
      }

      if (lootIdentity.modifiers.has("incorporeal")) {
        skippedCount++;
        ui.notifications.info(format("EASYLOOT.Notifications.IncorporealSkipped", { name: token.name }));
        if (shouldDeleteTokens) await token.document.delete();
        continue;
      }

      const crLootMultiplier = 1 + Math.min(Math.max(cr, 0), 20) * 0.02;
      const lootContext = Object.freeze({ ...runContext, crLootMultiplier, lootIdentity });

      const gear = runOptions.carryingItems
        ? await getNpcGear(actor)
        : [];

      const generatedLootAllowed = !lootIdentity.modifiers.has("mindless") || lootIdentity.modifiers.has("funerary");

      const gems = generatedLootAllowed && runOptions.valuables.gems
        ? generateGems(actor, cr, creatureType, lootContext, runOptions.itemSelections.gems)
        : [];

      const valuables = generatedLootAllowed
        ? generateValuables(actor, creatureType, runOptions.valuables, lootContext, runOptions.itemSelections)
        : [];

      const narrativeLoot = generatedLootAllowed && (runOptions.narrativeItems || runOptions.narrativeHooks)
        ? generateNarrativeLoot(actor, creatureType, runOptions, lootContext)
        : [];

      /*
       * These lookups are independent after carried gear has been resolved.
       * Running them together reduces compendium wait time for large selections.
       */
      const [potion, supplies, scroll] = await Promise.all([
        generatedLootAllowed && runOptions.healingPotions
          ? generatePotion(cr, creatureType, lootContext)
          : null,
        generatedLootAllowed && runOptions.supplies
          ? generateSupplies(actor, cr, creatureType, gear, lootContext, runOptions.itemSelections)
          : [],
        generatedLootAllowed && runOptions.spellScrolls
          ? generateSpellScroll(actor, cr, lootContext, runOptions.spellScrollMode)
          : null
      ]);

      const utilityItems = generatedLootAllowed
        ? await generateUtilityItems(
          actor,
          creatureType,
          [
            ...gear,
            ...supplies
          ],
          {
            usefulTools: runOptions.usefulTools,
            miscellaneous: runOptions.miscellaneous,
            itemSelections: { ...runOptions.itemSelections, __suppliesEnabled: runOptions.supplies }
          },
          lootContext
        )
        : [];

      const coins = generatedLootAllowed
        ? generateCoins(cr, creatureType, runOptions.currencies, runOptions.primaryCurrency, lootContext)
        : Object.fromEntries(Object.keys(CURRENCY_VALUES_CP).map(key => [key, 0]));

      const entries = [
        ...gear,
        ...gems,
        ...valuables,
        ...narrativeLoot,
        ...(potion ? [potion] : []),
        ...supplies,
        ...utilityItems,
        ...(scroll ? [scroll] : [])
      ];


      const generatedEmpty =
        entries.length === 0 &&
        Object.values(coins).every(value => value === 0);

      /*
       * Eligible creatures always leave a searchable pile, even when this
       * particular roll produced no items or currency. Empty piles must not
       * use Item Piles' deleteWhenEmpty behavior or they can disappear as
       * soon as they are created. Explicit no-loot creature types are still
       * skipped earlier in the workflow.
       */
      pile = await createEmptyPile(token, {
        placeBelow: !shouldDeleteTokens,
        lootIcon: runOptions.lootIcon,
        deleteWhenEmpty: !generatedEmpty
      });
      if (!pile) throw new Error("The Item Pile could not be created.");
      await cleanPileState(pile);
      await addItemsToPile(pile, entries);
      await addCoinsToPile(pile, coins);
      await enforcePileAppearance(pile, runOptions.lootIcon);
      await markEasyLootPile(pile, token, { generated: true });

      if (shouldDeleteTokens) {
        await token.document.delete();
      }

      successCount++;
    } catch (error) {
      failureCount++;

      console.error(
        `EasyLoot | Error processing "${token.name}":`,
        error
      );

      /*
       * Preserve both the source token and any incomplete pile for inspection.
       */
      ui.notifications.error(
        format("EASYLOOT.Errors.TokenFailed", { name: token.name })
      );
    }
  }

  if (successCount) {
    ui.notifications.info(
      format("EASYLOOT.Notifications.PilesCreated", { count: successCount })
    );
  }

  if (failureCount) {
    ui.notifications.warn(
      format("EASYLOOT.Notifications.TokensPreserved", { count: failureCount })
    );
  }


  return {
    successCount,
    failureCount,
    skippedCount,
    cancelled: false,
    forceAllDrops: Boolean(forceAllDrops),
    deletedTokens: Boolean(shouldDeleteTokens)
  };
}


async function ensureWorldMacros() {
  if (!game.user.isGM) return;

  const definitions = [
    {
      key: "generate",
      name: "EasyLoot",
      img: getLootIcon(),
      command: "await game.easyLoot.generate();"
    },
    {
      key: "test-drops",
      legacyKeys: ["all-possible-loot-preview"],
      name: localize("EASYLOOT.Macros.TestAllDrops"),
      img: "icons/tools/scribal/magnifying-glass.webp",
      command: "await game.easyLoot.testDrops({ deleteTokens: false });"
    }
  ];

  for (const definition of definitions) {
    const acceptedKeys = [definition.key, ...(definition.legacyKeys ?? [])];
    const existing = game.macros.find(macro =>
      acceptedKeys.includes(macro.getFlag(MODULE_ID, "managedMacro"))
    );

    const data = {
      name: definition.name,
      type: "script",
      scope: "global",
      img: definition.img,
      command: definition.command,
      flags: {
        [MODULE_ID]: {
          managedMacro: definition.key
        }
      }
    };

    if (existing) {
      const needsUpdate =
        existing.name !== data.name ||
        existing.type !== data.type ||
        existing.scope !== data.scope ||
        existing.img !== data.img ||
        existing.command !== data.command;

      if (needsUpdate) await existing.update(data);
      continue;
    }

    await Macro.create(data);
  }
}


// ============================================================
// AUTOMATIC LOOT ON DEATH
// ============================================================

const automaticDeathHpCache = new Map();
const automaticDeathProcessing = new Set();
const combatEndSnapshots = new Map();

function actorHpValue(actor) {
  const value = Number(actor?.system?.attributes?.hp?.value);
  return Number.isFinite(value) ? value : null;
}

function updateTouchesHpValue(changes) {
  if (!changes || typeof changes !== "object") return false;
  return foundry.utils.hasProperty(changes, "system.attributes.hp.value");
}

function isAutomaticLootExecutor() {
  if (!game.user?.isGM) return false;

  const activeGm = game.users?.activeGM;
  if (activeGm) return activeGm.id === game.user.id;

  const activeGms = [...(game.users ?? [])]
    .filter(user => user?.active && user?.isGM)
    .sort((left, right) => String(left.id).localeCompare(String(right.id)));

  return activeGms[0]?.id === game.user.id;
}

function rememberAutomaticLootActorHp(actor) {
  if (!actor?.uuid) return;
  const hp = actorHpValue(actor);
  if (hp === null) return;
  automaticDeathHpCache.set(actor.uuid, hp);
}

function refreshAutomaticLootHpCache() {
  if (!canvas?.ready) return;
  for (const token of canvas.tokens?.placeables ?? []) {
    rememberAutomaticLootActorHp(token?.actor);
  }
}

function getCanvasTokensForActor(actor) {
  if (!actor || !canvas?.ready) return [];

  const syntheticTokenDocument = actor.token;
  if (syntheticTokenDocument?.object) return [syntheticTokenDocument.object];

  return [...(canvas.tokens?.placeables ?? [])]
    .filter(token => token?.actor?.id === actor.id);
}

async function processAutomaticLootDeath(actor, previousHp) {
  if (!isAutomaticLootExecutor()) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "death") return;

  const currentHp = actorHpValue(actor);
  if (previousHp === null || currentHp === null) return;
  if (!(previousHp > 0 && currentHp <= 0)) return;

  const candidates = getCanvasTokensForActor(actor);
  if (!candidates.length) return;

  // Linked Actors can back multiple scene tokens. A single HP change may therefore
  // represent more than one token, so automatic generation stays conservative.
  if (candidates.some(token => token?.document?.actorLink)) {
    console.warn(
      `EasyLoot | Automatic loot skipped for linked Actor "${actor.name}". ` +
      "Use manual generation for linked tokens."
    );
    return;
  }

  for (const token of candidates) {
    if (!token?.document?.uuid) continue;

    const key = token.document.uuid;
    if (automaticDeathProcessing.has(key)) continue;
    if (isProtectedPlayerToken(token)) continue;

    automaticDeathProcessing.add(key);
    try {
      await generateLoot({ tokens: [token] });
    } catch (error) {
      console.error(`EasyLoot | Automatic loot failed for "${token.name}".`, error);
    } finally {
      automaticDeathProcessing.delete(key);
    }
  }
}

Hooks.on("updateActor", (actor, changes) => {
  if (!updateTouchesHpValue(changes)) return;

  const previousHp = automaticDeathHpCache.get(actor.uuid);
  rememberAutomaticLootActorHp(actor);
  if (previousHp === undefined) return;

  void processAutomaticLootDeath(actor, previousHp);
});

function snapshotCombatEndCandidates(combat) {
  if (!combat?.id || !isAutomaticLootExecutor()) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "combat-end") return;

  const tokens = [];
  for (const combatant of combat.combatants ?? []) {
    const tokenDocument = combatant?.token;
    const token = tokenDocument?.object ?? canvas.tokens?.get(tokenDocument?.id ?? combatant?.tokenId);
    if (!token?.actor || !token?.document?.uuid) continue;
    tokens.push(token);
  }

  combatEndSnapshots.set(combat.id, tokens);
}

async function processCombatEndLoot(combat) {
  if (!combat?.id || !isAutomaticLootExecutor()) return;

  const candidates = combatEndSnapshots.get(combat.id) ?? [];
  combatEndSnapshots.delete(combat.id);
  if (!candidates.length) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "combat-end") return;

  for (const token of candidates) {
    const actor = token?.actor;
    const document = token?.document;
    if (!actor || !document?.uuid) continue;
    if (isProtectedPlayerToken(token)) continue;

    // Linked Actors can represent more than one token. Keep automatic generation
    // conservative and require manual generation for these cases.
    if (document.actorLink) {
      console.warn(
        `EasyLoot | End-of-combat loot skipped for linked Actor "${actor.name}". ` +
        "Use manual generation for linked tokens."
      );
      continue;
    }

    if ((actorHpValue(actor) ?? 1) > 0) continue;

    const key = document.uuid;
    if (automaticDeathProcessing.has(key)) continue;

    automaticDeathProcessing.add(key);
    try {
      await generateLoot({ tokens: [token] });
    } catch (error) {
      console.error(`EasyLoot | End-of-combat loot failed for "${token.name}".`, error);
    } finally {
      automaticDeathProcessing.delete(key);
    }
  }
}

Hooks.on("preDeleteCombat", combat => {
  snapshotCombatEndCandidates(combat);
});

Hooks.on("deleteCombat", combat => {
  void processCombatEndLoot(combat);
});

Hooks.on("createToken", tokenDocument => {
  rememberAutomaticLootActorHp(tokenDocument?.actor);
});

Hooks.on("canvasReady", refreshAutomaticLootHpCache);

const EasyLootSettingsMenuBase = globalThis.FormApplication ?? foundry?.applications?.api?.ApplicationV2;

class EasyLootSettingsMenu extends EasyLootSettingsMenuBase {
  render(_force = false, _options = {}) {
    void openConfiguration();
    return this;
  }
}

Hooks.once("init", () => {
  game.settings.registerMenu(MODULE_ID, "configurationMenu", {
    name: localize("EASYLOOT.Config.WindowTitle"),
    label: localize("EASYLOOT.Config.WindowTitle"),
    hint: localize("EASYLOOT.Settings.ConfigurationHint"),
    icon: "fas fa-sack-dollar",
    type: EasyLootSettingsMenu,
    restricted: true
  });

  game.settings.register(MODULE_ID, "lootConfiguration", {
    name: localize("EASYLOOT.Config.WindowTitle"),
    hint: localize("EASYLOOT.Settings.ConfigurationHint"),
    scope: "world",
    config: false,
    type: Object,
    default: foundry.utils.deepClone(DEFAULT_RUN_OPTIONS)
  });
});

function handleWorldItemCacheInvalidation(item) {
  if (!item?.parent) clearItemLookupCaches();
}

Hooks.on("createItem", handleWorldItemCacheInvalidation);
Hooks.on("updateItem", handleWorldItemCacheInvalidation);
Hooks.on("deleteItem", handleWorldItemCacheInvalidation);
Hooks.on("createCompendium", clearItemLookupCaches);
Hooks.on("deleteCompendium", clearItemLookupCaches);

Hooks.once("ready", async () => {
  if (game.user?.isGM) {
    try {
      const rawConfiguration = game.settings.get(MODULE_ID, "lootConfiguration") ?? {};
      const needsMigration =
        Object.prototype.hasOwnProperty.call(rawConfiguration, "lootRepresentation") ||
        Object.prototype.hasOwnProperty.call(rawConfiguration, "automaticLootOnDeath") ||
        !["off", "death", "combat-end"].includes(rawConfiguration.automaticLootMode);

      if (needsMigration) {
        await game.settings.set(
          MODULE_ID,
          "lootConfiguration",
          normalizeRunOptions(rawConfiguration)
        );
      }
    } catch (error) {
      console.warn("EasyLoot | Could not migrate legacy loot configuration.", error);
    }
  }

  refreshAutomaticLootHpCache();

  const api = Object.freeze({
    generate: generateLoot,
    generateLoot,
    configureAndGenerate,
    openConfiguration,
    openConfig: openConfiguration,
    configure: openConfiguration,
    getConfiguration: getSavedConfiguration,
    saveConfiguration,
    getLootIdentity: actor => { const identity = getLootIdentity(actor, getCreatureType(actor)); return { profiles: [...identity.profiles], profileWeights: Object.fromEntries(identity.profileWeights), modifiers: [...identity.modifiers], families: [...identity.families], subtype: identity.subtype }; },
    getItemCatalog: () => foundry.utils.deepClone({ narrativeItems: NARRATIVE_ITEM_CATALOG, narrativeHooks: NARRATIVE_HOOK_CATALOG, gems: getGemCatalog(), rings: tableCatalog(RING_TABLE, "ring"), necklaces: tableCatalog(NECKLACE_TABLE, "necklace"), usefulTools: getUtilityCatalog("tools"), supplies: getSupplyCatalog(), miscellaneous: getUtilityCatalog("miscellaneous") }),
    testDrops: (options = {}) => generateLoot({
      ...options,
      forceAllDrops: true,
      deleteTokens: options.deleteTokens ?? false
    }),
    ensureWorldMacros,
    version: "1.0.4"
  });

  game.easyLoot = api;
  // Backward-compatible alias for worlds/macros created before the EasyLoot rename.
  game.autoLoot = api;

  const module = game.modules.get(MODULE_ID);
  if (module) module.api = api;

  try {
    await ensureWorldMacros();
  } catch (error) {
    console.error("EasyLoot | Could not create the world macros.", error);
    ui.notifications.warn(localize("EASYLOOT.Errors.MacroCreationFailed"));
  }

  Hooks.callAll("easyLootReady", api);
  Hooks.callAll("autoLootReady", api);
});
