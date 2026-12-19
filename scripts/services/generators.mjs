import { createLootDataHelpers } from "../core/loot-data.mjs";
import { createCurrencyGenerator } from "../generators/currency.mjs";
import { createGemGenerator } from "../generators/gems.mjs";
import { createValuableGenerator } from "../generators/valuables.mjs";
import { createNarrativeGenerator } from "../generators/narrative.mjs";
import { createPotionGenerator } from "../generators/potions.mjs";
import { createSupplyGenerator } from "../generators/supplies.mjs";
import { createUtilityGenerator } from "../generators/utility.mjs";
import { createScrollGenerator } from "../generators/scrolls.mjs";
export function createLootGenerators(dependencies) {
  const helpers = createLootDataHelpers(dependencies);
  const input = { ...dependencies, ...helpers };
  return { ...helpers,
    ...createCurrencyGenerator(input),
    ...createGemGenerator(input),
    ...createValuableGenerator(input),
    ...createNarrativeGenerator(input),
    ...createPotionGenerator(input),
    ...createSupplyGenerator(input),
    ...createUtilityGenerator(input),
    ...createScrollGenerator(input),
  };
}
