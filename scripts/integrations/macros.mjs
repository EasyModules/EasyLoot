import { MODULE_ID } from "../core/constants.mjs";
export function createManagedMacros({ game, Macro, getLootIcon, localize }) {
async function ensureWorldMacros() {
  if (!game.user.isGM) return;

  const definitions = [
    {
      key: "generate",
      name: "EasyLoot",
      img: getLootIcon(),
      command: "await game.easyLoot.generate();"
    },
    {
      key: "test-drops",
      legacyKeys: ["all-possible-loot-preview"],
      name: localize("EASYLOOT.Macros.TestAllDrops"),
      img: "icons/tools/scribal/magnifying-glass.webp",
      command: "await game.easyLoot.testDrops({ deleteTokens: false });"
    }
  ];

  for (const definition of definitions) {
    const acceptedKeys = [definition.key, ...(definition.legacyKeys ?? [])];
    const existing = game.macros.find(macro =>
      acceptedKeys.includes(macro.getFlag(MODULE_ID, "managedMacro"))
    );

    const data = {
      name: definition.name,
      type: "script",
      scope: "global",
      img: definition.img,
      command: definition.command,
      flags: {
        [MODULE_ID]: {
          managedMacro: definition.key
        }
      }
    };

    if (existing) {
      const needsUpdate =
        existing.name !== data.name ||
        existing.type !== data.type ||
        existing.scope !== data.scope ||
        existing.img !== data.img ||
        existing.command !== data.command;

      if (needsUpdate) await existing.update(data);
      continue;
    }

    await Macro.create(data);
  }
}


// ============================================================
// AUTOMATIC LOOT ON DEATH
// ============================================================


return ensureWorldMacros;
}
