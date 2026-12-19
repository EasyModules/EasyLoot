import { runtime, actor, plain } from "./runtime.mjs";

export const IDENTITIES = [
  ["Goblin Smith", "humanoid", 0.25], ["Hobgoblin Captain", "humanoid", 3],
  ["Vampire Spawn", "undead", 5], ["Mummy Lord", "undead", 15],
  ["Dao Merchant", "elemental", 11], ["Synthetic Wolf", "beast", 0.125],
  ["Invisible Stalker", "elemental", 6], ["Synthetic Dragon", "dragon", 20],
  ["Synthetic Ooze", "ooze", 2], ["Unknown Creature", "humanoid", 0]
];
export function capture({ baseline = false } = {}) {
  const identities = [], rewards = [];
  for (const [name, type, cr] of IDENTITIES) {
    const source = actor(name, type, cr);
    const rt = runtime({ baseline });
    const capturedIdentity = plain(rt.invoke("getLootIdentity", source, type));
    delete capturedIdentity.signals; delete capturedIdentity.recognition; // Compare legacy classification separately from additive evidence.
    identities.push({ name, identity: capturedIdentity });
    for (const wealthLevel of ["veryLow", "normal", "veryHigh"]) {
      for (const seed of [1, 42, 991]) {
        const r = runtime({ baseline, seed });
        const identity = r.invoke("getLootIdentity", source, type);
        const context = { wealthLevel, lootIdentity: identity, crLootMultiplier: 1 + Math.min(cr, 20) * 0.02 };
        const coins = r.invoke("generateCoins", cr, type, undefined, undefined, context);
        const gems = r.invoke("generateGems", source, cr, type, context, {});
        const valuables = r.invoke("generateValuables", source, type, undefined, context, {});
        const narrative = r.invoke("generateNarrativeLoot", source, type, { narrativeItems: true, narrativeHooks: true }, context);
        rewards.push(plain({ name, cr, wealthLevel, seed, coins, gems, valuables, narrative, rngTrace: r.rngTrace }));
      }
    }
  }
  return { identities, rewards };
}
