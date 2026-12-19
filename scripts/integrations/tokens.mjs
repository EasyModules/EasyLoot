export function createTokenAccess({ game, canvas, CONST }) {
function hasNonGmOwner(actor) {
  if (!actor) return false;
  if (actor.hasPlayerOwner === true) return true;

  const ownership = actor.ownership ?? {};
  const ownerLevel = CONST.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
  return Object.entries(ownership).some(([userId, level]) => {
    if (userId === "default" || Number(level) < ownerLevel) return false;
    const user = game.users?.get(userId);
    return Boolean(user && !user.isGM);
  });
}

function isProtectedPlayerToken(token) {
  const actor = token?.actor;
  if (!actor) return false;
  return actor.type === "character" || hasNonGmOwner(actor);
}

// ============================================================
// PERSISTENT CONFIGURATION
// ============================================================

function resolveRequestedTokens(tokens = null) {
  if (!tokens) return [...(canvas?.tokens?.controlled ?? [])];

  const requested = Array.isArray(tokens) ? tokens : [tokens];

  return requested
    .map(token => {
      if (!token) return null;
      if (token.actor && token.document) return token;
      if (token.object?.actor && token.documentName === "Token") return token.object;
      if (typeof token === "string") return canvas?.tokens?.get(token) ?? null;
      if (token.id) return canvas?.tokens?.get(token.id) ?? token.object ?? null;
      return null;
    })
    .filter(Boolean);
}


return { hasNonGmOwner, isProtectedPlayerToken, resolveRequestedTokens };
}
