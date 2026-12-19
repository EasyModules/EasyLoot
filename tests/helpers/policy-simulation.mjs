import { createRng } from "../../scripts/core/rng.mjs";
import { createCurrencyGenerator } from "../../scripts/generators/currency.mjs";
import { createGemGenerator } from "../../scripts/generators/gems.mjs";
import { classifyCreature } from "../../scripts/identity/classifier.mjs";
import { resolveLootPolicy } from "../../scripts/identity/loot-policy.mjs";

// Pure Node simulation: real generators, synthetic identity/localization, no Foundry.
export function simulateBossRewards(samples = 1500) {
  const totals = { ordinary: { gp: 0, gems: 0, emptyCurrency: 0 }, boss: { gp: 0, gems: 0, emptyCurrency: 0 } };
  const currencies = { cp: false, sp: false, ep: false, gp: true, pp: false };
  for (let seed = 1; seed <= samples; seed++) for (const kind of ["ordinary", "boss"]) {
    let state = Math.imul(seed, 2654435761) >>> 0;
    const rng = createRng(() => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296));
    const raw = { ...classifyCreature({ name: "Plain", creatureType: "humanoid" }), signals: { legendaryLair: { legendary: kind === "boss", lair: kind === "boss" } } };
    const identity = resolveLootPolicy(raw, 5), context = { wealthLevel: "normal", crLootMultiplier: 1.1, lootIdentity: identity };
    const gp = createCurrencyGenerator({ rng }).generateCoins(5, "humanoid", currencies, "gp", context).gp;
    const gems = createGemGenerator({ rng, getLootIdentity: () => identity, getLocalizedEntryName: entry => entry.nameKey, localize: key => key, format: (key, values) => JSON.stringify(values), locale: () => "en", resolveCoreIcon: () => "icons/svg/item-bag.svg" }).generateGems({}, 5, "humanoid", context);
    totals[kind].gp += gp;
    totals[kind].gems += gems.length;
    if (!gp) totals[kind].emptyCurrency++;
  }
  return { environment: "Node; synthetic identity; actual currency/gem generators", samples, cr: 5, wealthLevel: "normal", currencies: "gp only", totals, meanGp: { ordinary: totals.ordinary.gp / samples, boss: totals.boss.gp / samples }, gemFrequency: { ordinary: totals.ordinary.gems / samples, boss: totals.boss.gems / samples } };
}
