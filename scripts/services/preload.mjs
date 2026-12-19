export function createLootPreload({ findItemDocument }) {
  async function preloadCommonLootItems() {
    const searches = [
      [["Torch", "Torch (1 Hour)", "Torches"], null],
      [["Rations", "Rations (1 day)", "Ration"], null],
      [["Manacles"], null],
      [["Ball Bearings", "Ball Bearings (Bag of 1,000)"], null],
      [["Caltrops", "Caltrops (Bag of 20)"], null],
      [["Rope, Hempen", "Hempen Rope", "Rope"], null],
      [["Crowbar"], null],
      [["Grappling Hook"], null],
      [["Healer's Kit", "Healers Kit"], null],
      [["Thieves' Tools", "Thieves Tools"], null],
      [["Disguise Kit"], null],
      [["Poisoner's Kit", "Poisoners Kit"], null],
      [["Hooded Lantern", "Lantern, Hooded"], null],
      [["Oil", "Oil (Flask)"], null],
      [["Holy Water", "Holy Water (Flask)"], null],
      [["Antitoxin"], null],
      [["Acid", "Acid (Vial)"], null],
      [["Alchemist's Fire", "Alchemists Fire"], null],
      [["Basic Poison", "Poison, Basic"], null],
      [["Parchment", "Parchment (One Sheet)"], null],
      [["Vial", "Vial (Empty)", "Empty Vial"], null],
      [["Dagger"], "weapon"],
      [["Ink Pen", "Pen"], null],
      [["Ink", "Ink (1 Ounce Bottle)", "Ink Bottle"], null],
      [["Chalk", "Chalk (1 Piece)"], null],
      [["Flask", "Flask (Empty)", "Empty Flask"], null],
      [["Tinderbox"], null],
      [["Waterskin"], null],
      [["Map or Scroll Case", "Scroll Case", "Map Case"], null],
      [["Herbalism Kit", "Herbalism Kit (5 GP)"], null],
      [["Dice Set", "Gaming Set, Dice", "Dice"], null],
      [["Dragonchess Set", "Gaming Set, Dragonchess", "Dragonchess"], null],
      [["Playing Card Set", "Playing Cards", "Gaming Set, Playing Cards"], null],
      [["Hammer"], null],
      [["Piton", "Pitons"], null],
      [["Backpack"], null],
      [["Sack"], null],
      [["Blanket"], null],
      [["Bedroll"], null],
      [["Bullseye Lantern", "Lantern, Bullseye"], null],
      [["Net"], "weapon"],
      [["Chain", "Chain (10 feet)", "Chain (10 Feet)"], null],
      [["Signal Whistle", "Whistle"], null],
      [["Signal Horn", "Horn"], null],
      [["Miner's Pick", "Miners Pick", "Pick"], null],
      [["Shovel"], null],
      [["Fishing Tackle"], null],
      [["Basket"], null],
      [["Iron Pot", "Pot, Iron"], null],
      [["Mess Kit"], null],
      [["Portable Ram"], null],
      [["Club"], "weapon"]
    ];

    await Promise.all(
      searches.map(([aliases, type]) =>
        findItemDocument(
          aliases,
          {
            type,
            partial: true
          }
        )
      )
    );
  }

  // ============================================================
  // NPC EQUIPMENT
  // ============================================================

  // ============================================================
  // CURRENCY
  // ============================================================


  return { preloadCommonLootItems };
}
