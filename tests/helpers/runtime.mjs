import vm from "node:vm";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const BASELINE = "612c71c9fdef0edcab20ba0cb7796845bcbce8c2";
const root = fileURLToPath(new URL("../../", import.meta.url));
let baselineSource;
export function sourceFor(baseline = false) {
  if (!baseline) {
    // Synchronous characterization retains access to internal functions. A
    // separate test links/evaluates the actual ES modules without flattening.
    const seen = new Set();
    function flatten(url) {
      if (seen.has(url.href)) return "";
      seen.add(url.href);
      let prefix = "";
      const source = readFileSync(url, "utf8").replace(/^import .*?["'](.+?)["'];\s*$/gm, (_, path) => {
        prefix += flatten(new URL(path, url)); return "";
      }).replace(/^export /gm, "");
      return prefix + source + "\n";
    }
    return flatten(new URL("../../scripts/main.mjs", import.meta.url));
  }
  return baselineSource ??= execFileSync("git", ["show", `${BASELINE}:scripts/easy-loot.js`], { cwd: root, encoding: "utf8", maxBuffer: 1024 * 1024 });
}
export function plain(value) {
  return JSON.parse(JSON.stringify(value, (_, entry) => {
    const type = Object.prototype.toString.call(entry);
    if (type === "[object Set]") return [...entry];
    if (type === "[object Map]") return Object.fromEntries(entry);
    return entry;
  }));
}
const clone = value => JSON.parse(JSON.stringify(value));
function getProperty(value, path) {
  if (Object.hasOwn(value ?? {}, path)) return value[path];
  return path.split(".").reduce((object, key) => object?.[key], value);
}
function setProperty(value, path, entry) {
  const keys = path.split(".");
  const last = keys.pop();
  const parent = keys.reduce((object, key) => object[key] ??= {}, value);
  parent[last] = entry;
  return true;
}
export function item(name = "Synthetic Tool", type = "tool", overrides = {}) {
  const data = { _id: "gear1", name, type, img: "icons/svg/item-bag.svg", system: { quantity: 1, properties: [], activities: {}, source: { rules: "2024" } }, ...overrides };
  return { ...data, id: data._id, toObject: () => clone(data) };
}
export function actor(name = "Goblin Smith", type = "humanoid", cr = 2, overrides = {}) {
  return { id: "actor1", uuid: "Actor.actor1", name, type: "npc", hasPlayerOwner: false, ownership: {}, items: [],
    system: { details: { type: { value: type, subtype: "" }, cr }, attributes: { hp: { value: 0, max: 10 } } }, ...overrides };
}

export function runtime({ baseline = false, seed = 42, configuration = {}, evaluateSource = true } = {}) {
  const calls = [], hooks = new Map(), settings = new Map([["easy-loot.lootConfiguration", clone(configuration)]]), documents = new Map();
  let state = seed >>> 0, nextId = 0;
  const rngTrace = [];
  const math = Object.create(Math);
  math.random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = state / 4294967296;
    rngTrace.push(value); return value;
  };
  class Clock extends Date { static now() { return 1700000000000; } }
  class Collection extends Map {
    find(fn) { return [...this.values()].find(fn); }
    filter(fn) { return [...this.values()].filter(fn); }
    [Symbol.iterator]() { return this.values(); }
    get contents() { return [...this.values()]; }
  }
  const users = new Collection([["gm", { id: "gm", isGM: true, active: true }], ["player", { id: "player", isGM: false, active: true }]]);
  users.activeGM = users.get("gm");
  const tokens = new Collection();
  tokens.controlled = []; tokens.placeables = [];
  const packList = [];
  packList.get = key => packList.find(pack => pack.collection === key);
  const game = {
    user: users.get("gm"), users, items: new Collection(), packs: packList, macros: new Collection(),
    system: { id: "dnd5e", version: "6.0.3" }, modules: new Map([...["easy-loot", "item-piles", "itempilesdnd5e"].map(id => [id, { active: true }])]),
    i18n: { localize: key => key, format: (key, values) => `${key}:${JSON.stringify(values)}` },
    settings: {
      get: (scope, key) => settings.get(`${scope}.${key}`),
      set: async (scope, key, value) => { settings.set(`${scope}.${key}`, clone(value)); calls.push(["setting.set", scope, key]); },
      register: (scope, key, options) => { calls.push(["setting.register", scope, key]); if (!settings.has(`${scope}.${key}`)) settings.set(`${scope}.${key}`, clone(options.default)); },
      registerMenu: (scope, key) => calls.push(["menu.register", scope, key])
    }
  };
  const canvas = { ready: true, scene: { id: "scene1", grid: { size: 100 } }, grid: { size: 100 }, tokens };
  const context = vm.createContext({
    game, canvas, Math: math, Date: Clock,
    ui: { notifications: Object.fromEntries(["info", "warn", "error"].map(level => [level, message => calls.push([`notification.${level}`, message])])) },
    console: Object.fromEntries(["log", "warn", "error", "debug", "info"].map(level => [level, (...args) => calls.push([`console.${level}`, String(args[0])])])),
    Hooks: {
      on: (name, fn) => { const list = hooks.get(name) ?? []; list.push({ fn, once: false }); hooks.set(name, list); },
      once: (name, fn) => { const list = hooks.get(name) ?? []; list.push({ fn, once: true }); hooks.set(name, list); },
      callAll: (name, ...args) => { calls.push(["hook", name]); for (const entry of hooks.get(name) ?? []) entry.fn(...args); }
    },
    foundry: { utils: { deepClone: clone, getProperty, setProperty, hasProperty: (value, path) => getProperty(value, path) !== undefined, randomID: () => `synthetic${++nextId}` }, applications: { api: { ApplicationV2: class {} } } },
    FormApplication: class {},
    CONST: { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 }, TOKEN_DISPOSITIONS: { NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { HOVER: 20 } },
    FilePicker: class { static async browse() { return { files: [], dirs: [] }; } },
    fromUuid: async uuid => documents.get(uuid) ?? null,
    requestAnimationFrame: fn => { fn(); return 1; },
    Macro: { create: async data => { const id = `macro${++nextId}`; const macro = { ...clone(data), id, getFlag: (scope, key) => data.flags?.[scope]?.[key], update: async patch => Object.assign(macro, patch) }; game.macros.set(id, macro); calls.push(["macro.create", data.command]); return macro; } }
  });
  if (evaluateSource) vm.runInContext(sourceFor(baseline), context, { filename: baseline ? "baseline-1.0.4.js" : "runtime-characterization.js", timeout: 5000 });
  const evaluate = expression => vm.runInContext(expression, context, { timeout: 5000 });
  const invoke = (name, ...args) => {
    if (!/^[\w$]+$/.test(name)) throw new Error("Expected a function name");
    context.__testArgs = args;
    return evaluate(`${name}(...__testArgs)`);
  };
  const emit = async (name, ...args) => {
    const list = [...(hooks.get(name) ?? [])];
    hooks.set(name, list.filter(entry => !entry.once));
    for (const { fn } of list) await fn(...args);
  };
  function token(source = actor(), linked = false) {
    const document = { documentName: "Token", id: "token1", uuid: "Scene.scene1.Token.token1", name: source.name, x: 0, y: 0, height: 1, elevation: 0, actorLink: linked,
      delete: async () => calls.push(["source.delete"]) };
    const value = { id: document.id, name: source.name, actor: source, document };
    document.object = value; document.actor = source;
    tokens.set(value.id, value); tokens.controlled = [value]; tokens.placeables = [value];
    return value;
  }
  function piles({ fail = "", gate = null } = {}) {
    game.itempiles = { API: {
      createItemPile: async options => {
        calls.push(["pile.create", plain(options)]);
        if (gate) await gate;
        if (fail === "create") throw new Error("Synthetic create failure");
        const pileActor = { effects: new Collection(), update: async patch => calls.push(["pile.actor.update", plain(patch)]), setFlag: async (scope, key, value) => calls.push(["pile.actor.flag", key, value]) };
        const pile = { documentName: "Token", id: "pile1", actor: pileActor, name: "Synthetic Pile", texture: { src: options.tokenOverrides.texture.src },
          update: async patch => { if (fail === "finalize" && Object.hasOwn(patch, "width")) throw new Error("Synthetic finalization failure"); calls.push(["pile.token.update", plain(patch)]); },
          setFlag: async (scope, key, value) => calls.push(["pile.token.flag", key, value]) };
        return pile;
      },
      addItems: async (pile, entries) => { calls.push(["pile.items", plain(entries)]); if (fail === "items") throw new Error("Synthetic items failure"); return entries; },
      addCurrencies: async (pile, currencies) => { calls.push(["pile.coins", currencies]); if (fail === "coins") throw new Error("Synthetic coins failure"); }
    } };
  }
  return { context, game, canvas, calls, hooks, settings, documents, rngTrace, evaluate, invoke, emit, token, piles };
}

export const EMPTY_LOOT = {
  currencies: { cp: false, sp: false, ep: false, gp: false, pp: false },
  valuables: { gems: false, rings: false, necklaces: false },
  narrativeItems: false, narrativeHooks: false, healingPotions: false, spellScrolls: false,
  usefulTools: false, supplies: false, miscellaneous: false, carryingItems: false
};
