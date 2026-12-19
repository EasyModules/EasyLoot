import { TREASURE_PREFERENCES, AFFINITY_PREFERENCES, RANK_PREFERENCES, STATE_PREFERENCES, BOSS_REWARD_RULES } from "../rules/loot-policy.mjs";
import { identityMatches } from "./classifier.mjs";
import { CR_LOOT_RANGES } from "../rules/currency.mjs";
import { normalizeCR } from "../core/normalization.mjs";

export function resolveLootPolicy(identity, cr = 0) {
  const profiles = new Set(identity.profiles ?? []), families = new Set(identity.families ?? []);
  const modifiers = new Set(identity.modifiers ?? []), profileWeights = new Map(identity.profileWeights ?? []);
  const recognition = identity.recognition ?? {}, reasons = [], preferences = {}, grants = new Set();
  const blocked = modifiers.has("incorporeal") || modifiers.has("mindless");
  const professionalBlocked = blocked || ["beast", "ooze"].includes(identity.creatureType) || (identity.creatureType === "plant" && !families.has("dryad")) || families.has("vampire-spawn");
  for (const family of recognition.families ?? []) {
    families.add(family);
    reasons.push({ signal: "family:" + family, effect: "family-rules-and-type-fallback" });
  }
  for (const profile of recognition.profiles ?? []) {
    const structured = recognition.evidence?.some(e => e.dimension === "profiles" && e.id === profile && e.kind === "structured");
    if (profiles.has(profile)) {
      if (structured && !professionalBlocked) { profileWeights.set(profile, 1); reasons.push({ signal: "profile:" + profile, effect: "structured-profile-confirmed" }); }
      continue;
    }
    if (professionalBlocked) { reasons.push({ signal: "profile:" + profile, effect: "blocked-by-existing-protection" }); continue; }
    profiles.add(profile); profileWeights.set(profile, structured ? 1 : 0.6);
    reasons.push({ signal: "profile:" + profile, effect: "expanded-profile" });
  }
  function prefer(ids, factor) { for (const id of ids) preferences[id] = Math.max(preferences[id] ?? 1, factor); }
  for (const tag of identity.signals?.treasure?.tags ?? []) {
    const ids = Object.hasOwn(TREASURE_PREFERENCES, tag) ? TREASURE_PREFERENCES[tag] : [];
    if (!blocked) { prefer(ids, 1.35); ids.forEach(id => grants.add(id)); }
    reasons.push({ signal: "treasure:" + tag, effect: ids.length ? (blocked ? "blocked-by-existing-protection" : "category-preference") : "no-specific-category" });
  }
  for (const affinity of recognition.affinities ?? []) {
    const ids = Object.hasOwn(AFFINITY_PREFERENCES, affinity) ? AFFINITY_PREFERENCES[affinity] : [];
    if (!blocked) prefer(ids, 1.3);
    reasons.push({ signal: "affinity:" + affinity, effect: ids.length ? "eligible-item-preference" : "no-compatible-catalog-entry" });
  }
  if (recognition.ranks?.length) {
    if (!professionalBlocked) prefer(RANK_PREFERENCES, 1.25);
    reasons.push({ signal: "rank", effect: professionalBlocked ? "blocked-by-existing-protection" : "status-item-preference", values: [...recognition.ranks] });
  }
  for (const state of recognition.modifiers ?? []) {
    const ids = Object.hasOwn(STATE_PREFERENCES, state) ? STATE_PREFERENCES[state] : [];
    if (!blocked) prefer(ids, 1.2);
    if (state === "spellcasting-evidence" && !professionalBlocked) { grants.add("spellComponentsPouch"); grants.add("oldBook"); prefer(["spellComponentsPouch", "oldBook"], 1.3); }
    reasons.push({ signal: "state:" + state, effect: ids.length ? "eligible-item-preference" : state === "spellcasting-evidence" ? "magic-accessories" : "retained-without-inventory-assumption" });
  }
  for (const observation of recognition.observations ?? []) reasons.push({ signal: observation.term ? "qualifier:" + observation.term : observation.source, effect: "observation-only", reason: observation.reason });
  const legendary = identity.signals?.legendaryLair?.legendary === true;
  const lair = identity.signals?.legendaryLair?.lair === true;
  const boss = legendary || lair;
  const boundedCR = Math.min(30, Math.max(0, Number(normalizeCR(cr)) || 0));
  const policy = Object.freeze({
    boss, legendary, lair,
    moneyMultiplier: 1 + (legendary ? BOSS_REWARD_RULES.legendaryMoney : 0) + (lair ? BOSS_REWARD_RULES.lairMoney : 0),
    qualityChanceBonus: (legendary ? BOSS_REWARD_RULES.legendaryChance : 0) + (lair ? BOSS_REWARD_RULES.lairChance : 0),
    valueBias: boss ? BOSS_REWARD_RULES.valueBias : 0,
    valueLimit: Math.max(25, (CR_LOOT_RANGES[String(boundedCR)] ?? CR_LOOT_RANGES[String(Math.floor(boundedCR))] ?? [0, 25])[1]),
    preferences: Object.freeze(preferences), grants: Object.freeze([...grants]),
    languages: Object.freeze([...(identity.signals?.communication?.languages ?? [])]),
    treasureTags: Object.freeze([...(identity.signals?.treasure?.tags ?? [])]),
    communicationModes: Object.freeze((identity.signals?.communication?.modes ?? []).map(m => m.id)),
    reasons: Object.freeze(reasons.map(r => Object.freeze(r))), conflicts: recognition.conflicts ?? []
  });
  return Object.freeze({ ...identity, profiles, profileWeights, families, modifiers, policy });
}

export function policyAllowsEntry(identity, rule, id) {
  if (identityMatches(identity, rule)) return true;
  if (!identity?.policy?.grants.includes(id)) return false;
  // A treasure category may broaden positive eligibility, never override exclusions.
  return identityMatches(identity, { excludeFamilies: rule.excludeFamilies, excludeModifiers: rule.excludeModifiers, excludeTypes: rule.excludeTypes });
}
export function policyEntryChance(chance, id, context) {
  return Math.min(100, chance * (context?.lootIdentity?.policy?.preferences[id] ?? 1));
}
export function policyUtilityChance(chance, rule, id, context) {
  const policy = context?.lootIdentity?.policy;
  const tags = policy?.treasureTags ?? [];
  const toolPreference = tags.includes("implements") && rule.category === "tools";
  const armaments = tags.includes("armaments") && ["manacles", "caltrops", "ball-bearings", "club", "net"].includes(id);
  return Math.min(100, chance * Math.max(policy?.preferences[id] ?? 1, toolPreference || armaments ? 1.35 : 1));
}
export function policyQualityChance(chance, context) {
  return Math.min(100, chance * (Number(context?.crLootMultiplier) || 1) + (context?.lootIdentity?.policy?.qualityChanceBonus ?? 0));
}
