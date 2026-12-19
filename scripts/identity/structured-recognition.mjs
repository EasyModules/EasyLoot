import { recognizeCreatureVocabulary } from "./recognition.mjs";
import { CLASS_PROFILE_SIGNALS, HABITAT_AFFINITY_SIGNALS, TREASURE_SIGNAL_IDS } from "../rules/structured-recognition.mjs";

export function enrichCreatureRecognition(base, signals = {}, creatureType = "") {
  const dimensions = ["families", "profiles", "modifiers", "ranks", "affinities"];
  const values = Object.fromEntries(dimensions.map(d => [d, new Set(base[d] ?? [])]));
  const evidence = [...(base.evidence ?? [])], observations = [...(base.observations ?? [])], conflicts = [];
  function add(dimension, id, source, value, ruleId, kind = "structured") {
    values[dimension].add(id);
    evidence.push(Object.freeze({ dimension, id, source, value, ruleId, kind }));
  }
  function observe(source, value, reason) { observations.push(Object.freeze({ source, value, reason })); }
  // Tags describe treasure context, not species, occupation or an inventory grant.
  for (const tag of signals.treasure?.tags ?? []) {
    if (!TREASURE_SIGNAL_IDS.includes(tag)) { observe(signals.treasure.source, tag, "unmapped-treasure-tag"); continue; }
    add("modifiers", "treasure-" + tag, signals.treasure.source, tag, "treasure." + tag);
    if (tag === "arcana") add("affinities", "arcane", signals.treasure.source, tag, "treasure.arcana-affinity");
  }
  const legendary = signals.legendaryLair;
  if (legendary?.legendary === true) {
    if (legendary.legendaryActions > 0) add("modifiers", "legendary", "system.resources.legact.max", legendary.legendaryActions, "capability.legendary-actions");
    if (legendary.legendaryResistances > 0) add("modifiers", "legendary", "system.resources.legres.max", legendary.legendaryResistances, "capability.legendary-resistances");
  }
  if (legendary?.lair === true) add("modifiers", "lair-capable", "system.resources.lair.value", true, "capability.lair");
  if (legendary?.insideLair === true) {
    add("modifiers", "inside-lair", "system.resources.lair.inside", true, "context.inside-lair");
    if (legendary.lair === false) conflicts.push(Object.freeze({ id: "inside-without-lair-capability", sources: Object.freeze(["system.resources.lair.value", "system.resources.lair.inside"]) }));
  }
  const magic = signals.classSpellcasting;
  for (const entry of magic?.classes ?? []) {
    const source = "items.class." + (entry.id ?? "unknown");
    if (entry.identifier) {
      const profiles = Object.hasOwn(CLASS_PROFILE_SIGNALS, entry.identifier) ? CLASS_PROFILE_SIGNALS[entry.identifier] : null;
      if (profiles) for (const profile of profiles) add("profiles", profile, source + ".system.identifier", entry.identifier, "class." + entry.identifier);
      else observe(source + ".system.identifier", entry.identifier, "unmapped-class-identifier");
    } else if (entry.name) {
      // Legacy/custom class name fallback is limited to roles, never lineage or rank.
      const match = recognizeCreatureVocabulary({ creatureType, fields: [{ source: source + ".name", value: entry.name }] });
      for (const e of match.evidence.filter(e => e.dimension === "profiles" && e.kind === "text-match")) add("profiles", e.id, e.source, e.value, "class-name." + e.id, "text-inference");
    }
  }
  if (magic?.hasSpellcastingEvidence) {
    for (const spell of magic.spells ?? []) add("modifiers", "spellcasting-evidence", "items.spell." + (spell.id ?? "unknown") + ".system.level", spell.level, "capability.spell-item");
    for (const slot of magic.slots ?? []) add("modifiers", "spellcasting-evidence", "system.spells." + slot.id + ".max", slot.max, "capability.spell-slots");
    if (magic.spellcastingAbility) add("modifiers", "spellcasting-evidence", "system.attributes.spellcasting", magic.spellcastingAbility, "capability.spellcasting-ability");
    for (const entry of magic.classes ?? []) if (entry.spellcastingProgression && entry.spellcastingProgression !== "none") add("modifiers", "spellcasting-evidence", "items.class." + (entry.id ?? "unknown") + ".system.spellcasting", entry.spellcastingProgression, "capability.class-progression");
    if (magic.hasLeveledSpell) add("modifiers", "leveled-spell-present", "items.spell", true, "capability.leveled-spell");
    if (values.modifiers.has("mindless")) conflicts.push(Object.freeze({ id: "mindless-with-spellcasting-evidence", sources: Object.freeze(["recognition.modifiers", "signals.classSpellcasting"]) }));
  }
  for (const language of signals.communication?.languages ?? []) add("modifiers", "language-evidence", "system.traits.languages.value", language, "communication.language");
  for (const mode of signals.communication?.modes ?? []) {
    if (mode.id === "telepathy") add("modifiers", "telepathic", "system.traits.languages.communication.telepathy.value", mode.range, "communication.telepathy");
    else observe("system.traits.languages.communication", mode.id, "unmapped-communication-mode");
  }
  if (signals.communication?.custom) observe("system.traits.languages.custom", signals.communication.custom, "communication-text-not-interpreted");
  for (const entry of signals.habitat?.values ?? []) {
    const affinity = Object.hasOwn(HABITAT_AFFINITY_SIGNALS, entry.type) ? HABITAT_AFFINITY_SIGNALS[entry.type] : null;
    if (affinity) add("affinities", affinity, "system.details.habitat.value.type", entry.type, "habitat." + entry.type);
    else observe("system.details.habitat.value.type", entry.type, entry.type === "any" ? "habitat-unspecified" : "unmapped-habitat");
    if (entry.subtype) observe("system.details.habitat.value.subtype", entry.subtype, "habitat-subtype-retained");
  }
  for (const [source, text] of [["system.details.habitat.custom", signals.habitat?.custom], ["system.details.environment", signals.habitat?.legacyEnvironment]]) if (text) {
    const match = recognizeCreatureVocabulary({ fields: [{ source, value: text }] });
    for (const e of match.evidence.filter(e => e.dimension === "affinities")) add("affinities", e.id, source, text, "habitat-text." + e.id, "text-inference");
    observe(source, text, "habitat-text-not-current-location");
  }
  return Object.freeze({ ...Object.fromEntries(dimensions.map(d => [d, Object.freeze([...values[d]])])),
    evidence: Object.freeze([...new Map(evidence.map(e => [JSON.stringify(e), e])).values()]),
    observations: Object.freeze(observations), conflicts: Object.freeze(conflicts) });
}
