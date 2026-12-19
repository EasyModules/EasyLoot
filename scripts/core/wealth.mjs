import { WEALTH_LEVEL_MULTIPLIERS, WEALTH_VALUE_BIASES } from "./constants.mjs";
export function normalizeWealthLevel(value) {
  return Object.hasOwn(WEALTH_LEVEL_MULTIPLIERS, value) ? value : "normal";
}

export function getWealthLevelMultiplier(context = null) {
  return WEALTH_LEVEL_MULTIPLIERS[normalizeWealthLevel(context?.wealthLevel)] ?? 1;
}

export function getWealthValueBias(context = null) {
  return WEALTH_VALUE_BIASES[normalizeWealthLevel(context?.wealthLevel)] ?? 0;
}

export function applyWealthValueBias(entries, context = null, baseWeight = () => 1) {
  if (!entries?.length) return [];
  const bias = getWealthValueBias(context) + (context?.lootIdentity?.policy?.valueBias ?? 0);
  if (!bias) return entries.map(entry => ({ ...entry, adjustedWeight: Math.max(0.001, Number(baseWeight(entry)) || 1) }));

  const values = entries.map(entry => Math.max(0.01, Number(entry.value) || 0.01));
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const span = Math.max(0.01, maxValue - minValue);

  return entries.map(entry => {
    const normalizedValue = 0.1 + 0.9 * ((Math.max(0.01, Number(entry.value) || 0.01) - minValue) / span);
    const valueFactor = Math.pow(normalizedValue, bias);
    return {
      ...entry,
      adjustedWeight: Math.max(0.001, (Number(baseWeight(entry)) || 1) * valueFactor)
    };
  });
}

