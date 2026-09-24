# EasyLoot 1.0.4 Compatibility Assessment

## Verified target

- Foundry Virtual Tabletop: **14.367**
- D&D 5e: **6.0.3**
- D&D 5e minimum retained: **5.3.0**
- Item Piles: **3.3.x** (audited against 3.3.4)
- Item Piles: D&D 5e companion required
- EasyModules Hub: optional integration; not required for installation or runtime

This is a static compatibility assessment. In-world smoke testing remains required after major dependency changes.

## D&D 5e 6.0 compatibility

### Compendium and rules-edition resolution

EasyLoot no longer relies on raw pack order. It reads the active D&D rules edition and respects `dnd5e.packSourceConfiguration`, matching the system Compendium Browser rule that a source explicitly disabled there should not participate in lookup.

For a modern/2024 world, enabled compendium matches are prioritized as follows:

1. Player's Handbook 2024 (official module or recognized PHB 2024 World compendium)
2. SRD 5.2 / 2024
3. Other 2024 sources
4. Sources with no identifiable edition
5. 2014 sources as fallback

A World Item with an exact name remains an intentional GM override for normal generated-loot lookups. Legacy/2014 worlds reverse the edition preference. Canonical carried-equipment resolution instead prefers compendiums and uses the original NPC item's `system.source.rules` when available, which keeps mixed-edition NPCs from being silently converted to the world's default edition.

Lookup caches include the effective rules/source context, so changing rules edition or disabled source configuration does not reuse a stale cached item.

### Spell scrolls

Spell scroll creation uses the supported D&D 5e API:

```js
CONFIG.Item.documentClass.createScrollFromSpell(spell, {}, { dialog: false })
```

The real ItemDocument is passed first so an owned modern spell can retain Actor spellcasting context. A guarded raw-data fallback remains for unusual third-party data. The previous DOM dialog auto-click path has been removed.

Random scroll generation searches enabled Item compendiums, chooses only the best source tier for the current rules edition, and deduplicates spell names/levels. This prevents the SRD 5.1 and SRD 5.2 copies of the same spell from receiving duplicate probability and allows the PHB 2024 spell list to take priority when available.

### Physical items and rarity

- D&D 5e 5.3+ native NPC Gear continues to use `system.asGear()` when available.
- `system.quantity`, physical item types, and natural-weapon filtering remain compatible.
- Magical-item detection supports D&D 5e 6.0 `system.rarities` and retains the older `system.rarity` fallback.

## Containers and Item Piles

D&D 5e 6.0 physical items use `system.container` as an ID reference. EasyLoot now retains the source Actor item's parent relationship as entry metadata, assigns unique temporary IDs to the whole outgoing batch, rewrites child `system.container` references to those temporary parent IDs, and then lets Item Piles perform its own final ID remap.

This matches Item Piles 3.3.4's container-aware `ensureValidIds` workflow instead of bypassing or replacing it. If a source parent is not part of the loot batch, the child is deliberately promoted to top level rather than retaining a broken container reference.

EasyLoot continues to validate that both Item Piles modules are active and that `createItemPile`, `addItems`, and `addCurrencies` exist before source tokens can be deleted.

## Foundry integration

Lower-risk public boundaries remain unchanged:

- Hooks and game settings
- Actor/Token/Item document operations
- `DialogV2` with guarded legacy Dialog fallback
- `game.packs`, `game.items`, and `fromUuid`
- no prototype patching or libWrapper dependency

## Required smoke tests before stable release

1. Modern world + PHB 2024 enabled: generate Torch, Rations, and Potion of Healing and confirm the selected source is 2024/PHB where available.
2. Disable the PHB source in D&D Compendium Browser settings and confirm lookup falls back to SRD 5.2 rather than still using PHB.
3. Legacy world: confirm standard generated gear resolves to 2014/SRD 5.1.
4. Mixed-edition NPC: confirm a carried 2014 item is not silently converted to 2024 and vice versa when a canonical counterpart is resolved.
5. Known spell scroll from an NPC spell: confirm no creation dialog appears and the scroll is valid.
6. Random spell scroll: confirm PHB 2024 is used as the primary pool when enabled and duplicate SRD copies do not bias the pool.
7. NPC carrying a Backpack/Chest with two contained items: confirm the pile preserves the parent/child hierarchy.
8. NPC carrying a child whose source container is excluded from loot: confirm the child becomes top-level rather than referencing a missing Item.
9. Generate and take currencies through Item Piles.
10. Test manual generation, Immediately on Death, and When Combat Ends with token deletion enabled and disabled.
11. Confirm player-owned and linked-Actor safeguards remain unchanged.
12. Disable each Item Piles dependency and confirm generation stops before modifying the source token.

## Update-risk matrix

| Update type | Expected risk | Likely maintenance |
|---|---|---|
| Foundry v14 build update | Low | Smoke test dialogs and pile placement |
| D&D 5e 6.0.x update | Low to medium | Test compendium metadata, Gear, scroll API |
| Item Piles 3.3.x update | Low to medium | Test item/container/currency transfer |
| Compendium content update | Low | Test aliases and source metadata |
| Foundry major version | Medium | Review application/document APIs |
| D&D 5e major version | Medium to high | Review source settings, item schemas, scroll conversion |
| Item Piles major version | Medium to high | Review public API and container payload behavior |
