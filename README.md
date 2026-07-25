# EasyLoot 1.7.8

## Introduction

EasyLoot is part of the **EasyModules** suite.

EasyLoot is designed to make looting fast and effortless, allowing Game Masters to focus on the adventure instead of worrying about treasure, coins, or mundane equipment.

It automatically generates thematic loot based on a creature's name, type, and Challenge Rating (CR). It also preserves the creature's carried equipment, automatically filtering out attacks, skills, spells, and other non-item data.

Using the **Item Piles** module, EasyLoot creates an interactive Item Pile for every selected creature. The module also includes several configuration options to customize its behavior.

## Requirements

- Foundry Virtual Tabletop v14
- D&D 5e System 5.3 or newer
- Item Piles 3.3 or newer
- Item Piles: D&D 5e
- EasyModules Hub 1.2.1 or newer

## Installation and Setup

Install EasyLoot through Foundry VTT using this Manifest URL:

```text
https://raw.githubusercontent.com/EasyModules/EasyLoot/main/module.json
```

Then enable **EasyLoot** in a D&D 5e World. Foundry will prompt you to install or enable its required dependencies:

- **EasyModules**
- **Item Piles**
- **Item Piles: D&D 5e**

Once installed, EasyLoot automatically creates two World Macros:

- **EasyLoot** — Creates an interactive Item Pile with randomized loot based on your saved configuration.
- **EasyLoot – Test Possible Loot** — Forces the eligible chances for the selected creature to trigger, while respecting its detected profiles, modifiers, families, enabled categories, and item selections. It does not inject unrelated catalog items and is intended to inspect that creature’s contextual loot pool.

The EasyLoot configuration window can be accessed through the **EasyModules Hub**.

It is also available through the public API:

```js
await game.easyLoot.openConfiguration();
await game.easyLoot.configureAndGenerate();
```

## Usage

1. Open the configuration window and adjust the module settings as desired.
2. Select one or more creature tokens.
3. Run the **EasyLoot** macro created during installation or click **Generate Loot** from the **EasyModules Hub**.
4. EasyLoot creates an interactive Item Pile Actor, adds items and currency for players to collect, removes inherited token effects, and finally deletes the original token if that option is enabled. Tokens that generate no loot are deleted when token deletion is enabled, or preserved when that option is disabled.

### Currency behavior

Currency is not guaranteed. Eligible creatures have a base 70% chance to carry money, increased by 2% per CR and capped at 95%. The Game Master can choose a primary denomination or allow EasyLoot to select one contextually. Gold is the default primary currency.

Beasts and ordinary Elementals never generate loot. Intelligent genie families such as Djinni, Efreeti, Dao, and Marid are handled as explicit exceptions.


## Public API

EasyLoot exposes its API through `game.easyLoot` after the `ready` hook.

```js
await game.easyLoot.generate();
await game.easyLoot.openConfiguration();
await game.easyLoot.testDrops({ deleteTokens: false });
await game.easyLoot.configureAndGenerate();
```

The legacy `game.autoLoot` alias is retained for backward compatibility.

## Support

When reporting a problem, include your Foundry VTT version, D&D 5e system version, Item Piles version, the creature used for testing, and any relevant browser-console error.

## License

Copyright © 2026 EasyModules. All rights reserved. See [LICENSE](LICENSE).

Third-party attribution and trademark notices are available in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

EasyLoot is an independent module and is not affiliated with or endorsed by Foundry Gaming LLC, Wizards of the Coast LLC, or the Item Piles developers.

## Compatibility Strategy

EasyLoot 1.7.8 isolates its integrations behind small compatibility boundaries:

- Foundry dialogs prefer `DialogV2` and retain the legacy `Dialog` fallback.
- Item Piles calls are validated before generation starts.
- D&D 5e spell-scroll conversion is feature-detected at runtime.
- Compendium indexes are loaded once per cycle, protected against concurrent requests, and invalidated when Items or compendiums change.
- Item lookup prefers exact names and uses conservative word-boundary matching for fallbacks.

Major Foundry, D&D 5e, or Item Piles releases should still be tested before the manifest's verified versions are increased. See `COMPATIBILITY.md` for the detailed risk assessment.
## Creature intelligence

EasyLoot combines creature family, structured subtype/species data, and role words in the actor name. Family matches establish the primary loot identity, while titles such as Captain, Shaman, Alchemist, or Herbalist add lower-weight secondary profiles. This allows third-party variants such as Orc Shaman, Goblin Pirate Captain, Dryad Herbalist, or Duergar Master Smith to receive thematic loot without requiring an exact SRD actor match.



## Wealth Level

The configuration window includes a global Wealth Level control. It scales the amount of generated currency: Very Low 50%, Low 75%, Normal 100%, High 125%, and Very High 150%. It does not change the chance that valuables appear; instead, it biases gems, rings, and necklaces toward lower-value results at low settings and higher-value results at high settings. Normal is the default.


## Loot pickup

EasyLoot-generated piles use Item Piles' native **Take All Items** control. It transfers the pile's items and currencies through Item Piles' supported workflow. Individual item and currency controls remain available when players want to take only part of the loot.
