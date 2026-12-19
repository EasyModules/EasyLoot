import { normalizeName } from "../core/normalization.mjs";
const ICON_FOLDERS = {
  gem: "icons/commodities/gems",
  ring: "icons/equipment/finger",
  necklace: "icons/equipment/neck"
};

export const ICON_FALLBACKS = {
  gem: "icons/commodities/gems/gem-faceted-round-white.webp",
  ring: "icons/equipment/finger/ring-band-copper.webp",
  necklace: "icons/equipment/neck/necklace-simple-stone.webp"
};

const GEM_COLOR_HINTS = {
  azurite: ["blue", "azure"],
  "banded agate": ["agate", "striped", "banded", "brown"],
  "blue quartz": ["blue", "cyan", "quartz"],
  "eye agate": ["agate", "eye", "brown"],
  hematite: ["black", "gray", "grey", "metal"],
  "lapis lazuli": ["lapis", "blue", "gold"],
  malachite: ["green", "emerald"],
  "moss agate": ["green", "moss", "agate"],
  obsidian: ["black", "dark"],
  rhodochrosite: ["pink", "rose", "red"],
  "tiger eye": ["amber", "brown", "gold", "yellow"],
  turquoise: ["turquoise", "cyan", "teal", "blue"],
  bloodstone: ["blood", "red", "green"],
  carnelian: ["orange", "red", "amber"],
  chalcedony: ["white", "pale", "blue"],
  chrysoprase: ["green", "apple"],
  citrine: ["yellow", "gold", "amber"],
  jasper: ["red", "brown"],
  moonstone: ["moon", "white", "blue", "pale"],
  onyx: ["onyx", "black", "dark"],
  quartz: ["quartz", "white", "clear", "crystal"],
  sardonyx: ["red", "brown", "onyx"],
  "star rose quartz": ["rose", "pink", "quartz"],
  zircon: ["clear", "white", "blue"],
  amber: ["amber", "orange", "gold"],
  amethyst: ["amethyst", "purple", "violet"],
  chrysoberyl: ["yellow", "green", "gold"],
  coral: ["coral", "red", "pink"],
  garnet: ["garnet", "red", "dark"],
  jade: ["jade", "green"],
  jet: ["black", "dark"],
  pearl: ["pearl", "white", "round"],
  spinel: ["spinel", "red", "blue"],
  tourmaline: ["tourmaline", "pink", "green"],
  alexandrite: ["purple", "green"],
  aquamarine: ["aquamarine", "cyan", "blue"],
  "black pearl": ["pearl", "black", "dark"],
  "blue spinel": ["blue", "spinel"],
  peridot: ["peridot", "green", "lime"],
  topaz: ["topaz", "yellow", "gold", "blue"],
  "black opal": ["opal", "black", "dark"],
  "blue sapphire": ["sapphire", "blue"],
  emerald: ["emerald", "green"],
  "fire opal": ["opal", "fire", "orange", "red"],
  opal: ["opal", "white", "rainbow"],
  "star ruby": ["ruby", "red", "star"],
  "star sapphire": ["sapphire", "blue", "star"],
  "yellow sapphire": ["sapphire", "yellow", "gold"],
  "black sapphire": ["sapphire", "black", "dark"],
  diamond: ["diamond", "white", "clear"],
  jacinth: ["orange", "red", "amber"],
  ruby: ["ruby", "red"]
};

const iconLibrary = {
  loaded: false,
  loading: null,
  files: { gem: [], ring: [], necklace: [] },
  neutral: { ...ICON_FALLBACKS }
};

export function iconFileText(path) {
  const filename = String(path ?? "").split("/").at(-1) ?? "";
  return normalizeName(filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
}

export async function browseIconFolder(path, depth = 0) {
  if (depth > 3) return [];

  const Picker = foundry?.applications?.apps?.FilePicker ?? globalThis.FilePicker;

  if (!Picker?.browse) return [];

  try {
    const result = await Picker.browse("public", path, {
      extensions: [".webp", ".png", ".jpg", ".jpeg", ".svg"]
    });

    const files = Array.isArray(result?.files) ? result.files : [];
    const dirs = Array.isArray(result?.dirs) ? result.dirs : [];
    const nested = await Promise.all(dirs.map(dir => browseIconFolder(dir, depth + 1)));
    return [...files, ...nested.flat()];
  } catch {
    return [];
  }
}

export function chooseNeutralIcon(kind, files) {
  const hints = kind === "gem"
    ? ["gem", "faceted", "round", "white", "clear", "crystal"]
    : kind === "ring"
      ? ["ring", "band", "simple", "plain"]
      : ["necklace", "simple", "plain", "stone", "cord"];

  let best = null;
  let bestScore = 0;

  for (const file of files) {
    const text = iconFileText(file);
    let score = 0;
    for (const hint of hints) if (text.includes(hint)) score += 2;
    if (text.includes("demonic") || text.includes("skull") || text.includes("magic")) score -= 4;
    if (score > bestScore) {
      best = file;
      bestScore = score;
    }
  }

  return best ?? ICON_FALLBACKS[kind];
}

export async function preloadVisualIcons() {
  if (iconLibrary.loaded) return;
  if (iconLibrary.loading) return iconLibrary.loading;

  iconLibrary.loading = (async () => {
    for (const [kind, folder] of Object.entries(ICON_FOLDERS)) {
      const files = await browseIconFolder(folder);
      iconLibrary.files[kind] = [...new Set(files)];
      iconLibrary.neutral[kind] = chooseNeutralIcon(kind, iconLibrary.files[kind]);
    }
    iconLibrary.loaded = true;
  })().finally(() => {
    iconLibrary.loading = null;
  });

  return iconLibrary.loading;
}

export function scoreIcon(file, exactTerms, relatedTerms) {
  const text = iconFileText(file);
  let score = 0;

  for (const term of exactTerms) {
    const normalized = normalizeName(term);
    if (!normalized) continue;
    if (text === normalized) score += 30;
    else if (text.includes(normalized)) score += 18;
  }

  for (const term of relatedTerms) {
    const normalized = normalizeName(term);
    if (normalized && text.includes(normalized)) score += 4;
  }

  return score;
}

export function resolveCoreIcon(kind, itemName) {
  const files = iconLibrary.files[kind] ?? [];
  const normalizedName = normalizeName(itemName)
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(ring|necklace)\b/g, "")
    .trim();

  let exactTerms = [normalizedName];
  let relatedTerms = [];

  if (kind === "gem") {
    relatedTerms = GEM_COLOR_HINTS[normalizedName] ?? [];
  } else if (kind === "ring") {
    relatedTerms = normalizedName.includes("gold")
      ? ["gold", "golden"]
      : normalizedName.includes("silver")
        ? ["silver", "white"]
        : normalizedName.includes("copper")
          ? ["copper", "orange", "brown"]
          : ["bronze", "brown", "copper"];
  } else if (kind === "necklace") {
    relatedTerms = GEM_COLOR_HINTS[normalizedName] ?? [normalizedName];
  }

  let best = null;
  let bestScore = 0;
  for (const file of files) {
    const score = scoreIcon(file, exactTerms, relatedTerms);
    if (score > bestScore) {
      best = file;
      bestScore = score;
    }
  }

  // Require a meaningful match; otherwise use the neutral fallback icon.
  return bestScore >= 4 ? best : iconLibrary.neutral[kind] ?? ICON_FALLBACKS[kind];
}

// ============================================================
// CURRENCY BY CR — BASE VALUE IN GP
// ============================================================

