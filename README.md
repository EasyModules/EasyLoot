Follow for more... https://www.patreon.com/EasyModules

# EasyLoot

EasyLoot is a free module in the **EasyModules** suite for Foundry Virtual Tabletop. It generates immersive, configurable loot tailored to each creature's name, type, family, role, and Challenge Rating, allowing Game Masters to keep encounters moving without manually preparing every reward.

EasyLoot preserves eligible equipment carried by the creature while filtering attacks, spells, skills, and other non-loot data. Generated rewards are placed in an interactive loot pile through **Item Piles**, ready for players to inspect and collect.

## Features

Development loot policy now connects additional recognition to generation. Classes/roles expand existing profiles; treasure tags, ranks and habitat/affinities guide eligible choices; generated documents may carry inferred language context. Legendary/Lair bosses receive bounded currency/quality bonuses and an enabled-category minimum. Inspect `game.easyLoot.getLootPolicy(actor)` for decisions and `game.easyLoot.getLootIdentity(actor).recognition` for source evidence/conflicts. See [stage 3 behavior and validation](docs/LOOT_CONTEXTO_ETAPA_3.md).

Development identity diagnostics include five structured Actor signal groups under `game.easyLoot.getLootIdentity(actor).signals`: treasure, legendary/lair, class/spellcasting, communication and habitat. See [original signal reader](docs/CINCO_SINAIS_ACTOR.md) and the stage 3 policy above for current generation behavior.

Development on `feature/easyloot-2.0` now loads through `scripts/main.mjs`, with pure foundations in `scripts/core/`, creature identity in `scripts/identity/` and item/gear/Item Piles adapters in `scripts/integrations/`. Category generators now live in `scripts/generators/`; planning, materialization and coordination live in `scripts/services/`. The published release remains 1.0.4. UI lives in `scripts/ui/`, automation in `scripts/automation/`, and hook/API registration in `scripts/bootstrap.mjs`; `runtime.mjs` composes dependencies. See [stage 6 validation](docs/ETAPA_6_INTERFACE_AUTOMACAO.md). See [test instructions](tests/README.md) and the [stage 4 validation notes](docs/ETAPA_4_INTEGRACOES.md).

- Contextual loot based on creature identity, type, family, role, and Challenge Rating.
- Modern tabbed configuration interface with the same visual language as the current EasyModules suite.
- Configurable currency, valuables, supplies, tools, miscellaneous items, narrative hooks, potions, and spell scrolls.
- Preservation of eligible carried equipment with native D&D 5e 5.3+ NPC Gear support and automatic filtering of non-loot entries.
- Creature-specific rules and exceptions for thematic results.
- Adjustable global Wealth Level.
- Interactive Item Piles for generated loot and preserved eligible equipment.
- Optional deletion of the original token after the new loot pile has been created successfully.
- Optional automatic loot generation **Immediately on Death** or **When Combat Ends**, disabled by default.
- Player characters and Actors owned by non-GM users are protected from EasyLoot processing.
- Conservative automatic handling of linked Actors to avoid ambiguous multi-token duplication.
- Single-GM automatic execution safeguards to prevent duplicate piles when multiple GMs are connected.
- Managed macros for normal generation and contextual loot-pool testing.
- Native Item Piles interaction, including its supported item and currency collection workflow.
- Namespaced pile metadata for safe integrations with other EasyModules.
- Optional centralized configuration and launch controls through the EasyModules Hub.

## Requirements

- Foundry Virtual Tabletop v13 through v14 (verified on v14.367)
- D&D 5e System 5.3 or newer (verified on 6.0.3)
- Item Piles 3.3 or newer
- Item Piles: D&D 5e

EasyModules Hub 1.0.8 or newer is optional. When present, it provides centralized launch and configuration controls, but EasyLoot does not require it to install or run.

## Installation

Install EasyLoot through Foundry VTT using this manifest URL:

```text
https://github.com/EasyModules/EasyLoot/releases/latest/download/module.json
```

Enable **EasyLoot** in a D&D 5e world. Foundry will prompt you to install or enable its required runtime dependencies when available:

- **Item Piles**
- **Item Piles: D&D 5e**

## Getting Started

When the module is enabled, EasyLoot creates or updates two world macros:

- **EasyLoot** — Generates randomized contextual loot using the saved configuration.
- **EasyLoot – Test Possible Loot** — Forces eligible chances for the selected creature while respecting its detected profiles, modifiers, families, enabled categories, and item selections. It is intended for inspecting that creature's contextual loot pool and does not delete the source token by default.

To generate loot manually:

1. Open EasyLoot settings from **Game Settings → Configure Settings → EasyLoot Configuration**, or from the optional **EasyModules Hub**, and adjust the configuration as needed.
2. Select one or more creature tokens.
3. Run the **EasyLoot** macro, or use **Generate Loot** from the optional Hub integration.
4. EasyLoot creates an Item Pile containing the curated loot.
5. If **Delete the original token after loot is generated** is enabled, the source token is removed only after pile creation and population complete successfully.

Eligible creatures that generate no items and no currency still create an empty searchable pile. Source-token handling follows the configured deletion option.

## Automatic Loot

Automatic generation is optional and defaults to **Off**. It uses Foundry document hooks and does not require Midi-QOL.

- **Off** — EasyLoot only runs when invoked manually.
- **Immediately on Death** — Generates loot when an eligible creature's HP changes from above 0 to 0 or lower.
- **When Combat Ends** — Waits until the Combat document is ended, then processes eligible combatants that are still at 0 HP or lower.

Automatic processing is intentionally conservative:

- Player characters and Actors owned by non-GM users are never processed automatically.
- Linked Actors are skipped because one Actor may represent multiple scene tokens; they remain available for manual generation.
- When multiple GMs are connected, only one active GM executes an automatic loot event.
- The configured source-token deletion option is respected after successful pile creation.

Worlds using the older automatic-death boolean setting are migrated automatically to the equivalent new mode.

## Loot Intelligence

EasyLoot combines structured creature data with words found in the actor's name. Creature families establish the main loot identity, while roles such as Captain, Shaman, Alchemist, Herbalist, or Smith can add lower-weight secondary profiles. This supports official and third-party variants without requiring an exact actor-name match.

Beasts and ordinary Elementals do not generate loot. Intelligent genie families such as Djinni, Efreeti, Dao, and Marid are handled as explicit exceptions. Eligible creatures that simply roll no items or currency still create an empty searchable loot pile.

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

EasyLoot supports Foundry VTT v13 through v14 and is verified against v14.367 and D&D 5e 6.0.3 while retaining guarded compatibility paths for D&D 5e 5.3+. Native NPC Gear is resolved through the system-supported Gear API when available, with fallbacks for legacy, imported, homebrew, and third-party Actors.

EasyLoot isolates its external integrations behind compatibility boundaries:

- Foundry dialogs prefer `DialogV2` and retain a legacy `Dialog` fallback.
- Item Piles APIs are validated before source tokens are modified.
- EasyLoot-created piles carry `flags.easy-loot.itemPileRole = "loot"` on both their Actor and scene Token so companion modules can identify their origin without patching Item Piles internals.
- D&D 5e spell-scroll conversion is detected at runtime and uses the non-interactive system API when available.
- Compendium selection respects D&D rules edition and `packSourceConfiguration`; modern worlds prefer PHB 2024, then SRD 5.2/2024, before legacy fallbacks.
- Random spell generation uses the highest-priority enabled source tier instead of mixing duplicate 2014/2024 spell pools.
- Carried container hierarchies are preserved when items are handed to Item Piles.
- Compendium indexes are cached per cycle and lookup keys include rules/source context so source-setting changes cannot return stale matches.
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
