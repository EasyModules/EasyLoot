export function createLootMaterializer({ createEmptyPile, cleanPileState, addItemsToPile, addCoinsToPile, enforcePileAppearance, markEasyLootPile }) {
  return async function materializeLootPlan(token, plan, runOptions) {
    const shouldDeleteTokens = runOptions.deleteTokens;
  const pile = await createEmptyPile(token, {
    placeBelow: !shouldDeleteTokens,
    lootIcon: runOptions.lootIcon,
    deleteWhenEmpty: !plan.generatedEmpty
  });
  if (!pile) throw new Error("The Item Pile could not be created.");
  await cleanPileState(pile);
  await addItemsToPile(pile, plan.entries);
  await addCoinsToPile(pile, plan.coins);
  await enforcePileAppearance(pile, runOptions.lootIcon);
  await markEasyLootPile(pile, token, { generated: true, ...(plan.policy?.boss ? { rewardDecision: { legendary: plan.policy.legendary, lair: plan.policy.lair, moneyMultiplier: plan.policy.moneyMultiplier, qualityChanceBonus: plan.policy.qualityChanceBonus, minimumReward: plan.minimumReward } } : {}) });


    return pile;
  };
}
