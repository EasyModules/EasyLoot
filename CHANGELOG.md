# Changelog

## 1.0.3 — 2024 NPC Gear & Loot Reliability

- Added native D&D 5e 5.3+ NPC Gear handling for 2024 monsters by honoring the `gear` property and using the system-provided `system.asGear()` conversion when available.
- Preserved the legacy carried-item resolver as a fallback for 2014, homebrew, imported, and third-party Actors.
- Fixed item lookup priority so an exact compendium match beats a partial World Item match; for example, a custom `Everburning Torch` no longer replaces the standard `Torch` drop.
- Eligible creatures now create a searchable empty loot pile when a valid loot roll produces no items or currency. Empty piles disable Item Piles' `deleteWhenEmpty` behavior so they remain available for inspection.
- Beasts and ordinary Elementals continue to be intentionally skipped and now report a clear informational message such as `EasyLoot skipped Bear: this creature type does not generate loot.`
- Incorporeal creatures now receive a similarly explicit informational skip message instead of being included in a generic no-loot warning.
- Removed the generic no-loot warning for normal zero-result rolls because those rolls now create an empty pile.

## 1.0.2 — Automatic Loot & Safer Generation

- Added optional automatic loot generation with three modes: **Off**, **Immediately on Death**, and **When Combat Ends**. Automatic generation remains disabled by default.
- **Immediately on Death** triggers when an eligible creature's HP crosses from above 0 to 0 or lower.
- **When Combat Ends** processes eligible combatants that are still at 0 HP or lower when the encounter is ended.
- Improved Item Piles generation flow and source-token handling for more reliable loot creation.
- Added hard protection for player characters and Actors owned by non-GM users in both manual and automatic generation.
- Automatic generation conservatively skips linked Actors to avoid ambiguous multi-token duplication; they can still be processed manually.
- Added deterministic single-GM execution safeguards so automatic events do not create duplicate loot piles when multiple GMs are connected.
- Added the namespaced `flags.easy-loot.itemPileRole = "loot"` marker to EasyLoot-created pile Actors and scene Tokens for safe integration with companion modules.
- Source-token deletion remains optional and occurs only after a new pile is created, populated, cleaned, and finalized successfully.
- Existing worlds using the former automatic-death boolean setting are migrated automatically to the equivalent new mode.
- Added native access to **EasyLoot Configuration** from Foundry's **Game Settings → Configure Settings**, while keeping the EasyModules Hub as the primary suite integration.
- Updated release metadata, documentation, compatibility notes, and public API version for v1.0.2.

## 1.0.1 — Foundry v13/v14 Compatibility & Configuration Redesign

- Completely rebuilt the EasyLoot configuration window to match the modern EasyModules visual language used by EasyWounds and EasyTraps.
- Added a structured header, tabbed navigation, dark themed cards, compact switch controls, responsive layouts, and a redesigned loot-image picker without changing the underlying loot rules.
- Restyled the per-category item chooser so detailed pool configuration follows the same interface language.
- Standardized licensing on the EasyModules Software License — Version 1.0 used across the suite.
- Lowered the minimum Foundry VTT generation to v13 while retaining verification against v14.364.
- Made EasyModules Hub 1.0.6 or newer a required dependency.
- Updated the public API version, release metadata, README, and compatibility documentation.
- Standardized the stable latest-release manifest URL and version-pinned GitHub release download.
- Preserved the existing DialogV2 and legacy Dialog fallback paths for cross-version support.

## 1.0.0 — First Public Release

- First official public release of EasyLoot.
- Generates thematic loot according to creature name, type, family, role, and Challenge Rating.
- Preserves eligible carried equipment while filtering attacks, spells, skills, and other non-loot data.
- Creates interactive loot piles through Item Piles, with configurable currency, valuables, supplies, scrolls, and contextual treasure.
- Includes the EasyLoot configuration interface, managed world macros, test tools, and integration with the EasyModules Hub.
