import { CR_LOOT_RANGES, MONEY_MULTIPLIERS, ABSOLUTE_NO_LOOT_TYPES } from "../rules/currency.mjs";
import { CURRENCY_VALUES_CP, DEFAULT_RUN_OPTIONS } from "../core/constants.mjs";
import { normalizeCurrencySelection, normalizePrimaryCurrency } from "../core/configuration.mjs";
import { getWealthLevelMultiplier } from "../core/wealth.mjs";
import { BOSS_REWARD_RULES } from "../rules/loot-policy.mjs";
export function createCurrencyGenerator({ rng }) {
  const { randomInt, chance, secondaryLootChance, weightedChoice, weightedTableEntry, randomUnit } = rng;
  function getLootRange(cr) {
    const exact =
      CR_LOOT_RANGES[String(cr)];

    if (exact) return exact;

    const rounded = Math.max(
      0,
      Math.min(30, Math.floor(cr))
    );

    return (
      CR_LOOT_RANGES[String(rounded)] ??
      [0, 0]
    );
  }

  function getMoneyDropChance(cr) {
    return Math.min(95, 70 + Math.max(0, Number(cr) || 0) * 2);
  }

  function rollWealthMultiplier(context = null) {
    const roll = randomInt(1, 100);
    if (roll <= 20) return randomInt(10, 25) / 100;
    if (roll <= 55) return randomInt(25, 55) / 100;
    if (roll <= 90) return randomInt(55, 100) / 100;
    return randomInt(100, 125) / 100;
  }

  function getContextualPrimaryCurrency(selected, totalCp, cr, context = null) {
    const viable = selected.filter(key => totalCp >= CURRENCY_VALUES_CP[key]);
    const pool = viable.length ? viable : selected;
    if (!pool.length) return null;

    const weights = {};
    for (const key of pool) {
      weights[key] = key === "gp" ? 55 : key === "sp" ? 30 : key === "cp" ? 8 : key === "ep" ? 4 : 3;
      if (key === "pp" && (cr < 8 || totalCp < CURRENCY_VALUES_CP.pp * 2)) weights[key] = 0.5;
      if (key === "ep") weights[key] *= 0.35;
    }
    return weightedChoice(weights) ?? pool[0];
  }

  function chooseCurrencyCount(selectedCount, context = null) {
    if (selectedCount <= 1) return selectedCount;
    const roll = randomInt(1, 100);
    if (roll <= 65) return 1;
    if (roll <= 95) return Math.min(2, selectedCount);
    return Math.min(3, selectedCount);
  }

  function distributeCurrencyValue(totalCp, selection, cr = 0, primaryCurrency = "gp", context = null) {
    const selected = Object.keys(CURRENCY_VALUES_CP).filter(key => selection[key]);
    const result = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
    if (totalCp <= 0 || !selected.length) return result;

    const configuredPrimary = normalizePrimaryCurrency(primaryCurrency);
    const primary = configuredPrimary !== "none" && selected.includes(configuredPrimary)
      ? configuredPrimary
      : getContextualPrimaryCurrency(selected, totalCp, cr, context);
    if (!primary) return result;

    const primaryValue = CURRENCY_VALUES_CP[primary];
    result[primary] = Math.max(0, Math.floor(totalCp / primaryValue));
    let remainder = totalCp - (result[primary] * primaryValue);

    const denominationCount = chooseCurrencyCount(selected.length, context);
    const candidates = selected
      .filter(key => key !== primary)
      .filter(key => key !== "pp" || (cr >= 8 && totalCp >= CURRENCY_VALUES_CP.pp))
      .filter(key => key !== "ep" || chance(18, context))
      .sort((a, b) => Math.abs(CURRENCY_VALUES_CP[a] - primaryValue) - Math.abs(CURRENCY_VALUES_CP[b] - primaryValue));

    const secondary = [];
    while (secondary.length < denominationCount - 1 && candidates.length) {
      // Prefer denominations nearest to the configured primary. This avoids
      // converting a large share of a gold hoard into thousands of copper coins.
      const candidateWindow = Math.min(2, candidates.length);
      secondary.push(candidates.splice(randomInt(0, candidateWindow - 1), 1)[0]);
    }

    const lower = secondary.filter(key => CURRENCY_VALUES_CP[key] < primaryValue);
    const higher = secondary.filter(key => CURRENCY_VALUES_CP[key] > primaryValue);

    // A configured primary currency represents the hoard's dominant denomination.
    // Lower denominations are incidental change: at most five primary coins or 3%
    // of the primary stack are converted, whichever is lower.
    if (lower.length && result[primary] > 1) {
      const maxConvertible = Math.min(5, Math.max(1, Math.floor(result[primary] * 0.03)));
      const convertedPrimary = randomInt(1, maxConvertible);
      result[primary] -= convertedPrimary;
      remainder += convertedPrimary * primaryValue;
    }

    // Higher denominations may represent a compact part of the treasure, but the
    // selected primary still remains visibly dominant.
    for (const key of higher) {
      const value = CURRENCY_VALUES_CP[key];
      const available = (result[primary] * primaryValue) + remainder;
      const cap = Math.floor((totalCp * 0.12) / value);
      const count = Math.min(cap, Math.floor(available / value));
      if (count <= 0) continue;
      const chosen = randomInt(0, count);
      if (chosen <= 0) continue;
      result[key] += chosen;
      const cost = chosen * value;
      const fromRemainder = Math.min(remainder, cost);
      remainder -= fromRemainder;
      const remainingCost = cost - fromRemainder;
      if (remainingCost > 0) result[primary] = Math.max(0, result[primary] - Math.ceil(remainingCost / primaryValue));
    }

    for (let index = 0; index < lower.length; index++) {
      const key = lower[index];
      const value = CURRENCY_VALUES_CP[key];
      const isLast = index === lower.length - 1;
      const allocation = isLast ? remainder : Math.floor(remainder * randomInt(35, 65) / 100);
      const count = Math.max(0, Math.floor(allocation / value));
      result[key] += count;
      remainder -= count * value;
    }

    // Preserve the rolled total as closely as the enabled denominations allow.
    const remainderPool = [primary, ...secondary]
      .filter(key => CURRENCY_VALUES_CP[key] <= Math.max(remainder, primaryValue))
      .sort((a, b) => CURRENCY_VALUES_CP[b] - CURRENCY_VALUES_CP[a]);
    for (const key of remainderPool) {
      const value = CURRENCY_VALUES_CP[key];
      const count = Math.floor(remainder / value);
      if (count <= 0) continue;
      result[key] += count;
      remainder -= count * value;
    }

    if (!Object.values(result).some(value => value > 0)) result[primary] = 1;
    return result;
  }

  function getCurrencyMultiplier(creatureType, identity) {
    const intelligentElemental = identity && ["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family));
    if (intelligentElemental) return 1.15;

    // Intelligent undead retain wealth, treasuries, burial goods, or collected coin.
    // Mindless undead still generate no currency.
    if (creatureType === "undead" && identity && !identity.modifiers.has("mindless")) {
      if (identity.families.has("lich")) return 1.25;
      if (identity.families.has("vampire")) return 1.0;
      if (identity.families.has("vampire-spawn")) return 0.15;
      if (identity.families.has("mummy-lord")) return 0.9;
      if (identity.families.has("mummy")) return 0.2;
      if (identity.modifiers.has("hoarder")) return 0.75;
      if (identity.profiles.size) return 0.35;
    }

    return MONEY_MULTIPLIERS[creatureType] ?? 0.1;
  }

  function generateCoins(cr, creatureType, currencySelection = DEFAULT_RUN_OPTIONS.currencies, primaryCurrency = DEFAULT_RUN_OPTIONS.primaryCurrency, context = null) {
    const identity = context?.lootIdentity;
    const intelligentElemental = identity && ["djinni", "efreeti", "dao", "marid"].some(family => identity.families.has(family));
    if (ABSOLUTE_NO_LOOT_TYPES.has(creatureType) && !(creatureType === "elemental" && intelligentElemental)) return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
    const multiplier = getCurrencyMultiplier(creatureType, identity);
    if (identity?.modifiers.has("mindless") || multiplier <= 0) return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
    const policy = identity?.policy;
    const rolled = chance(getMoneyDropChance(cr), context);
    if (!rolled && !policy?.boss) return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

    const [minimum, maximum] = getLootRange(cr);
    const wealth = getWealthLevelMultiplier(context);
    const gpValue = rolled ? randomInt(minimum, maximum) * multiplier * rollWealthMultiplier(context) * wealth * (policy?.moneyMultiplier ?? 1) : 0;
    const floorCp = policy?.boss ? Math.max(1, Math.round(minimum * multiplier * wealth * BOSS_REWARD_RULES.minimumRangeShare * policy.moneyMultiplier * 100)) : 0;
    const totalCp = Math.max(floorCp, Math.round(gpValue * 100));
    const selection = normalizeCurrencySelection(currencySelection);
    const result = distributeCurrencyValue(totalCp, selection, cr, primaryCurrency, context);
    if (policy?.boss) {
      const enabled = Object.keys(CURRENCY_VALUES_CP).filter(key => selection[key]);
      const value = Object.entries(result).reduce((sum, [key, count]) => sum + count * CURRENCY_VALUES_CP[key], 0);
      if (enabled.length && value < floorCp) {
        const denomination = enabled.sort((a, b) => CURRENCY_VALUES_CP[a] - CURRENCY_VALUES_CP[b])[0];
        result[denomination] += Math.ceil((floorCp - value) / CURRENCY_VALUES_CP[denomination]);
      }
    }
    return result;
  }

  // ============================================================
  // GEMS
  // ============================================================


  return { getLootRange, getMoneyDropChance, rollWealthMultiplier, getContextualPrimaryCurrency, chooseCurrencyCount, distributeCurrencyValue, getCurrencyMultiplier, generateCoins };
}
