export const MODULE_ID = "easy-loot";

export const DEFAULT_LOOT_ICON = "modules/easy-loot/assets/EasyLoot.png";

export const CURRENCY_VALUES_CP = Object.freeze({
  cp: 1,
  sp: 10,
  ep: 50,
  gp: 100,
  pp: 1000
});

export const WEALTH_LEVEL_MULTIPLIERS = Object.freeze({
  veryLow: 0.50,
  low: 0.75,
  normal: 1.00,
  high: 1.25,
  veryHigh: 1.50
});

export const WEALTH_VALUE_BIASES = Object.freeze({
  veryLow: -1.50,
  low: -0.75,
  normal: 0,
  high: 0.75,
  veryHigh: 1.50
});

export const DEFAULT_RUN_OPTIONS = Object.freeze({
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
  deleteTokens: false,
  lootIcon: DEFAULT_LOOT_ICON
});


