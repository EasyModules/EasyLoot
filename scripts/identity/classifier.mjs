import { normalizeName } from "../core/normalization.mjs";
import { normalizeIdentityText, containsIdentityTerm } from "./text.mjs";
import { LOOT_PROFILE_TERMS, CREATURE_FAMILY_RULES, INCORPOREAL_TERMS, SALVAGEABLE_TERMS } from "../rules/identity.mjs";
export function isGoblinoidFeyName(nameValue, creatureType) {
  if (creatureType !== "fey") return false;

  const name = normalizeName(nameValue);

  return [
    "goblin",
    "hobgoblin",
    "bugbear"
  ].some(term => name.includes(term));
}

export function classifyCreature({ name: rawName, subtype = "", creatureType = "" } = {}) {
  const name = normalizeIdentityText(rawName);
  const identityText = `${name} ${subtype}`.trim();
  const profiles = new Set();
  const profileWeights = new Map();
  const modifiers = new Set();
  const families = new Set();

  const addProfile = (profile, weight = 1) => {
    const bounded = Math.max(0.2, Math.min(1, Number(weight) || 1));
    profiles.add(profile);
    profileWeights.set(profile, Math.max(profileWeights.get(profile) ?? 0, bounded));
  };

  // Explicit family/lineage evidence is primary. This makes third-party Orcs,
  // Drow, Hags, etc. inherit the same base rules as their SRD counterparts.
  for (const rule of CREATURE_FAMILY_RULES) {
    if (!rule.terms.some(term => containsIdentityTerm(identityText, term))) continue;
    families.add(rule.family);
    rule.profiles.forEach(profile => addProfile(profile, 1));
    rule.modifiers.forEach(modifier => modifiers.add(modifier));
  }

  // Role/title words add secondary context rather than expanding every pool at full weight.
  for (const [profile, terms] of Object.entries(LOOT_PROFILE_TERMS)) {
    if (!terms.some(term => containsIdentityTerm(identityText, term))) continue;
    addProfile(profile, profileWeights.has(profile) ? 1 : 0.6);
  }

  if (creatureType === "humanoid" && !profiles.size) addProfile("commoner", 0.7);
  if (creatureType === "giant" && !profiles.size) addProfile("tribal", 0.8);
  if (isGoblinoidFeyName(rawName, creatureType)) addProfile("tribal", 1);

  if (creatureType === "dragon") { families.add("dragon"); modifiers.add("hoarder"); modifiers.add("magical"); }
  if (["celestial", "fey"].includes(creatureType)) modifiers.add("magical");
  if (creatureType === "fiend") modifiers.add("planar");
  if (creatureType === "construct") modifiers.add("salvageable");
  if (INCORPOREAL_TERMS.some(term => containsIdentityTerm(identityText, term))) modifiers.add("incorporeal");
  if (SALVAGEABLE_TERMS.some(term => containsIdentityTerm(identityText, term))) modifiers.add("salvageable");
  if (creatureType === "beast") modifiers.add("bestial");

  if (families.has("vampire-spawn")) { profiles.delete("noble"); profiles.delete("arcane"); profileWeights.delete("noble"); profileWeights.delete("arcane"); }
  if (containsIdentityTerm(identityText, "lemure")) { modifiers.add("mindless"); profiles.clear(); profileWeights.clear(); }
  if (creatureType === "ooze") { profiles.clear(); profileWeights.clear(); }
  if (creatureType === "plant" && !families.has("dryad")) { profiles.clear(); profileWeights.clear(); }

  return Object.freeze({ name, subtype, identityText, creatureType, profiles, profileWeights, modifiers, families });
}

export function profileMatchStrength(identity, requestedProfiles = []) {
  if (!requestedProfiles?.length) return 0;
  return Math.max(0, ...requestedProfiles.map(profile => identity.profileWeights?.get(profile) ?? (identity.profiles.has(profile) ? 1 : 0)));
}

export function identityMatches(identity, rule = {}) {
  if (rule.excludeFamilies?.some(value => identity.families.has(value))) return false;
  if (rule.excludeModifiers?.some(value => identity.modifiers.has(value))) return false;
  if (rule.excludeTypes?.includes(identity.creatureType)) return false;
  const checks = [];
  if (rule.profiles?.length) checks.push(rule.profiles.some(value => identity.profiles.has(value)));
  if (rule.modifiers?.length) checks.push(rule.modifiers.some(value => identity.modifiers.has(value)));
  if (rule.families?.length) checks.push(rule.families.some(value => identity.families.has(value)));
  return checks.length ? checks.some(Boolean) : true;
}

