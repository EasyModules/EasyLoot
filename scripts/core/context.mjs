// Execution data is explicit and read-only; no Foundry globals are read here.
export function createRunContext(forceAllDrops, runOptions) {
  return Object.freeze({ forceAllDrops: Boolean(forceAllDrops), wealthLevel: runOptions.wealthLevel });
}

export function createCreatureContext(runContext, cr, lootIdentity) {
  const crLootMultiplier = 1 + Math.min(Math.max(cr, 0), 20) * 0.02;
  return Object.freeze({ ...runContext, crLootMultiplier, lootIdentity });
}
