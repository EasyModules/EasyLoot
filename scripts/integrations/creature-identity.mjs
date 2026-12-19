// Read dnd5e Actor data at the boundary; the classifier receives a plain object.
import { normalizeIdentityText } from "../identity/text.mjs";
import { classifyCreature, isGoblinoidFeyName } from "../identity/classifier.mjs";
import { enrichCreatureRecognition } from "../identity/structured-recognition.mjs";
import { recognizeCreatureVocabulary } from "../identity/recognition.mjs";
import { readCreatureSignals } from "./creature-signals.mjs";
export function getCreatureType(actor) {
  const raw =
    foundry.utils.getProperty(
      actor,
      "system.details.type.value"
    ) ??
    foundry.utils.getProperty(
      actor,
      "system.details.type"
    ) ??
    "";

  if (typeof raw === "string") {
    return raw.trim().toLowerCase();
  }

  return String(raw?.value ?? "")
    .trim()
    .toLowerCase();
}

export function getCreatureSubtype(actor) {
  const candidates = [
    foundry.utils.getProperty(actor, "system.details.type.subtype"),
    foundry.utils.getProperty(actor, "system.details.type.custom"),
    foundry.utils.getProperty(actor, "system.details.race"),
    foundry.utils.getProperty(actor, "system.details.species")
  ];
  return normalizeIdentityText(candidates.filter(Boolean).join(" "));
}

export function readCreatureIdentity(actor, creatureType) {
  return { name: actor?.name, subtype: getCreatureSubtype(actor), creatureType };
}
export function getLootIdentity(actor, creatureType) {
  const signals = readCreatureSignals(actor);
  const recognition = recognizeCreatureVocabulary({
    creatureType, fields: [
      { source: "name", value: actor?.name },
      ...["system.details.type.subtype", "system.details.type.custom", "system.details.race", "system.details.species"].map(source => ({ source, value: foundry.utils.getProperty(actor, source) }))
    ]
  });
  return Object.freeze({ ...classifyCreature(readCreatureIdentity(actor, creatureType)), signals, recognition: enrichCreatureRecognition(recognition, signals, creatureType) });
}
export function isGoblinoidFey(actor, creatureType) {
  return isGoblinoidFeyName(actor?.name, creatureType);
}
export function getLootProfiles(actor, creatureType) {
  return getLootIdentity(actor, creatureType).profiles;
}

