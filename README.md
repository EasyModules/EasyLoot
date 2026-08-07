Follow for more... https://www.patreon.com/EasyModules

# EasyLoot

EasyLoot is a free module in the **EasyModules** suite for Foundry Virtual Tabletop. It generates immersive, configurable loot tailored to each creature's name, type, family, role, and Challenge Rating, allowing Game Masters to keep encounters moving without manually preparing every reward.

EasyLoot preserves eligible equipment carried by the creature while filtering attacks, spells, skills, and other non-loot data. Generated rewards are converted into interactive piles through **Item Piles**, ready for players to inspect and collect.

## Features

- Contextual loot based on creature identity, type, family, role, and Challenge Rating.
- Modern tabbed configuration interface with the same visual language as the current EasyModules suite.
- Configurable currency, valuables, supplies, tools, miscellaneous items, narrative hooks, potions, and spell scrolls.
- Preservation of eligible carried equipment with automatic filtering of non-loot entries.
- Creature-specific rules and exceptions for thematic results.
- Adjustable global Wealth Level.
- Optional deletion of the original token after successful pile creation.
- Managed macros for normal generation and contextual loot-pool testing.
- Native Item Piles interaction, including its supported item and currency collection workflow.
- Centralized configuration and launch controls through the EasyModules Hub.

## Requirements

- Foundry Virtual Tabletop v13 through v14 (verified on v14.364)
- D&D 5e System 5.3 or newer
- EasyModules Hub 1.0.6 or newer (required)
- Item Piles 3.3 or newer
- Item Piles: D&D 5e

## Installation

Install EasyLoot through Foundry VTT using this manifest URL:

```text
https://github.com/EasyModules/EasyLoot/releases/latest/download/module.json
```

Enable **EasyLoot** in a D&D 5e world. Foundry will prompt you to install or enable its required dependencies when available:

- **EasyModules Hub**
- **Item Piles**
- **Item Piles: D&D 5e**

## Getting Started

When the module is enabled, EasyLoot creates or updates two world macros:

- **EasyLoot** — Generates randomized contextual loot using the saved configuration.
- **EasyLoot – Test Possible Loot** — Forces eligible chances for the selected creature while respecting its detected profiles, modifiers, families, enabled categories, and item selections. It is intended for inspecting that creature's contextual loot pool.

To generate loot:

1. Open EasyLoot settings from the **EasyModules Hub** and adjust the configuration as needed.
2. Select one or more creature tokens.
3. Run the **EasyLoot** macro or use **Generate Loot** from the Hub.
4. EasyLoot creates an interactive Item Pile, transfers eligible items and generated currency, removes inherited token effects, and optionally deletes the original token after successful completion.

If a creature generates no loot, the token is deleted only when token deletion is enabled.

## Loot Intelligence

EasyLoot combines structured creature data with words found in the actor's name. Creature families establish the main loot identity, while roles such as Captain, Shaman, Alchemist, Herbalist, or Smith can add lower-weight secondary profiles. This supports official and third-party variants without requiring an exact actor-name match.

Beasts and ordinary Elementals do not generate loot. Intelligent genie families such as Djinni, Efreeti, Dao, and Marid are handled as explicit exceptions.

## Currency and Wealth

Currency is not guaranteed. Eligible creatures have a base 70% chance to carry money, increased by 2% per CR and capped at 95%. The Game Master may choose a primary denomination or allow EasyLoot to select one contextually. Gold is the default primary currency.

The global **Wealth Level** setting scales generated currency:

- Very Low — 50%
- Low — 75%
- Normal — 100%
- High — 125%
- Very High — 150%

Wealth Level also biases gems, rings, and necklaces toward lower- or higher-value results without changing their base appearance chance.

## Public API

EasyLoot exposes its supported API through `game.easyLoot` after the `ready` hook:

```js
await game.easyLoot.generate();
await game.easyLoot.openConfiguration();
await game.easyLoot.testDrops({ deleteTokens: false });
await game.easyLoot.configureAndGenerate();
```

The legacy `game.autoLoot` alias remains available for backward compatibility.

## Compatibility

EasyLoot supports Foundry VTT v13 through v14 and is verified against v14.364. The v13 compatibility path uses the same guarded public APIs and fallbacks.

EasyLoot isolates its external integrations behind compatibility boundaries:

- Foundry dialogs prefer `DialogV2` and retain a legacy `Dialog` fallback.
- Item Piles APIs are validated before source tokens are modified.
- D&D 5e spell-scroll conversion is detected at runtime.
- Compendium indexes are cached per cycle and invalidated when relevant Items or compendiums change.
- Exact item-name matches are preferred, with conservative word-boundary fallback matching.

Major Foundry, D&D 5e, or Item Piles releases should be regression-tested before verified compatibility versions are increased. See [COMPATIBILITY.md](COMPATIBILITY.md) for the detailed assessment.

## Support

Report problems through the [EasyLoot issue tracker](https://github.com/EasyModules/EasyLoot/issues). Include the Foundry VTT version, D&D 5e system version, Item Piles version, the creature used for testing, and any relevant browser-console error.

## Development

EasyLoot is developed and maintained by EasyModules with AI-assisted implementation and code review. Release decisions, testing, licensing, and maintenance remain the responsibility of EasyModules.

## License and Third-Party Notices

Copyright © 2026 EasyModules. Distributed under the **EasyModules Software License — Version 1.0**. See [LICENSE](LICENSE).

Third-party attribution and trademark notices are available in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

EasyLoot is an independent module and is not affiliated with or endorsed by Foundry Gaming LLC, Wizards of the Coast LLC, or the Item Piles developers.
