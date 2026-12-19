// Structured Actor evidence only. No name inference, RNG, writes or loot policy.
function signalList(value) {
  if (Array.isArray(value)) return value;
  if (value instanceof Set || Object.prototype.toString.call(value) === "[object Set]") return [...value];
  return [];
}
function signalStrings(value) {
  return [...new Set(signalList(value).filter(v => typeof v === "string").map(v => v.trim()).filter(Boolean))];
}
function signalNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}
function freezeSignals(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freezeSignals);
    Object.freeze(value);
  }
  return value;
}
export function readCreatureSignals(actor) {
  const system = actor?.system ?? {}, details = system.details ?? {}, resources = system.resources ?? {};
  const items = actor?.items ? [...actor.items] : [];
  const treasureRaw = details.treasure?.value;
  const languages = system.traits?.languages;
  const communication = Object.entries(languages?.communication ?? {}).flatMap(([id, data]) => {
    const range = signalNumber(data?.value);
    return range !== null && range > 0 ? [{ id, range, units: typeof data.units === "string" ? data.units : null }] : [];
  });
  const spells = items.filter(i => i.type === "spell").map(i => ({
    id: i.id ?? i._id ?? null, level: signalNumber(i.system?.level)
  }));
  const classes = items.filter(i => i.type === "class").map(i => ({
    id: i.id ?? i._id ?? null, identifier: i.system?.identifier || null,
    name: i.name ?? null, levels: signalNumber(i.system?.levels),
    spellcastingProgression: typeof i.system?.spellcasting === "string" ? i.system.spellcasting : i.system?.spellcasting?.progression ?? null
  }));
  const slots = Object.entries(system.spells ?? {}).flatMap(([id, data]) => {
    const max = signalNumber(data?.max);
    return (/^spell[1-9]$/.test(id) || id === "pact") && max !== null && max > 0
      ? [{ id, max, level: id === "pact" ? signalNumber(data.level) : Number(id.slice(5)) }] : [];
  });
  const ability = system.attributes?.spellcasting;
  const spellcastingAbility = ["str", "dex", "con", "int", "wis", "cha"].includes(ability) ? ability : null;
  const habitat = details.habitat;
  const habitats = signalList(habitat?.value).flatMap(entry => {
    if (typeof entry === "string" && entry.trim()) return [{ type: entry.trim(), subtype: null }];
    return typeof entry?.type === "string" && entry.type.trim()
      ? [{ type: entry.type.trim(), subtype: typeof entry.subtype === "string" ? entry.subtype.trim() || null : null }] : [];
  });
  const customHabitat = typeof habitat?.custom === "string" ? habitat.custom.trim() : "";
  const legacyEnvironment = typeof details.environment === "string" ? details.environment.trim() : "";
  const legendaryActions = signalNumber(resources.legact?.max);
  const legendaryResistances = signalNumber(resources.legres?.max);
  const languageIds = signalStrings(languages?.value);
  return freezeSignals({
    treasure: { source: "system.details.treasure.value", available: treasureRaw !== undefined && treasureRaw !== null, tags: signalStrings(treasureRaw) },
    legendaryLair: {
      source: "system.resources", legendaryActions, legendaryResistances,
      legendary: legendaryActions === null && legendaryResistances === null ? null : (legendaryActions ?? 0) > 0 || (legendaryResistances ?? 0) > 0,
      lair: typeof resources.lair?.value === "boolean" ? resources.lair.value : null,
      insideLair: typeof resources.lair?.inside === "boolean" ? resources.lair.inside : null
    },
    classSpellcasting: {
      source: "items.class/items.spell/system.spells/system.attributes.spellcasting", classes, spells, slots, spellcastingAbility,
      hasSpellcastingEvidence: spells.length > 0 || slots.length > 0 || Boolean(spellcastingAbility) || classes.some(c => c.spellcastingProgression && c.spellcastingProgression !== "none"),
      hasLeveledSpell: spells.some(s => s.level !== null && s.level >= 1 && s.level <= 9)
    },
    communication: {
      source: "system.traits.languages", available: languages !== undefined && languages !== null,
      languages: languageIds, custom: typeof languages?.custom === "string" ? languages.custom.trim() : "", modes: communication,
      hasStructuredEvidence: languageIds.length > 0 || communication.length > 0
    },
    habitat: { source: habitat ? "system.details.habitat" : legacyEnvironment ? "system.details.environment" : null,
      available: habitat !== undefined && habitat !== null || Boolean(legacyEnvironment), values: habitats, custom: customHabitat, legacyEnvironment }
  });
}
