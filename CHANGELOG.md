# Changelog

## 2.0.0 (2026-12-18)

- Updated manifest verified compatibility to Foundry VTT `14.371` and D&D5e `6.1.1`, validated with 74/74 automated tests and live Foundry `14.371` / `dnd5e 6.1.1` testing alongside Item Piles, DAS, EasyFix, EasyMagicItems, EasyTrials, and EasyWounds.

- Connected additional recognition to one per-creature loot policy: class/role profiles, treasure-category preferences, thematic/rank choices, inferred document language context and explicit unresolved decisions. Added Legendary/Lair currency and quality bonuses with a bounded minimum/fallback respecting enabled categories and item selections. Preserved source gear/protections; fixed hooks-only narrative leakage in the policy path and capped scroll levels by CR. 74 Node tests and 49 targeted real Foundry checks pass; manifest compatibility unchanged. See docs/LOOT_CONTEXTO_ETAPA_3.md.

- Connected the five structured Actor signal groups to additional recognition, with canonical class/habitat mappings, contextual modifiers, provenance and explicit unresolved conflicts. Legacy loot classification/chances remain unchanged. 63 Node tests and 16/16 real Foundry API checks pass on Foundry 14.368/dnd5e 6.0.5; this does not expand manifest compatibility.

- Added diagnostic-only vocabulary recognition with ranks, affinities and per-field evidence, preserving legacy drop classification and RNG. Structured-signal classification and loot policy remain separate later stages.

- Added five structured Actor signal groups (treasure, legendary/lair, class/spellcasting, communication and habitat) to generation identity and the public diagnostic API. Existing loot probabilities/rules remain unchanged; 52 automated tests pass, in-world validation pending.

- Separated configuration UI, automation state/hooks, settings/macros/token adapters and bootstrap from runtime composition; kept APIs, rules and saved defaults. Fixed premature canvas access during ES loading and DialogV2 cancellation being interpreted as configuration to save. 48 automated tests and targeted in-world checks pass.

- Separated category generators with injected RNG/adapters, loot planning and pile materialization; differential and service contract tests pass. Stage 5 in-world verification remains pending.

- Extracted item lookup/cache, carried gear and Item Piles adapters; retained source priorities, document copies and container remapping, with automated and targeted in-world verification.

- Isolated creature identity rules, the pure classifier and the dnd5e data adapter; retained existing terms, weights and exceptions with differential tests against 1.0.4.

- Switched to a single ES module entrypoint and extracted configuration, normalization, wealth, RNG and execution-context foundations without changing loot rules or saved-setting defaults.
- Added characterization against the 1.0.4 release and real ES module loading tests with synthetic Foundry/Item Piles doubles. In-world verification remains pending.

## 1.0.4 — D&D 5e 6.0 Compatibility & Optional Hub Integration

- Removed EasyModules Hub from the required dependencies; EasyLoot now installs, enables, configures, and runs independently.
- Retained EasyModules Hub as an optional recommended integration for centralized launch and configuration controls.
- Kept Item Piles and Item Piles: D&D 5e as required runtime dependencies.
- Updated manifest, documentation, and public API version metadata for the stable release.
- Added D&D 5e 6.0.3 compatibility and updated verified Foundry VTT support to v14.367.
- Rebuilt compendium resolution around the active D&D rules edition and `packSourceConfiguration`, so disabled Compendium Browser sources are no longer silently searched.
- In modern worlds, exact official lookups now prefer Player's Handbook 2024 sources, then SRD 5.2/2024, other 2024 sources, neutral sources, and only then 2014 fallbacks. Legacy worlds reverse the edition preference.
- Recognizes both the official `dnd-players-handbook` module and PHB 2024-style World compendiums when applying source priority.
- Carried NPC gear preserves the rules edition of the original Actor item when resolving a canonical equipment counterpart, avoiding accidental 2014/2024 conversion in mixed-edition worlds.
- Random spell scrolls now use the best enabled spell-source tier instead of mixing 2014 and 2024 packs, include PHB 2024 when available, and deduplicate spells by normalized name and level.
- Replaced spell-scroll dialog DOM auto-clicking with the supported `createScrollFromSpell(spell, {}, { dialog: false })` path, preserving owned-spell Actor context when available.
- Added modern `system.rarities` support while retaining the legacy `system.rarity` fallback.
- Preserved dnd5e container hierarchies when carried containers and their contents are transferred to Item Piles by rebuilding temporary parent/child IDs before the Item Piles remap.
- Lookup caches now include rules/source context so changing rules edition or disabled compendium sources cannot reuse a stale result.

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
