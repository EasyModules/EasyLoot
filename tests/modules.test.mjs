import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { runtime, plain, actor, EMPTY_LOOT } from "./helpers/runtime.mjs";
import { createRng } from "../scripts/core/rng.mjs";
import { createRunContext, createCreatureContext } from "../scripts/core/context.mjs";
import { normalizeRunOptions } from "../scripts/core/configuration.mjs";

test("pure foundations import without Foundry globals and isolate RNG instances", () => {
  let draws = 0;
  const low = createRng(() => { draws++; return 0; });
  const high = createRng(() => 0.999);
  assert.equal(low.randomInt(1, 6), 1);
  assert.equal(high.randomInt(1, 6), 6);
  assert.equal(low.chance(0, { forceAllDrops: true }), false);
  assert.equal(low.chance(25, { forceAllDrops: true }), true);
  assert.equal(draws, 1);
  assert.equal(low.weightedChoice({ first: 1, second: 1 }), "first");
  assert.equal(high.weightedChoice({ first: 1, second: 1 }), "second");
  const options = normalizeRunOptions({ automaticLootOnDeath: true, wealthLevel: "invalid" });
  assert.equal(options.automaticLootMode, "death");
  const run = createRunContext(false, options);
  assert.equal(run.wealthLevel, "normal");
  assert.equal(createCreatureContext(run, 0.25, {}).crLootMultiplier, 1.005);
  assert.equal(Object.isFrozen(run), true);
});

test("manifest links an acyclic real ES graph; repeated evaluation registers one runtime", async () => {
  assert.equal(typeof vm.SourceTextModule, "function", "Run with node --experimental-vm-modules --test tests/*.test.mjs");
  const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url)));
  assert.equal(manifest.scripts, undefined);
  assert.deepEqual(manifest.esmodules, ["scripts/main.mjs"]);
  const r = runtime({ evaluateSource: false }); r.piles();
  const modules = new Map(), edges = new Map();
  function load(url) {
    if (modules.has(url.href)) return modules.get(url.href);
    const source = readFileSync(url, "utf8");
    const mod = new vm.SourceTextModule(source, { context: r.context, identifier: url.href });
    modules.set(url.href, mod); edges.set(url.href, []); return mod;
  }
  const entry = load(new URL("../scripts/main.mjs", import.meta.url));
  await entry.link((specifier, parent) => {
    assert.ok(specifier.startsWith("./") || specifier.startsWith("../"));
    const target = new URL(specifier, parent.identifier);
    assert.ok(target.href.startsWith(new URL("../scripts/", import.meta.url).href));
    edges.get(parent.identifier).push(target.href); return load(target);
  });
  function check(node, stack = new Set()) {
    assert.equal(stack.has(node), false, `Import cycle: ${node}`);
    const next = new Set(stack).add(node);
    for (const child of edges.get(node)) check(child, next);
  }
  check(entry.identifier);
  const initialCanvas = r.context.canvas;
  delete r.context.canvas; // Real Foundry has no canvas while importing ES modules.
  await entry.evaluate();
  r.context.canvas = initialCanvas;
  const registrations = [...r.hooks].map(([name, handlers]) => [name, handlers.length]);
  await entry.evaluate();
  assert.deepEqual([...r.hooks].map(([name, handlers]) => [name, handlers.length]), registrations);
  assert.equal(r.hooks.get("init").length, 1);
  assert.equal(r.hooks.get("ready").length, 1);
  await r.emit("init"); await r.emit("ready");
  assert.equal(r.game.easyLoot, r.game.autoLoot);
  assert.equal(r.game.modules.get("easy-loot").api, r.game.easyLoot);
  assert.equal(r.game.easyLoot.version, "2.0.0");
  const result = await r.game.easyLoot.generate({ tokens: [r.token(actor())], ...EMPTY_LOOT, deleteTokens: false });
  assert.equal(result.successCount, 1);
  assert.equal(r.calls.filter(call => call[0] === "pile.create").length, 1);
  assert.equal(plain(r.game.easyLoot.getConfiguration()).automaticLootMode, "off");
});
