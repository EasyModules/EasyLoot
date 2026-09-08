# EasyLoot 1.0.3 Compatibility Assessment

## Scope

This document evaluates resilience against minor updates, major Foundry releases, D&D 5e system changes, Item Piles changes, and compendium changes. It is a static assessment; every new major dependency version still requires an in-world regression test.

## Current integration boundaries

### Foundry VTT

**Lower risk**

- Uses public Hooks, settings, document creation/update/deletion methods, `fromUuid`, `game.packs`, `game.items`, and the public application namespace.
- Does not patch prototypes, use private underscore methods, or depend on libWrapper.
- Uses feature detection for `DialogV2` and retains the legacy `Dialog` fallback.

**Remaining risk**

- A future major Foundry release may remove the legacy `Dialog` class or change application render hooks. The DialogV2 path is isolated in `openConfiguration()`, so this should require a local adapter change rather than a loot-engine rewrite.
- Token and Actor document shapes may evolve. Access is mostly optional-chained, but pile placement and appearance should be retested on each Foundry major version.

### D&D 5e system

**Lower risk**

- Item and actor properties are read through guarded paths and normalization helpers.
- D&D 5e 5.3+ NPC equipment marked with the native `gear` property is resolved through `system.asGear()` when available, matching the system's supported 2024 NPC Gear workflow.
- The previous carried-item resolver remains available as a fallback for 2014, homebrew, imported, and third-party Actors that do not expose native Gear.
- Natural-weapon detection checks multiple known schema locations.
- Spell-scroll generation checks whether `CONFIG.Item.documentClass.createScrollFromSpell` exists before calling it.

**Remaining risk — highest system risk**

- `createScrollFromSpell` is owned by the D&D 5e system, not Foundry core. Its signature or dialog behavior may change. EasyLoot now isolates this in `convertSpellToScroll()` and has two input-shape fallbacks, but a major D&D 5e change can still disable automatic scroll creation until the adapter is updated.
- English names are still used as lookup aliases for standard equipment and potions. Localized aliases cover existing cases, but a newly localized or renamed compendium may require alias additions.
- Large schema changes to `system.quantity`, `system.price`, `system.level`, `system.rarity`, weapon subtype, or creature details would require updates to the relevant accessor helpers.

### Item Piles and Item Piles: D&D 5e

**Lower risk**

- Required APIs are checked before any source token is deleted.
- EasyLoot-created piles are identified through the namespaced `flags.easy-loot.itemPileRole = "loot"` metadata written to both Actor and Token; integrations can read this flag without taking ownership of the Item Piles workflow.
- For eligible creatures that create a pile, source-token deletion occurs only after pile creation, cleanup, item transfer, currency transfer, and final appearance enforcement succeed. Intentionally skipped no-loot creature types continue to follow the configured source-token deletion rule.
- Incomplete piles and source tokens are preserved on error for inspection.

**Remaining risk**

- A major Item Piles release may rename `createItemPile`, `addItems`, or `addCurrencies`, or alter accepted payloads. These calls are concentrated in the pile integration functions and can be adapted locally.
- Changes in how Item Piles synchronizes Actor and Token artwork may require updates to `enforcePileAppearance()`.

### Compendiums

**Current safeguards**

- Only one index build can run at a time. Concurrent callers share the same promise.
- Failed lookups are cached.
- Caches are invalidated when world Items or compendiums are created/deleted and when world Items change.
- Exact matches are always resolved before partial matches. Exact World Items have first priority, followed by exact compendium matches; only then are safe partial matches considered.
- This prevents custom items such as `Everburning Torch` from shadowing the standard `Torch` while still allowing a GM to intentionally override a standard item with a World Item of the exact expected name.
- Canonical carried-equipment fallback intentionally prefers compendiums to avoid copying modified world Items.

**Remaining risk**

- Two compendiums can contain identically named Items with different rules versions. Pack ordering gives system and equipment packs priority, but no universal metadata standard identifies the objectively correct rules edition in every third-party pack.
- Compendium content updated externally while the world remains open may not emit a usable hook in every module. Reloading the world always rebuilds caches.
- Renamed official items may require alias maintenance.

## Update-risk matrix

| Update type | Expected risk | Likely maintenance |
|---|---|---|
| Foundry v13/v14 build update | Low | Smoke test dialogs, token deletion, pile placement |
| D&D 5e 5.3.x update | Low to medium | Test item schemas and scroll conversion |
| Item Piles 3.3.x update | Low to medium | Test create/add item/add currency workflow |
| Compendium content update | Low | Test aliases and exact item selection |
| Foundry major version | Medium | Review DialogV2 hooks and Token/Actor APIs |
| D&D 5e major version | Medium to high | Review schemas and scroll conversion adapter |
| Item Piles major version | Medium to high | Review API names and payload contracts |

## Required regression checks before increasing verified versions

1. Generate loot from a mundane humanoid with two identical carried items.
2. Generate loot from an eligible creature that produces no entries and no currency with token deletion both disabled and enabled; confirm an empty searchable pile is created, remains present, and source-token handling follows the configured deletion option.
3. Run normal generation and Test Possible Loot concurrently on different tokens.
4. Generate potions, supplies, valuables, narrative items, and a spell scroll.
5. Test with deletion enabled and disabled.
6. Confirm pile image on Actor, prototype token, and scene token.
7. Disable each dependency in turn and confirm no token is modified.
8. Test exact and fallback item matching with multiple Item compendiums enabled, including a World Item named `Everburning Torch` while resolving the standard `Torch`.
9. Open, save, cancel, and close configuration through DialogV2.
10. Confirm both managed macros are created or updated without duplicates.
11. Test **Immediately on Death** with an eligible unlinked NPC and confirm only one GM generates the pile.
12. Test **When Combat Ends** with an eligible 0 HP unlinked NPC and confirm living, linked, and player-owned actors are skipped appropriately.
13. Test at least two 2024 NPCs with native `gear` items and confirm their carried weapons/equipment are converted through the D&D 5e Gear workflow.
14. Test a Beast such as Bear and an ordinary Elemental and confirm no pile is created and the explicit skip notification is shown.
