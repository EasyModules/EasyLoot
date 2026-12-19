export const RING_TABLE = [
  { id: "plainCopperBand", nameKey: "EASYLOOT.Items.PlainCopperBand", value: 2, weight: 28, profiles: ["commoner", "criminal", "traveler", "tribal", "artisan"] },
  { id: "engravedSilverRing", nameKey: "EASYLOOT.Items.EngravedSilverRing", value: 8, weight: 22, profiles: ["merchant", "religious", "criminal", "arcane", "artisan"], modifiers: ["funerary"] },
  { id: "tealInlaySignetRing", nameKey: "EASYLOOT.Items.TealInlaySignetRing", value: 12, weight: 16, profiles: ["noble", "merchant", "military"], modifiers: ["funerary"] },
  { id: "blueCabochonRing", nameKey: "EASYLOOT.Items.BlueCabochonRing", value: 18, weight: 12, profiles: ["noble", "merchant", "arcane"], modifiers: ["magical", "funerary"] },
  { id: "orangeGemRing", nameKey: "EASYLOOT.Items.OrangeGemRing", value: 25, weight: 9, profiles: ["noble", "merchant"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "greenNotchedRing", nameKey: "EASYLOOT.Items.GreenNotchedRing", value: 35, weight: 6, profiles: ["noble", "arcane", "religious"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "purpleFacetedRing", nameKey: "EASYLOOT.Items.PurpleFacetedRing", value: 60, weight: 4, profiles: ["noble", "arcane"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "wingedSapphireRing", nameKey: "EASYLOOT.Items.WingedSapphireRing", value: 100, weight: 3, profiles: ["noble"], modifiers: ["magical", "hoarder", "funerary", "planar"] }
];

export const NECKLACE_TABLE = [
  { id: "bronzeHookNecklace", nameKey: "EASYLOOT.Items.BronzeHookNecklace", value: 4, weight: 24, profiles: ["commoner", "traveler", "maritime", "criminal"] },
  { id: "carvedStoneAmulet", nameKey: "EASYLOOT.Items.CarvedStoneAmulet", value: 6, weight: 20, profiles: ["tribal", "hunter", "herbalist", "religious"], modifiers: ["funerary"] },
  { id: "spiralStoneAmulet", nameKey: "EASYLOOT.Items.SpiralStoneAmulet", value: 10, weight: 16, profiles: ["religious", "cultist", "tribal", "arcane"], modifiers: ["magical", "funerary"] },
  { id: "geometricEnamelAmulet", nameKey: "EASYLOOT.Items.GeometricEnamelAmulet", value: 15, weight: 13, profiles: ["merchant", "artisan", "noble", "arcane"] },
  { id: "bronzeBlueGemPendant", nameKey: "EASYLOOT.Items.BronzeBlueGemPendant", value: 20, weight: 10, profiles: ["merchant", "noble", "maritime"], modifiers: ["magical", "funerary"] },
  { id: "blueFacetedPendant", nameKey: "EASYLOOT.Items.BlueFacetedPendant", value: 35, weight: 7, profiles: ["noble", "arcane", "maritime"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "greenFacetedPendant", nameKey: "EASYLOOT.Items.GreenFacetedPendant", value: 45, weight: 6, profiles: ["noble", "religious", "herbalist"], modifiers: ["magical", "hoarder", "funerary"] },
  { id: "redFacetedPendant", nameKey: "EASYLOOT.Items.RedFacetedPendant", value: 60, weight: 4, profiles: ["noble", "arcane", "cultist"], modifiers: ["magical", "hoarder", "funerary", "planar"] }
];

export const VALUABLE_CHANCES = {
  humanoid: 5,
  giant: 3,
  fey: 3,
  celestial: 3,
  dragon: 2,
  fiend: 2,
  undead: 2
};

export const VALUABLE_ICON_PATHS = Object.freeze({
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

