// Cache state belongs to this adapter; consumers use operations, not mutable Maps.
import { normalizeName } from "../core/normalization.mjs";
const itemCache = new Map();
const canonicalItemCache = new Map();
let itemPackIndexes = null;
let itemPackIndexesPromise = null;

export function clearItemLookupCaches() {
  itemCache.clear();
  canonicalItemCache.clear();
  itemPackIndexes = null;
  itemPackIndexesPromise = null;
}

export function getWorldRulesYear() {
  try {
    const value = game.settings.get("dnd5e", "rulesVersion");
    return value === "legacy" ? "2014" : "2024";
  } catch (_error) {
    return "2024";
  }
}

export function normalizeRulesYear(value) {
  const normalized = String(value ?? "").trim();
  if (normalized === "2014" || normalized === "2024") return normalized;
  if (normalized === "legacy") return "2014";
  if (normalized === "modern") return "2024";
  return null;
}

export function getPackSourceConfiguration() {
  try {
    return game.settings.get("dnd5e", "packSourceConfiguration") ?? {};
  } catch (_error) {
    return {};
  }
}

export function isPackSourceEnabled(pack) {
  return getPackSourceConfiguration()[pack?.collection] !== false;
}

export function getPackPackageId(pack) {
  return String(
    pack?.metadata?.packageName ??
    pack?.metadata?.package ??
    pack?.collection?.split(".")?.[0] ??
    ""
  ).trim().toLowerCase();
}

export function isPlayersHandbook2024Pack(pack) {
  const packageId = getPackPackageId(pack);
  if (packageId === "dnd-players-handbook") return true;

  const haystack = [
    pack?.collection,
    pack?.metadata?.name,
    pack?.metadata?.label,
    pack?.title
  ].map(value => normalizeName(value)).join(" ");

  return (
    haystack.includes("players handbook") ||
    haystack.includes("player s handbook") ||
    haystack.includes("phb 2024") ||
    haystack.includes("phb24")
  );
}

export function getPackDeclaredRules(pack) {
  const sourceBook = String(
    pack?.metadata?.flags?.dnd5e?.sourceBook ??
    pack?.metadata?.flags?.dnd5e?.sourcebook ??
    ""
  ).toLowerCase();
  const collection = String(pack?.collection ?? "").toLowerCase();

  if (
    sourceBook.includes("5.2") ||
    sourceBook.includes("2024") ||
    /^dnd5e\.(?:classes|origins|feats|spells|equipment|monsterfeatures)24$/.test(collection)
  ) return "2024";

  if (
    sourceBook.includes("5.1") ||
    sourceBook.includes("2014") ||
    ["dnd5e.items", "dnd5e.tradegoods", "dnd5e.spells", "dnd5e.backgrounds", "dnd5e.classes", "dnd5e.subclasses", "dnd5e.classfeatures", "dnd5e.races", "dnd5e.monsterfeatures"].includes(collection)
  ) return "2014";

  if (isPlayersHandbook2024Pack(pack)) return "2024";
  return null;
}

export function getIndexedItemRules(entry, pack) {
  return (
    normalizeRulesYear(
      foundry.utils.getProperty(entry, "system.source.rules")
    ) ??
    getPackDeclaredRules(pack)
  );
}

export function getSourcePriority(pack, entry = null, preferredRules = getWorldRulesYear()) {
  const preferred = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();
  const rules = entry ? getIndexedItemRules(entry, pack) : getPackDeclaredRules(pack);
  const packageId = getPackPackageId(pack);
  const collection = String(pack?.collection ?? "").toLowerCase();
  const sourceBook = String(pack?.metadata?.flags?.dnd5e?.sourceBook ?? "").toLowerCase();
  const phb2024 = isPlayersHandbook2024Pack(pack) && rules !== "2014";
  const srd2024 = packageId === "dnd5e" && (
    sourceBook.includes("5.2") ||
    /^dnd5e\.(?:classes|origins|feats|spells|equipment|monsterfeatures)24$/.test(collection)
  );
  const srd2014 = packageId === "dnd5e" && (
    sourceBook.includes("5.1") ||
    ["dnd5e.items", "dnd5e.tradegoods", "dnd5e.spells", "dnd5e.backgrounds", "dnd5e.classes", "dnd5e.subclasses", "dnd5e.classfeatures", "dnd5e.races", "dnd5e.monsterfeatures"].includes(collection)
  );

  if (preferred === "2024") {
    if (phb2024) return 0;
    if (srd2024) return 10;
    if (rules === "2024") return 20;
    if (!rules) return 30;
    return 40;
  }

  if (srd2014) return 0;
  if (rules === "2014") return 10;
  if (!rules) return 30;
  if (phb2024) return 50;
  return 40;
}

export function getLookupContextFingerprint(preferredRules = getWorldRulesYear()) {
  const configuration = getPackSourceConfiguration();
  const sourceState = Object.entries(configuration)
    .filter(([, enabled]) => enabled === false)
    .map(([collection]) => collection)
    .sort()
    .join(",");

  return `${normalizeRulesYear(preferredRules) ?? getWorldRulesYear()}|${sourceState}`;
}

export async function loadItemIndexes() {
  if (itemPackIndexes) return itemPackIndexes;
  if (itemPackIndexesPromise) return itemPackIndexesPromise;

  itemPackIndexesPromise = (async () => {
    const packs = game.packs
      .filter(pack => pack.documentName === "Item")
      .sort((a, b) => String(a.collection).localeCompare(String(b.collection)));

    itemPackIndexes = [];

    for (const pack of packs) {
      try {
        const index = await pack.getIndex({
          fields: [
            "name",
            "type",
            "system.level",
            "system.source"
          ]
        });

        itemPackIndexes.push({ pack, index });
      } catch (error) {
        console.debug(`EasyLoot | Could not index compendium "${pack.collection}".`, error);
      }
    }

    return itemPackIndexes;
  })();

  try {
    return await itemPackIndexesPromise;
  } finally {
    itemPackIndexesPromise = null;
  }
}

export function getNameMatchScore(candidateName, wantedNames, allowPartial) {
  const candidate = normalizeName(candidateName);
  if (wantedNames.includes(candidate)) return 1000;
  if (!allowPartial) return -1;

  let best = -1;
  for (const wanted of wantedNames) {
    if (!wanted || wanted.length < 3) continue;
    const candidateWords = new Set(candidate.split(" "));
    const wantedWords = wanted.split(" ");
    const allWantedWordsPresent = wantedWords.every(word => candidateWords.has(word));
    if (!allWantedWordsPresent) continue;
    const extraWords = Math.max(0, candidate.split(" ").length - wantedWords.length);
    best = Math.max(best, 500 - extraWords * 10 - Math.abs(candidate.length - wanted.length));
  }
  return best;
}

export async function findItemDocument(
  names,
  {
    type = null,
    partial = true,
    preferredRules = getWorldRulesYear()
  } = {}
) {
  const candidates = Array.isArray(names) ? names : [names];
  const wantedNames = candidates.map(normalizeName).filter(Boolean);
  const normalizedPreferredRules = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();

  const cacheKey = JSON.stringify({
    names: wantedNames,
    type,
    partial,
    context: getLookupContextFingerprint(normalizedPreferredRules)
  });

  if (itemCache.has(cacheKey)) return itemCache.get(cacheKey);

  const typeMatches = item => !type || item.type === type;

  /*
   * Exact World Items remain deliberate GM overrides. Compendium matches are
   * then ranked by the active D&D rules edition and Compendium Browser source
   * configuration: PHB 2024 > SRD 5.2 > other 2024 > neutral > 2014 in a
   * modern world, with the legacy ordering reversed for a 2014 world.
   */
  const exactWorldMatch = game.items.find(item =>
    typeMatches(item) && wantedNames.includes(normalizeName(item.name))
  ) ?? null;

  if (exactWorldMatch) {
    itemCache.set(cacheKey, exactWorldMatch);
    return exactWorldMatch;
  }

  const indexes = (await loadItemIndexes())
    .filter(({ pack }) => isPackSourceEnabled(pack));

  const exactCompendiumMatches = [];
  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (type && entry.type !== type) continue;
      if (!wantedNames.includes(normalizeName(entry.name))) continue;
      exactCompendiumMatches.push({
        pack,
        entry,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  exactCompendiumMatches.sort((a, b) =>
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (exactCompendiumMatches.length) {
    const { pack, entry } = exactCompendiumMatches[0];
    const document = await pack.getDocument(entry._id);
    itemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  if (!partial) {
    itemCache.set(cacheKey, null);
    return null;
  }

  const worldMatches = game.items
    .filter(typeMatches)
    .map(item => ({ item, score: getNameMatchScore(item.name, wantedNames, true) }))
    .filter(result => result.score >= 0 && result.score < 1000)
    .sort((a, b) => b.score - a.score);

  if (worldMatches.length) {
    const match = worldMatches[0].item;
    itemCache.set(cacheKey, match);
    return match;
  }

  const partialMatches = [];
  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (type && entry.type !== type) continue;
      const score = getNameMatchScore(entry.name, wantedNames, true);
      if (score < 0 || score >= 1000) continue;
      partialMatches.push({
        pack,
        entry,
        score,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  partialMatches.sort((a, b) =>
    b.score - a.score ||
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (partialMatches.length) {
    const { pack, entry } = partialMatches[0];
    const document = await pack.getDocument(entry._id);
    itemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  itemCache.set(cacheKey, null);
  return null;
}


export async function findCanonicalItemDocument(
  name,
  type,
  { preferredRules = getWorldRulesYear() } = {}
) {
  const normalized = normalizeName(name);
  const normalizedPreferredRules = normalizeRulesYear(preferredRules) ?? getWorldRulesYear();
  const cacheKey = `${type}|${normalized}|${getLookupContextFingerprint(normalizedPreferredRules)}`;

  if (canonicalItemCache.has(cacheKey)) return canonicalItemCache.get(cacheKey);

  /*
   * Canonical equipment intentionally searches enabled compendiums before
   * World Items. For carried NPC gear, preferredRules is taken from the
   * original Actor item when available so a legacy NPC does not silently
   * change editions just because the world itself uses 2024 rules.
   */
  const matches = [];
  const indexes = (await loadItemIndexes())
    .filter(({ pack }) => isPackSourceEnabled(pack));

  for (const { pack, index } of indexes) {
    for (const entry of index) {
      if (entry.type !== type || normalizeName(entry.name) !== normalized) continue;
      matches.push({
        pack,
        entry,
        priority: getSourcePriority(pack, entry, normalizedPreferredRules)
      });
    }
  }

  matches.sort((a, b) =>
    a.priority - b.priority ||
    String(a.pack.collection).localeCompare(String(b.pack.collection))
  );

  if (matches.length) {
    const { pack, entry } = matches[0];
    const document = await pack.getDocument(entry._id);
    canonicalItemCache.set(cacheKey, document ?? null);
    return document ?? null;
  }

  const worldItem = game.items.find(item =>
    item.type === type && normalizeName(item.name) === normalized
  ) ?? null;

  canonicalItemCache.set(cacheKey, worldItem);
  return worldItem;
}

export function handleWorldItemCacheInvalidation(item) {
  if (!item?.parent) clearItemLookupCaches();
}

