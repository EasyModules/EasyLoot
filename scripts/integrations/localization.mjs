export function localize(key) {
  return game.i18n.localize(key);
}

export function format(key, data = {}) {
  return game.i18n.format(key, data);
}
