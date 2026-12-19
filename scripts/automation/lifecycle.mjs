export function createLootAutomation({ game, canvas, foundry, Hooks, console, getSavedConfiguration, isProtectedPlayerToken, generateLoot }) {
const automaticDeathHpCache = new Map();
const automaticDeathProcessing = new Set();
const combatEndSnapshots = new Map();

function actorHpValue(actor) {
  const value = Number(actor?.system?.attributes?.hp?.value);
  return Number.isFinite(value) ? value : null;
}

function updateTouchesHpValue(changes) {
  if (!changes || typeof changes !== "object") return false;
  return foundry.utils.hasProperty(changes, "system.attributes.hp.value");
}

function isAutomaticLootExecutor() {
  if (!game.user?.isGM) return false;

  const activeGm = game.users?.activeGM;
  if (activeGm) return activeGm.id === game.user.id;

  const activeGms = [...(game.users ?? [])]
    .filter(user => user?.active && user?.isGM)
    .sort((left, right) => String(left.id).localeCompare(String(right.id)));

  return activeGms[0]?.id === game.user.id;
}

function rememberAutomaticLootActorHp(actor) {
  if (!actor?.uuid) return;
  const hp = actorHpValue(actor);
  if (hp === null) return;
  automaticDeathHpCache.set(actor.uuid, hp);
}

function refreshAutomaticLootHpCache() {
  if (!canvas?.ready) return;
  for (const token of canvas.tokens?.placeables ?? []) {
    rememberAutomaticLootActorHp(token?.actor);
  }
}

function getCanvasTokensForActor(actor) {
  if (!actor || !canvas?.ready) return [];

  const syntheticTokenDocument = actor.token;
  if (syntheticTokenDocument?.object) return [syntheticTokenDocument.object];

  return [...(canvas.tokens?.placeables ?? [])]
    .filter(token => token?.actor?.id === actor.id);
}

async function processAutomaticLootDeath(actor, previousHp) {
  if (!isAutomaticLootExecutor()) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "death") return;

  const currentHp = actorHpValue(actor);
  if (previousHp === null || currentHp === null) return;
  if (!(previousHp > 0 && currentHp <= 0)) return;

  const candidates = getCanvasTokensForActor(actor);
  if (!candidates.length) return;

  // Linked Actors can back multiple scene tokens. A single HP change may therefore
  // represent more than one token, so automatic generation stays conservative.
  if (candidates.some(token => token?.document?.actorLink)) {
    console.warn(
      `EasyLoot | Automatic loot skipped for linked Actor "${actor.name}". ` +
      "Use manual generation for linked tokens."
    );
    return;
  }

  for (const token of candidates) {
    if (!token?.document?.uuid) continue;

    const key = token.document.uuid;
    if (automaticDeathProcessing.has(key)) continue;
    if (isProtectedPlayerToken(token)) continue;

    automaticDeathProcessing.add(key);
    try {
      await generateLoot({ tokens: [token] });
    } catch (error) {
      console.error(`EasyLoot | Automatic loot failed for "${token.name}".`, error);
    } finally {
      automaticDeathProcessing.delete(key);
    }
  }
}

Hooks.on("updateActor", (actor, changes) => {
  if (!updateTouchesHpValue(changes)) return;

  const previousHp = automaticDeathHpCache.get(actor.uuid);
  rememberAutomaticLootActorHp(actor);
  if (previousHp === undefined) return;

  void processAutomaticLootDeath(actor, previousHp);
});

function snapshotCombatEndCandidates(combat) {
  if (!combat?.id || !isAutomaticLootExecutor()) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "combat-end") return;

  const tokens = [];
  for (const combatant of combat.combatants ?? []) {
    const tokenDocument = combatant?.token;
    const token = tokenDocument?.object ?? canvas.tokens?.get(tokenDocument?.id ?? combatant?.tokenId);
    if (!token?.actor || !token?.document?.uuid) continue;
    tokens.push(token);
  }

  combatEndSnapshots.set(combat.id, tokens);
}

async function processCombatEndLoot(combat) {
  if (!combat?.id || !isAutomaticLootExecutor()) return;

  const candidates = combatEndSnapshots.get(combat.id) ?? [];
  combatEndSnapshots.delete(combat.id);
  if (!candidates.length) return;

  const configuration = getSavedConfiguration();
  if (configuration.automaticLootMode !== "combat-end") return;

  for (const token of candidates) {
    const actor = token?.actor;
    const document = token?.document;
    if (!actor || !document?.uuid) continue;
    if (isProtectedPlayerToken(token)) continue;

    // Linked Actors can represent more than one token. Keep automatic generation
    // conservative and require manual generation for these cases.
    if (document.actorLink) {
      console.warn(
        `EasyLoot | End-of-combat loot skipped for linked Actor "${actor.name}". ` +
        "Use manual generation for linked tokens."
      );
      continue;
    }

    if ((actorHpValue(actor) ?? 1) > 0) continue;

    const key = document.uuid;
    if (automaticDeathProcessing.has(key)) continue;

    automaticDeathProcessing.add(key);
    try {
      await generateLoot({ tokens: [token] });
    } catch (error) {
      console.error(`EasyLoot | End-of-combat loot failed for "${token.name}".`, error);
    } finally {
      automaticDeathProcessing.delete(key);
    }
  }
}

Hooks.on("preDeleteCombat", combat => {
  snapshotCombatEndCandidates(combat);
});

Hooks.on("deleteCombat", combat => {
  void processCombatEndLoot(combat);
});

Hooks.on("createToken", tokenDocument => {
  rememberAutomaticLootActorHp(tokenDocument?.actor);
});

Hooks.on("canvasReady", refreshAutomaticLootHpCache);


return { actorHpValue, updateTouchesHpValue, isAutomaticLootExecutor, rememberAutomaticLootActorHp, refreshAutomaticLootHpCache, getCanvasTokensForActor, processAutomaticLootDeath, snapshotCombatEndCandidates, processCombatEndLoot, inspectState: () => ({ processing: automaticDeathProcessing.size, snapshots: combatEndSnapshots.size, hp: automaticDeathHpCache.size }) };
}
