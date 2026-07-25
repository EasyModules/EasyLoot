# Changelog

## 1.7.8 — Dependency Installation Fix

- Added the EasyModules Hub manifest URL to the required dependency metadata so Foundry VTT can locate and offer to install the Hub during EasyLoot installation.
- Updated the package version, public API version, README, compatibility assessment, and GitHub release download URL to 1.7.8.
- Revalidated the packaged manifest and release archive structure.

## 1.7.7 — Final Icon Pass and Release Polish

- Updated Golden Chalice, Religious Tome, Royal Seal, Music Box, Hourglass, Vial of Blood, Family Brooch, Ornate Key, and Exotic Feather to the selected Foundry core icons.
- Applied the icon changes at the shared catalog level so configuration previews and generated loot items always use the same artwork.
- Updated README and compatibility headings to the current version and corrected the documented pickup behavior to Item Piles' native **Take All Items** control.
- Completed a static release review of JavaScript syntax, JSON validity, stale debug statements, package metadata, and obsolete custom pickup references.
- Updated package metadata, public API version, GitHub release URLs, and installation documentation to 1.7.7.
- Standardized the EasyModules proprietary software license and normalized the changelog structure.

## 1.7.6

- Replaced the custom Svelte/DOM currency-button injection with Item Piles' native **Take All Items** control.
- EasyLoot piles now disable sharing/splitting flags that suppress the native Take All button.
- Explicitly enabled item stacking and preserved automatic deletion when the pile becomes empty.
- Removed the MutationObserver, render hooks, obsolete localization strings, and CSS used by the failed custom button.
- Refined the artwork for Ornate Crown, Ancient Idol, and Decorative Mask with distinct Foundry core icons.
- Updated package metadata and public API version to 1.7.6.

## 1.7.5 — Treasure Variety, Currency Pickup, and Denomination Polish

- Added seven contextual treasure objects with verified Foundry core icon paths: Ornate Crown, Golden Chalice, Ancient Idol, Royal Seal, Noble Signet Ring, Jeweled Goblet, and Decorative Mask.
- Added profile, creature-family, funerary, and hoarder rules so the new objects appear on appropriate nobles, cults, ancient undead, genies, dragons, and related creatures.
- Restricted Sextant drops to rare maritime or marid contexts and explicitly excluded dragons.
- Reworked primary-currency distribution so the selected primary denomination remains dominant and lower denominations only appear as incidental change, preventing extreme stacks such as tens of thousands of copper pieces in a gold-primary hoard.
- Replaced the original Foundry ApplicationV2-only currency-button injection with Item Piles-aware window scanning and a lightweight MutationObserver fallback for its Svelte interface.
- The Take All Currency button now resolves the character shown by Item Piles before falling back to controlled or assigned characters.
- Kept runtime logging limited to actionable errors.

## 1.7.4

- Added a **Take All Currency** button to EasyLoot-generated Item Piles. It uses Item Piles' public `transferAllCurrencies` API and automatically targets the active recipient character.
- Parallelized independent potion, supply, and spell-scroll lookups to reduce generation time for multi-token selections.
- Removed a redundant Item Pile appearance update during generation and replaced a fixed delay with a single animation-frame synchronization.
- Removed development and recoverable-fallback console warnings; actionable failures continue to use concise errors.

## 1.7.3 — Wealth Value Bias and Crowbar Icon Fix

- Corrected Crowbar to use `icons/tools/hand/pry-bar-hook-steel.webp` directly from Foundry's core `icons/` library.
- Kept Wealth Level scaling on the amount of currency generated rather than its drop chance.
- Removed Wealth Level scaling from the chance that gems, rings, and necklaces appear.
- Added value-biased selection for valuables: Very Low and Low favor cheaper results, while High and Very High favor more expensive results.
- Applied the same value bias to gem tiers and to individual gems inside each tier.
- Updated configuration help text and documentation to describe the behavior accurately.

## 1.7.2 — Wealth Scaling and Configuration Polish

- Added a global Wealth Level selector with Very Low (50%), Low (75%), Normal (100%), High (125%), and Very High (150%) settings.
- Applied Wealth Level to generated currency amounts and to the drop chance of gems, rings, and necklaces.
- Kept Normal as the default and preserved existing saved configurations through normalization.
- Reworked the Currency section layout so primary currency, wealth scaling, and denomination toggles remain readable at desktop and narrow widths.
- Replaced the broken Crowbar preview path with a verified Foundry core icon path so the item always displays in configuration lists.

## 1.7.1 — Valuable Names and Icon Corrections

- Corrected the Crowbar configuration icon to use the dedicated Foundry VTT core crowbar artwork.
- Replaced generic ring and necklace names with material-and-gem names matching their artwork.
- Replaced the empty bottle used for Holy Water with a distinct white corked potion bottle icon.

## 1.7.0 — Valuables, Icons, and Creature Consistency

- Rebuilt rings and necklaces into sixteen visually coherent valuables using Foundry's `icons/` catalog.
- Added eight rings and eight necklaces with item-specific values, rarity weights, profiles, and creature modifiers.
- Replaced misleading necklace names and removed the old bone-fang-style valuables.
- Added Magnifying Glass, Spectacles, and Spool of Thread with contextual profile/family rules and local fallbacks.
- Improved utility icons, including a dedicated crowbar icon path.
- Corrected Lich identity: Arcane remains primary, while Religious is now title-driven rather than automatic.
- Refined Dryad, Guardian Naga, Spirit Naga, Wight, Death Knight, Rakshasa, Succubus/Incubus, and Pit Fiend identities to prevent broad-profile anomalies.
- Prevented undead and fiends from receiving Holy Water and blocked inappropriate Healer's Kits for undead/fiend families.
- Added intelligent-undead currency rules: Liches, Vampires, Mummy Lords, and other sentient undead can carry appropriate wealth; mindless undead still cannot.
- Extended utility matching with family, modifier, and creature-type exclusions.
- Added fallback generation for valid catalog items that are absent from a system compendium.

## 1.6.0 — Creature Intelligence Refinement

- Added weighted primary and secondary Loot Profiles so titles enrich a creature without opening every matched pool at full strength.
- Added robust identity normalization for punctuation, hyphens, accents, parenthetical suffixes, Legacy/2024 labels, subtype, custom type, race, and species fields.
- Expanded family recognition for third-party Orcs, Goblinoids, Kobolds, Gnolls, Lizardfolk, Drow, Duergar, Yuan-ti, Sahuagin, Kuo-toa, Lycanthropes, Nagas, Sphinxes, Dryads, Satyrs/Fauns, and existing iconic families.
- Added Alchemist and Herbalist profiles and connected them to suitable tools and supplies.
- Dryads now resolve as Herbalist + Religious; Satyrs and Fauns resolve as Entertainer + Herbalist.
- Added many profession and title keywords, including military ranks, spellcasters, religious roles, criminals, explorers, merchants, artisans, alchemists, and herbalists.
- Third-party creatures inherit family rules from both names and structured subtype/species data, so variants such as Orc Shaman or Duergar Master Smith remain close to their SRD counterparts.
- Plant creatures remain no-loot by default, with an explicit exception for intelligent Dryad-family creatures.
- Exposed profile weights and detected subtype through the public API for QA and diagnostics.

## 1.5.1 — Contextual Test Macro Fix

- Renamed the managed test macro to **EasyLoot - Test Possible Loot**.
- The test macro now forces only drops that are actually eligible for the selected creature's detected profiles, modifiers, families, and enabled configuration.
- Removed the catalog-preview injection that previously added every enabled Narrative Item and Narrative Hook to test piles regardless of creature identity.
- Existing managed test macros are updated automatically when the module loads.
- Corrected the public API version from `1.4.0` to `1.5.1`.

## 1.5.0 — Loot Profiles and Creature Rules

- Added fourteen composable Loot Profiles: Commoner, Military, Criminal, Traveler, Merchant, Noble, Arcane, Religious, Cultist, Entertainer, Hunter, Maritime, Tribal, and Artisan.
- Added creature modifiers for Magical, Incorporeal, Mindless, Hoarder, Funerary, Salvageable, Planar, and Bestial creatures.
- Added family rules for dragons, genies, hags, mummies, vampires, liches, major giants, celestials, fiends, beholders, and mind flayers.
- Assigned every narrative item, narrative hook, valuable, tool, supply, and miscellaneous item to appropriate profiles, modifiers, or creature families.
- Added intelligent elemental exceptions so Djinni, Efreeti, Dao, and Marid can generate thematic loot while ordinary elementals remain no-loot creatures.
- Added strict carried-weapon validation that rejects natural attacks, spell attacks, legendary/lair actions, and stat-block-only weapons such as Hurl Flame, Balor weapons, Solar's Slaying Longbow, and Iron Golem weapons.
- Normalized physical monster weapons such as the Deva's Mace, Djinni's Scimitar, and Erinyes weapons to their canonical mundane equivalents.
- Incorporeal creatures now generate no pile; mindless creatures keep only unequivocal physical weapons or equipment; funerary undead receive tomb-themed loot.
- Exposed resolved profiles, modifiers, and families through the public EasyLoot API for QA and future expansion.

## 1.4.4 — Gem, Flask, Crowbar and Necklace Polish

- Exchanged the Diamond and Aquamarine artwork while keeping Diamond as the highest-value gem.
- Exchanged the Blue Sapphire and Zircon artwork for clearer visual distinction.
- Restored Flask to an empty glass flask icon in both configuration and generated loot.
- Kept the official D&D 5e SRD Crowbar artwork and assigned Miner’s Pick a separate pickaxe icon so the two entries are visually distinct.
- Renamed all four necklace entries to match their actual artwork: Simple Hook Necklace, Red Mushroom Necklace, Runed Bead Necklace, and Bone Fang Necklace.
- Rechecked catalog icon overrides so configuration previews and generated items use the same icon paths.

- Changed Vial of Blood to a red bottle icon.
- Removed Bronze Ring and reassigned its distinct icon to Signet Ring.
- Renamed Doll to Voodoo Doll to match its available artwork.
- Forced generated utility loot to use the same icon shown in its configuration catalog.
- Corrected several missing or misleading utility icons, including Healer’s Kit, Crowbar, Chalk, and Tinderbox.
- Audited catalog image duplication and retained duplicates only where they represent the same underlying item source.

## 1.4.2 — Configuration and asset polish

- Moved catalog gear buttons next to their category labels.
- Reworked the Spell Scroll mode row so the selector has dedicated width.
- Removed Onyx from the gem catalog; Diamond is now the highest-value gem at 1,000 GP.
- Reassigned Blue Sapphire and Diamond artwork as requested.
- Fixed normalized-ID icon mappings for Healer’s Kit, Poisoner’s Kit, and Miner’s Pick.
- Added the supplied EasyLoot artwork as the default Item Pile and EasyLoot macro image.
- Performed static configuration, catalog, migration, and syntax review.

## 1.4.1

- Polished the configuration layout and catalog dialogs.
- Removed per-category item counters.
- Fixed missing icons for tools, supplies, necklaces, rings, and gems.
- Added distinct icons for individual gems, rings, and necklaces.
- Restored Narrative Items configuration access.
- Removed the Narrative Hooks explanatory text.
- Reorganized mundane drops into Useful Tools, Supplies, and Miscellaneous.
- Improved Spell Scroll mode controls.


## 1.4.0 — Catalog Configuration and Scroll Modes

- Replaced inline expandable catalogs with compact gear buttons that open dedicated item-selection windows.
- Kept a visible enable/disable checkbox for every configurable category.
- Reduced the gemstone catalog to 20 distinctive gems with a coherent 5–1,000 GP progression; prices are displayed beside each gem in configuration.
- Added per-item configuration for rings, necklaces, useful tools, and supplies.
- Added spell-scroll modes: only spells known by the creature, or a random system spell up to the creature’s maximum spell level.
- Preserved all narrative items and the disabled-by-default Narrative Hooks category.
- Updated configuration migration, public API catalog data, styles, documentation, and package version.

## 1.2.0 — Economy and Drop Rebalance

- Added a configurable primary currency, with Gold as the default and an option to use no primary currency.
- Added a currency drop chance of 70% + 2% per CR, capped at 95%.
- Added wealth variation so identical creatures can carry substantially different amounts of money.
- Reworked coin distribution to use one denomination 65% of the time, two denominations 30% of the time, and three denominations 5% of the time.
- Kept electrum uncommon and restricted platinum to treasure values and CRs where it is appropriate.
- Added a gentle CR multiplier to secondary loot chances, capped at +40% at CR 20.
- Made Beasts and Elementals absolute no-loot creature types.
- Rebalanced gemstone values while preserving their ordering and capped the most valuable gem at 1,000 GP.
- Restored deletion of empty source tokens when token deletion is enabled; the option remains enabled by default.
- Preserved existing world configuration automatically by normalizing missing v1.2.0 fields to their defaults.
- Updated package, documentation, and public API version references to 1.2.0.

## 1.1.0 — Stability and Compatibility Hardening

- Removed shared mutable test-mode state; each loot run now carries an isolated execution context.
- Prevented concurrent compendium preload calls from rebuilding the same indexes multiple times.
- Added cache invalidation when world Items or compendiums change.
- Preserved duplicate carried equipment instead of deduplicating by name and type.
- Tokens that generate no loot are now preserved, counted separately, and reported accurately.
- Corrected `configureAndGenerate()` so it saves configuration and then generates loot.
- Replaced broad substring item matching with exact-first, conservative word-boundary scoring.
- Cached failed item lookups to avoid repeated full-compendium scans.
- Made spell-scroll dialog confirmation less dependent on one English button label while retaining feature detection and fallbacks.
- Added `try/finally` cleanup for temporary DialogV2 render hooks.
- Removed the remaining Portuguese indexing warning from runtime code.
- Added a compatibility risk assessment and maintenance guidance for future Foundry, D&D 5e, Item Piles, and compendium updates.
- Updated all package, documentation, and public API version references to 1.1.0.

## 1.0.18

## 1.0.16

- Moved all user-facing interface, notification, generated loot, macro, and configuration text into `lang/en.json`.
- Added Foundry localization metadata for future translations.
- Preserved internal multilingual lookup aliases used to recognize compendium items and creature attacks; these are not displayed to users.

## 1.0.15 — Foundry Public API Compliance Audit

- Audited the module against the Foundry VTT v14 public/private API guidance.
- Removed reliance on the internal `FilePicker.implementation` indirection and now resolves the documented `FilePicker` application class directly.
- Corrected the runtime public API version from 1.0.13 to 1.0.15.
- Added the correctly named `easyLootConfigurationSaved` hook while retaining the legacy `autoLootConfigurationSaved` hook for backward compatibility.
- Confirmed the module uses Foundry hooks and document methods rather than prototype overrides or private underscore-prefixed methods.
- Confirmed there are no `@private`, `@internal`, `#private`, monkey-patch, or libWrapper integrations in the package.
- Retained the legacy `Dialog` fallback only as a compatibility safeguard; Foundry v14 uses `DialogV2` first.
- No loot tables, probabilities, or intended gameplay behavior were changed.

## 1.0.14 — Copyright and Licensing Review

- Clarified that the EasyLoot proprietary license applies only to original EasyLoot material.
- Added `THIRD_PARTY_NOTICES.md` with SRD 5.1 and SRD 5.2.1 attribution under CC BY 4.0.
- Added trademark and non-endorsement notices for Foundry VTT, D&D, Item Piles, and Item Piles: D&D 5e.
- Documented that Foundry icons and installed system content are referenced at runtime and are not redistributed by this package.
- Updated package and documentation versions to 1.0.14.
- No functional code, loot probabilities, or gameplay behavior were changed.

## 1.0.13 — Final Release Audit

- Completed a full static review of the packaged module.
- Updated all internal and public version references to 1.0.13.
- Removed disabled diagnostic logging and unreachable verification code.
- Removed the now-unused pile-content verification function.
- Translated remaining development comments into English.
- Confirmed that no duplicate function declarations or unused top-level declarations remain.
- Updated Foundry VTT verification to build 14.364.
- Added explicit compatibility metadata for D&D 5e 5.3.3.
- Added EasyModules 1.1.3 as a required dependency, matching the documented setup.
- Expanded the README with public API, support, and license information.
- No loot tables, drop probabilities, or intended gameplay behavior were changed.

## 1.0.12 — Documentation Revision

- Revised the README and package description.
- Corrected English grammar and terminology.
- Updated documentation to match the asset-free package.

## 1.0.11 — Asset-Free Prototype

- Removed the bundled custom loot-bag artwork.
- Loot actors, tokens, chat output, and module tools now use Foundry's native `icons/svg/item-bag.svg`.
- The package contains no custom image or audio assets.
- Existing loot generation and configuration behavior remains unchanged.


## 1.0.10

- Reorganized the configuration dialog into four clear full-width sections.
- Moved Token Handling into its own section so it no longer competes for space with Valuables or Currency.
- Added Item Piles: D&D 5e (`itempilesdnd5e`) as a required module dependency.
- Added a clear runtime warning when either Item Piles dependency is inactive.
- Creates EasyLoot pile Actors with 1/1 HP and reapplies that neutral HP state after creation to prevent automatic defeated-condition modules from marking loot bags as dead or unconscious.
- Preserved all existing loot tables, probabilities, macros, token placement, deletion behavior, and Item Piles integration.

## 1.0.9

- Fixed the configuration layout at its actual source in EasyLoot.
- Removed invalid nested-form markup used by Foundry v14 DialogV2, allowing the EasyLoot stylesheet to apply reliably.
- Placed all currency choices in a compact responsive grid.
- Placed Gems, Rings, and Necklaces side by side.
- Combined Valuables and Token Behavior into a compact two-column row on wide displays.
- Added an internal scroll area while keeping dialog buttons outside the scrolling content.
- Applied the EasyLoot bag image to the created Item Pile Actor, prototype token, scene token, and live canvas token.
- Reapplied the scene-token image after Item Piles synchronization to prevent replacement by a default pile icon.
- Updated all runtime version references and corrected outdated documentation.
- Translated remaining developer comments and diagnostic messages to English.
- Preserved Portuguese item-name aliases solely for compatibility with localized compendiums.
- Removed a duplicated configuration property and added safer preload failure handling.

## 1.0.8

- Fixed the EasyLoot configuration layout by moving its styles to a module stylesheet loaded by Foundry.
- Currency choices now use a compact horizontal grid.
- Gems, Rings, and Necklaces now appear side by side.
- Added responsive wrapping and an internal scrollbar so the dialog remains usable on smaller screens.
- No loot generation, balance, macro, token, or Item Piles behavior was changed.

## 1.0.7

- Restored the Item Piles token image creation logic from the previously working implementation.
- Redesigned the configuration layout to use horizontal option rows, reduced vertical spacing, and added internal scrolling so Save and Cancel remain accessible.

## 1.0.6

- Added a saved option to preserve the original creature token after loot generation.
- Token deletion remains enabled by default.
- When the token is preserved, the generated loot pile is placed immediately below it to prevent overlap.
- No loot tables, probabilities, assets, macro names, or other functionality were changed.

## 1.0.5

- Restored the macro name **EasyLoot - Test All Drops**.
- Restored the magnifying-glass icon for the test macro.
- Added migration from the temporary **All Possible Loot Preview** macro name.
- Reapplies the custom EasyLoot bag asset to both the generated Item Pile Actor and Token.
- No loot tables, probabilities, or other functionality were changed.

## 1.0.4

- Restored the Game Master preview macro as **All Possible Loot Preview**.
- The preview forces all optional drops to appear while preserving selected creature tokens.
- Updated the README and runtime version.

## 1.0.3

- Removed remaining deity and prayer references.
- Removed obsolete development comments referencing named items.
- Synchronized the manifest, README, and runtime API versions.
- Changed remaining user-facing notifications to English.
- Disabled verbose diagnostic logging by default.
- Stopped creating the developer test macro automatically.
- Added publication and compatibility documentation.

## 1.0.2

- Removed the prayer system and deity references.

## 1.0.1

- Initial release candidate.
