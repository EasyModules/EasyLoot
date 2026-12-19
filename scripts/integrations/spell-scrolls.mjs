export function getActorSpells(actor, _cr) {
  const maximum = getCasterMaximumSpellLevel(actor);

  return actor.items.filter(item => {
    if (item.type !== "spell") {
      return false;
    }

    const level = Number(
      foundry.utils.getProperty(
        item,
        "system.level"
      ) ?? 0
    );

    /*
     * Cantrips do not generate spell scrolls.
     */
    return (
      level >= 1 &&
      level <= maximum
    );
  });
}

export function getCasterMaximumSpellLevel(actor) {
  const knownLevels = actor.items.filter(item => item.type === "spell").map(item => Number(item.system?.level ?? 0));
  const slots = actor.system?.spells ?? {};
  const slotLevels = Object.entries(slots).filter(([key, value]) => /^spell[1-9]$/.test(key) && Number(value?.max ?? 0) > 0).map(([key]) => Number(key.replace("spell", "")));
  return Math.min(9, Math.max(0, ...knownLevels, ...slotLevels));
}

export async function convertSpellToScroll(spell) {
  const ItemClass = CONFIG.Item.documentClass;
  const method = ItemClass?.createScrollFromSpell;

  if (typeof method !== "function") return null;

  const normalizeScrollData = result => {
    if (!result) return null;
    const data = typeof result.toObject === "function"
      ? result.toObject()
      : foundry.utils.deepClone(result);

    delete data._id;
    delete data.folder;
    delete data.sort;
    delete data.ownership;
    foundry.utils.setProperty(data, "system.quantity", 1);
    return data;
  };

  /*
   * dnd5e 5.3+ and 6.x support suppressing the scroll-creation dialog.
   * Pass the real ItemDocument first so owned spells retain their Actor
   * context (including modern spellcasting attack/DC data) during conversion.
   */
  try {
    const result = await method.call(ItemClass, spell, {}, { dialog: false });
    return normalizeScrollData(result);
  } catch (firstError) {
    /*
     * Guarded fallback for third-party/older data that only accepts raw spell
     * data. No DOM automation is used; the conversion remains non-interactive.
     */
    try {
      const spellData = typeof spell?.toObject === "function"
        ? spell.toObject()
        : foundry.utils.deepClone(spell);
      const result = await method.call(ItemClass, spellData, {}, { dialog: false });
      return normalizeScrollData(result);
    } catch (secondError) {
      console.warn(`EasyLoot | Could not create a spell scroll from "${spell?.name ?? "Unknown Spell"}".`, {
        firstError,
        secondError
      });
      return null;
    }
  }
}

