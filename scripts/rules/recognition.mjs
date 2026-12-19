// Additive vocabulary; these definitions do not grant loot or change legacy rules.
export const EXTRA_FAMILY_TERMS = Object.freeze({
  human: ["human"], elf: ["elf"], dwarf: ["dwarf"], gnome: ["gnome"], halfling: ["halfling"], tiefling: ["tiefling"], dragonborn: ["dragonborn"],
  demon: ["demon"], fiend: ["fiend"], celestial: ["celestial"], angel: ["angel"], archon: ["archon"], quasit: ["quasit"], lemure: ["lemure"], imp: ["imp"], nightmare: ["nightmare"],
  aboleth: ["aboleth"], slaad: ["slaad"], ghoul: ["ghoul"], ghast: ["ghast"], wraith: ["wraith"], ghost: ["ghost"], specter: ["specter", "spectre"],
  golem: ["golem"], homunculus: ["homunculus"], troll: ["troll"], ogre: ["ogre"], giant: ["giant"], wyrm: ["wyrm"], wyvern: ["wyvern"], elemental: ["elemental"], mephit: ["mephit"], xorn: ["xorn"], azer: ["azer"],
  ooze: ["ooze", "slime"], mimic: ["mimic"], spider: ["spider"], serpent: ["serpent", "snake"], wolf: ["wolf"], bear: ["bear"], hound: ["hound"], bat: ["bat"], rat: ["rat"], shark: ["shark"], crab: ["crab"], scorpion: ["scorpion"], worm: ["worm"],
  centaur: ["centaur"], sprite: ["sprite"], salamander: ["salamander"], gargoyle: ["gargoyle"], minotaur: ["minotaur"], griffon: ["griffon"], owlbear: ["owlbear"], hydra: ["hydra"], medusa: ["medusa"]
});
export const EXTRA_ROLE_TERMS = Object.freeze({
  military: ["reaver", "berserker", "skirmisher", "trooper", "duelist", "guardian"]
});
export const STATUS_TERMS = Object.freeze({
  boss: ["boss"], chief: ["chief", "chieftain"], captain: ["captain"], commander: ["commander"], general: ["general"], warlord: ["warlord"], leader: ["leader"], champion: ["champion"],
  lord: ["lord", "lady"], monarch: ["king", "queen"], prince: ["prince", "princess"], emperor: ["emperor", "empress"], matriarch: ["matriarch"], patriarch: ["patriarch"], noble: ["noble"], overseer: ["overseer"], warden: ["warden"]
});
export const AFFINITY_TERMS = Object.freeze({
  shadow: ["shadow"], blood: ["blood"], bone: ["bone"], fire: ["fire", "flame"], frost: ["frost", "ice"], storm: ["storm"], aquatic: ["sea", "ocean", "river"], forest: ["forest"], underground: ["cave"], mountain: ["mountain"], desert: ["desert"], swamp: ["swamp"],
  void: ["void"], arcane: ["arcane"], divine: ["holy", "divine"], primal: ["primal"], necrotic: ["necrotic"], radiant: ["radiant"], infernal: ["infernal"], abyssal: ["abyssal"], fey: ["fey"], planar: ["planar"], prismatic: ["prismatic"], crystal: ["crystal"], stone: ["stone"], iron: ["iron"], flesh: ["flesh"]
});
export const STATE_TERMS = Object.freeze({
  animated: ["animated"], collective: ["swarm", "horde", "pack", "brood", "clutch", "flock"], summoned: ["conjured", "summoned"], familiar: ["familiar"], steed: ["steed"], thrall: ["thrall"], spawn: ["spawn"], servant: ["servant", "servitor"], spirit: ["spirit"], avatar: ["avatar"], possessed: ["possessed"], spectral: ["spectral", "ghostly"], incorporeal: ["incorporeal"], undead: ["undead"], mechanical: ["clockwork", "construct"], corrupted: ["corrupted"], cursed: ["cursed"], awakened: ["awakened"], mutated: ["mutated"], diseased: ["diseased"], enraged: ["enraged"], feral: ["feral", "wild"]
});
// Ambiguous qualifiers are retained as observations, not assigned a rank or power bonus.
export const QUALIFIER_TERMS = Object.freeze(["tough", "sage", "scholar", "master", "elder", "minor", "lesser", "greater", "great", "young", "juvenile", "adult", "ancient", "hatchling", "wyrmling", "elite", "veteran", "grand", "high", "supreme", "exalted", "arch", "prime", "alpha", "tiny", "small", "large", "huge", "colossal", "massive", "dire"]);
