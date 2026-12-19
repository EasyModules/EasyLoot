import { normalizeName } from "../core/normalization.mjs";
export function createScrollGenerator({ rng, getActorSpells, getCasterMaximumSpellLevel, convertSpellToScroll, getWorldRulesYear, loadItemIndexes, isPackSourceEnabled, getSourcePriority, readProperty }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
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

  async function getRandomSystemSpell(maximumLevel) {
    if (maximumLevel < 1) return null;

    const preferredRules = getWorldRulesYear();
    const indexes = (await loadItemIndexes())
      .filter(({ pack }) => isPackSourceEnabled(pack));
    const candidates = [];

    for (const { pack, index } of indexes) {
      for (const entry of index) {
        const level = Number(readProperty(entry, "system.level") ?? 0);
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
    let roll = randomUnit() * totalWeight;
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
    if (context?.lootIdentity?.policy) spells = spells.filter(spell => Number(spell.system?.level) <= getMaximumScrollLevel(cr));
    if (mode === "random") {
      const maximumLevel = context?.lootIdentity?.policy ? Math.min(getCasterMaximumSpellLevel(actor), getMaximumScrollLevel(cr)) : getCasterMaximumSpellLevel(actor);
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

    if (!chance(15 + (context?.lootIdentity?.policy?.qualityChanceBonus ?? 0), context)) {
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


  return { getMaximumScrollLevel, getRandomSystemSpell, generateSpellScroll };
}
