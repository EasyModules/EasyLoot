import { MODULE_ID } from "../core/constants.mjs";
import { format } from "./localization.mjs";
import { getLootIcon } from "./loot-settings.mjs";
export async function resolvePileToken(result) {
  if (!result) return null;

  if (typeof result === "string") {
    return fromUuid(result);
  }

  if (
    result.documentName === "Token"
  ) {
    return result;
  }

  if (
    result.document?.documentName ===
    "Token"
  ) {
    return result.document;
  }

  const uuid =
    result.tokenUuid ??
    result.uuid ??
    result.token?.uuid ??
    null;

  if (uuid) {
    return fromUuid(uuid);
  }

  return result;
}

export async function createEmptyPile(token, { placeBelow = false, lootIcon = getLootIcon(), deleteWhenEmpty = true } = {}) {
  const api =
    game.itempiles.API;

  const flags = {
    [MODULE_ID]: {
      sourceTokenId: token.id,
      sourceActorId:
        token.actor?.id ?? null,
      sourceName: token.name,
      itemPileRole: "loot"
    }
  };

  const gridSize = Number(canvas?.grid?.size ?? canvas?.scene?.grid?.size ?? 100) || 100;
  const tokenHeight = Number(token.document.height ?? 1) || 1;
  const pilePosition = {
    x: token.document.x,
    y: placeBelow
      ? token.document.y + (tokenHeight * gridSize)
      : token.document.y
  };

  const result =
    await api.createItemPile({
      sceneId: canvas.scene.id,

      position: pilePosition,

      actorOverrides: {
        name: format("EASYLOOT.Pile.Name", { name: token.name }),
        img: lootIcon,
        prototypeToken: {
          name: format("EASYLOOT.Pile.Name", { name: token.name }),
          texture: {
            src: lootIcon,
            scaleX: 1,
            scaleY: 1
          },
          width: 0.6,
          height: 0.6
        },
        flags,
        system: {
          attributes: {
            hp: {
              value: 1,
              max: 1,
              temp: 0,
              tempmax: 0
            }
          }
        }
      },

      tokenOverrides: {
        name: format("EASYLOOT.Pile.Name", { name: token.name }),

        texture: {
          src: lootIcon,
          scaleX: 1,
          scaleY: 1
        },

        width: 0.6,
        height: 0.6,

        elevation:
          token.document.elevation ?? 0,

        disposition:
          CONST.TOKEN_DISPOSITIONS.NEUTRAL,

        displayName:
          CONST.TOKEN_DISPLAY_MODES.HOVER,

        actorLink: false,
        flags
      },

      itemPileFlags: {
        enabled: true,
        type: "pile",
        deleteWhenEmpty: Boolean(deleteWhenEmpty),
        displayOne: false,
        displayItemTypes: false,
        canStackItems: true,
        shareItemsEnabled: false,
        shareCurrenciesEnabled: false,
        takeAllEnabled: true,
        splitAllEnabled: false
      }
    });

  return resolvePileToken(result);
}


export function easyLootPileMetadata(sourceToken, { generated = true, rewardDecision } = {}) {
  return {
    sourceTokenId: sourceToken?.id ?? null,
    sourceActorId: sourceToken?.actor?.id ?? null,
    sourceName: sourceToken?.name ?? null,
    itemPileRole: "loot",
    generated: Boolean(generated),
    ...(rewardDecision ? { rewardDecision } : {})
  };
}

export async function markEasyLootPile(pile, sourceToken, options = {}) {
  const tokenDocument = getPileTokenDocument(pile);
  const actor = getPileActor(pile);
  const metadata = easyLootPileMetadata(sourceToken, options);

  if (tokenDocument?.setFlag) {
    for (const [key, value] of Object.entries(metadata)) {
      await tokenDocument.setFlag(MODULE_ID, key, value);
    }
  }

  if (actor?.setFlag) {
    for (const [key, value] of Object.entries(metadata)) {
      try {
        await actor.setFlag(MODULE_ID, key, value);
      } catch (error) {
        console.debug(`EasyLoot | Could not mirror ${key} flag to the pile actor.`, error);
      }
    }
  }

  return pile;
}

export function getPileActor(pile) {
  return (
    pile?.actor ??
    pile?.document?.actor ??
    pile?.object?.actor ??
    null
  );
}

export function getPileTokenDocument(pile) {
  if (pile?.documentName === "Token") return pile;
  if (pile?.document?.documentName === "Token") return pile.document;
  if (pile?.object?.document?.documentName === "Token") return pile.object.document;
  if (pile?.token?.documentName === "Token") return pile.token;
  return null;
}

export async function enforcePileAppearance(pile, lootIcon = getLootIcon()) {
  const pileDocument = getPileTokenDocument(pile);
  const pileActor = getPileActor(pile);
  const pileName = pileDocument?.name ?? pileActor?.name ?? "Loot";

  const actorUpdate = {
    img: lootIcon,
    "prototypeToken.name": pileName,
    "prototypeToken.texture.src": lootIcon,
    "prototypeToken.texture.scaleX": 1,
    "prototypeToken.texture.scaleY": 1,
    "prototypeToken.width": 0.6,
    "prototypeToken.height": 0.6,
    "system.attributes.hp.value": 1,
    "system.attributes.hp.max": 1,
    "system.attributes.hp.temp": 0,
    "system.attributes.hp.tempmax": 0
  };

  const tokenUpdate = {
    name: pileName,
    "texture.src": lootIcon,
    "texture.scaleX": 1,
    "texture.scaleY": 1,
    width: 0.6,
    height: 0.6
  };

  if (pileActor?.update) {
    try {
      await pileActor.update(actorUpdate);
    } catch {
    }
  }

  if (pileDocument?.update) {
    await pileDocument.update(tokenUpdate);
  }

  await new Promise(resolve => requestAnimationFrame(resolve));
  const liveDocument = pileDocument?.id
    ? canvas?.tokens?.get(pileDocument.id)?.document ?? pileDocument
    : pileDocument;

  if (liveDocument?.update && liveDocument.texture?.src !== lootIcon) {
    await liveDocument.update(tokenUpdate);
  }
}

/*
 * Item Piles must not inherit Prone, Dead, overlays, or other combat visuals.
 */
export async function cleanPileState(pile) {
  const pileDocument =
    pile?.documentName === "Token"
      ? pile
      : pile?.document?.documentName === "Token"
        ? pile.document
        : pile?.object?.document ?? null;

  const pileActor = getPileActor(pile);

  if (pileActor?.effects?.size) {
    await pileActor.deleteEmbeddedDocuments(
      "ActiveEffect",
      [...pileActor.effects].map(effect => effect.id)
    );
  }

  if (pileDocument?.update) {
    await pileDocument.update({
      effects: [],
      overlayEffect: null
    });
  }

  const combatant =
    pileDocument?.combatant ??
    canvas.tokens?.get(pileDocument?.id)?.combatant ??
    null;

  if (combatant) {
    await combatant.delete();
  }
}

export function prepareItemPilePayload(entries) {
  const prepared = entries.map(entry => ({
    entry,
    item: foundry.utils.deepClone(entry.item),
    temporaryId: foundry.utils.randomID()
  }));

  /*
   * Item Piles remaps valid incoming IDs to final embedded Item IDs and knows
   * how to transform dnd5e container references. EasyLoot therefore gives the
   * whole batch unique temporary IDs and reconstructs any Actor inventory
   * hierarchy before handing it off. This avoids orphaned system.container
   * references when source Item IDs were stripped during cloning.
   */
  const sourceToTemporary = new Map();
  for (const record of prepared) {
    const sourceId = String(record.entry.sourceItemId ?? "").trim();
    if (sourceId && !sourceToTemporary.has(sourceId)) {
      sourceToTemporary.set(sourceId, record.temporaryId);
    }
    record.item._id = record.temporaryId;
  }

  for (const record of prepared) {
    const originalContainer = String(record.entry.sourceContainerId ?? "").trim();
    const mappedContainer = originalContainer
      ? sourceToTemporary.get(originalContainer) ?? ""
      : "";

    if (foundry.utils.hasProperty(record.item, "system.container") || originalContainer) {
      foundry.utils.setProperty(record.item, "system.container", mappedContainer);
    }
  }

  return prepared.map(({ entry, item }) => ({
    item,
    quantity: Math.max(1, Number(entry.quantity) || 1)
  }));
}

export async function addItemsToPile(
  pile,
  entries
) {
  if (!entries.length) return [];

  const payload = prepareItemPilePayload(entries);
  return game.itempiles.API.addItems(pile, payload);
}

export async function addCoinsToPile(
  pile,
  coins
) {
  const currencyString = ["pp", "gp", "ep", "sp", "cp"]
    .filter(key => Number(coins[key]) > 0)
    .map(key => `${Math.max(0, Math.floor(Number(coins[key])))}${key}`)
    .join(" ");

  if (!currencyString) return;

  await game.itempiles.API.addCurrencies(
    pile,
    currencyString
  );
}

