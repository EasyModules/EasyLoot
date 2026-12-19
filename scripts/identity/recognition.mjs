import { normalizeIdentityText, containsIdentityTerm } from "./text.mjs";
import { CREATURE_FAMILY_RULES, LOOT_PROFILE_TERMS } from "../rules/identity.mjs";
import { EXTRA_FAMILY_TERMS, EXTRA_ROLE_TERMS, STATUS_TERMS, AFFINITY_TERMS, STATE_TERMS, QUALIFIER_TERMS } from "../rules/recognition.mjs";
// Compile bounded term needles once; normalize each input field only once per call.
const recognitionNeedles = new Map([
  ...CREATURE_FAMILY_RULES.flatMap(rule => rule.terms),
  ...[LOOT_PROFILE_TERMS, EXTRA_FAMILY_TERMS, EXTRA_ROLE_TERMS, STATUS_TERMS, AFFINITY_TERMS, STATE_TERMS].flatMap(map => Object.values(map).flat()),
  ...QUALIFIER_TERMS
].map(term => [term, " " + normalizeIdentityText(term) + " "]));
function matchesRecognitionTerm(text, term) { return (" " + text + " ").includes(recognitionNeedles.get(term)); }
export function recognizeCreatureVocabulary({ fields = [], creatureType = "" } = {}) {
  const buckets = { families: new Set(), profiles: new Set(), modifiers: new Set(), ranks: new Set(), affinities: new Set() };
  const evidence = [], observations = [];
  const normalizedFields = fields.filter(f => typeof f?.value === "string" && f.value.trim()).map(f => ({ source: f.source, value: f.value, text: normalizeIdentityText(f.value) }));
  function match(dimension, id, terms, kind = "text-match") {
    for (const field of normalizedFields) for (const term of terms) {
      if (!matchesRecognitionTerm(field.text, term)) continue;
      if (dimension === "profiles" && ["beast", "ooze"].includes(creatureType)) continue;
      if (dimension === "profiles" && term === "guardian" && ["shield guardian", "guardian naga"].some(t => containsIdentityTerm(field.text, t))) continue;
      buckets[dimension].add(id);
      evidence.push(Object.freeze({ dimension, id, ruleId: dimension + "." + id, term, source: field.source, value: field.value, kind }));
    }
  }
  for (const rule of CREATURE_FAMILY_RULES) {
    match("families", rule.family, rule.terms);
    rule.profiles.forEach(id => match("profiles", id, rule.terms, "family-rule"));
    rule.modifiers.forEach(id => match("modifiers", id, rule.terms, "family-rule"));
  }
  for (const [id, terms] of Object.entries(EXTRA_FAMILY_TERMS)) match("families", id, terms);
  for (const map of [LOOT_PROFILE_TERMS, EXTRA_ROLE_TERMS]) for (const [id, terms] of Object.entries(map)) match("profiles", id, terms);
  for (const [dimension, map] of [["ranks", STATUS_TERMS], ["affinities", AFFINITY_TERMS], ["modifiers", STATE_TERMS]]) for (const [id, terms] of Object.entries(map)) match(dimension, id, terms);
  for (const field of normalizedFields) for (const term of QUALIFIER_TERMS) if (matchesRecognitionTerm(field.text, term)) observations.push(Object.freeze({ term, source: field.source, value: field.value, reason: "qualifier-without-loot-policy" }));
  const unique = [...new Map(evidence.map(e => [JSON.stringify(e), e])).values()];
  return Object.freeze({ ...Object.fromEntries(Object.entries(buckets).map(([id, values]) => [id, Object.freeze([...values])])), evidence: Object.freeze(unique), observations: Object.freeze(observations) });
}
