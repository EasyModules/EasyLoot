// Each instance owns its random source; the default preserves Math.random.
export function createRng(random = () => Math.random()) {
  function randomInt(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);

    if (max < min) return min;

    return Math.floor(
      random() * (max - min + 1)
    ) + min;
  }

  function chance(percent, context = null) {
    if (percent <= 0) return false;
    if (context?.forceAllDrops) return true;
    return random() * 100 < percent;
  }

  function secondaryLootChance(percent, context = null) {
    const multiplier = Number(context?.crLootMultiplier) || 1;
    return chance(Math.min(100, percent * multiplier), context);
  }

  function weightedChoice(weights) {
    const entries = Object.entries(weights);

    const total = entries.reduce(
      (sum, [, weight]) => sum + weight,
      0
    );

    let roll = random() * total;

    for (const [result, weight] of entries) {
      roll -= weight;

      if (roll <= 0) return result;
    }

    return entries.at(-1)?.[0] ?? null;
  }

  function weightedTableEntry(table, weightKey = "weight") {
    const total = table.reduce((sum, entry) => sum + Math.max(0, Number(entry?.[weightKey]) || 0), 0);
    if (total <= 0) return table.at(-1) ?? null;
    let roll = random() * total;

    for (const entry of table) {
      roll -= Math.max(0, Number(entry?.[weightKey]) || 0);
      if (roll <= 0) return entry;
    }

    return table.at(-1) ?? null;
  }


  return { randomUnit: random, randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry };
}
export const { randomUnit, randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry } = createRng();
