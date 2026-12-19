import { normalizeName } from "../core/normalization.mjs";
export function normalizeIdentityText(value) {
  return normalizeName(value)
    .replace(/\([^)]*\)/g, " ")
    .replace(/[-_/,:;]+/g, " ")
    .replace(/\b(?:legacy|classic|variant|2024|2014)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function containsIdentityTerm(text, term) {
  const normalizedTerm = normalizeIdentityText(term);
  if (!normalizedTerm) return false;
  return (` ${text} `).includes(` ${normalizedTerm} `);
}

