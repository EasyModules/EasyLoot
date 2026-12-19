import { DEFAULT_LOOT_ICON } from "./constants.mjs";
export function normalizeLootIcon(value) {
  const path = String(value ?? "").trim();
  // Migrate the former core bag default to the module-owned EasyLoot artwork.
  if (!path || path === "icons/svg/item-bag.svg") return DEFAULT_LOOT_ICON;
  return path;
}

export function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}


export function normalizeName(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeCR(value) {
  if (typeof value === "number") {
    return value;
  }

  const text = String(value ?? "0").trim();

  if (text.includes("/")) {
    const [numerator, denominator] =
      text.split("/").map(Number);

    return denominator
      ? numerator / denominator
      : 0;
  }

  const parsed = Number(text);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

