import assert from "node:assert/strict";
import { test } from "node:test";
import { runtime, item, actor, plain } from "./helpers/runtime.mjs";
import * as catalog from "../scripts/integrations/item-catalog.mjs";

test("catalog does not export mutable cache state", () => {
  for (const key of ["itemCache", "canonicalItemCache", "itemPackIndexes", "itemPackIndexesPromise"]) {
    assert.equal(Object.hasOwn(catalog, key), false);
  }
});

test("World Item events invalidate positive and negative lookups; embedded Items leave them intact", async () => {
  const r = runtime();
  const first = item("Synthetic Override");
  r.game.items.set("override", first);
  assert.equal(await r.invoke("findItemDocument", first.name), first);
  const next = item(first.name, "tool", { _id: "replacement" });
  r.game.items.set("override", next);
  await r.emit("updateItem", { parent: actor() });
  assert.equal(await r.invoke("findItemDocument", first.name), first);
  await r.emit("updateItem", next);
  assert.equal(await r.invoke("findItemDocument", next.name), next);
  assert.equal(await r.invoke("findItemDocument", "Previously Missing", { partial: false }), null);
  const created = item("Previously Missing");
  r.game.items.set("created", created);
  await r.emit("createItem", created);
  assert.equal(await r.invoke("findItemDocument", created.name, { partial: false }), created);
  r.game.items.delete("override");
  await r.emit("deleteItem", next);
  assert.equal(await r.invoke("findItemDocument", next.name, { partial: false }), null);
});

test("compendium creation/deletion reloads indexes and canonical cache", async () => {
  const r = runtime(); let reads = 0;
  const first = item("Synthetic Canonical"); let document = first;
  const pack = { collection: "world.synthetic", documentName: "Item", metadata: {},
    getIndex: async () => { reads++; return [{ _id: "synthetic", name: first.name, type: "tool" }]; },
    getDocument: async () => document };
  r.game.packs.push(pack);
  assert.equal(await r.invoke("findCanonicalItemDocument", first.name, "tool"), first);
  assert.equal(await r.invoke("findCanonicalItemDocument", first.name, "tool"), first);
  assert.equal(reads, 1);
  document = item(first.name, "tool", { _id: "second" });
  await r.emit("createCompendium", pack);
  assert.equal(await r.invoke("findCanonicalItemDocument", first.name, "tool"), document);
  assert.equal(reads, 2);
  r.game.packs.length = 0;
  await r.emit("deleteCompendium", pack);
  assert.equal(await r.invoke("findCanonicalItemDocument", first.name, "tool"), null);
});

test("lookup context follows source disabling and edition changes without stale results", async () => {
  const r = runtime();
  const modern = item("Synthetic Edition", "tool", { _id: "modern" });
  const legacy = item("Synthetic Edition", "tool", { _id: "legacy" });
  for (const [doc, collection, rules] of [[modern, "world.modern", "2024"], [legacy, "world.legacy", "2014"]]) {
    r.game.packs.push({ collection, documentName: "Item", metadata: {},
      getIndex: async () => [{ _id: doc.id, name: doc.name, type: doc.type, system: { source: { rules } } }], getDocument: async () => doc });
  }
  assert.equal(await r.invoke("findItemDocument", modern.name), modern);
  r.settings.set("dnd5e.packSourceConfiguration", { "world.modern": false });
  assert.equal(await r.invoke("findItemDocument", modern.name), legacy);
  r.settings.set("dnd5e.packSourceConfiguration", {});
  r.settings.set("dnd5e.rulesVersion", "legacy");
  assert.equal(await r.invoke("findItemDocument", modern.name), legacy);
});

test("failed indexes are skipped; document lookup failure propagates without caching a false success", async () => {
  const r = runtime();
  r.game.packs.push({ collection: "world.broken", documentName: "Item", getIndex: async () => { throw new Error("Synthetic index failure"); } });
  let failed = true; const doc = item("Synthetic Retry");
  r.game.packs.push({ collection: "world.retry", documentName: "Item", metadata: {},
    getIndex: async () => [{ _id: doc.id, name: doc.name, type: doc.type }],
    getDocument: async () => { if (failed) throw new Error("Synthetic document failure"); return doc; } });
  await assert.rejects(r.invoke("findItemDocument", doc.name), /Synthetic document failure/);
  failed = false;
  assert.equal(await r.invoke("findItemDocument", doc.name), doc);
});

test("native Gear conversion failure falls back without changing original item data", async () => {
  const r = runtime();
  const source = item("Synthetic Native Tool", "tool", { system: { quantity: 2, properties: ["gear"], source: { rules: "2014" } } });
  source.system.asGear = async () => { throw new Error("Synthetic native conversion failure"); };
  const before = plain(source.toObject());
  const npc = actor(); npc.items = [source];
  const entries = await r.invoke("getNpcGear", npc);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].quantity, 2);
  assert.equal(entries[0].source, "actor.items");
  assert.equal(entries[0].item.system.source.rules, "2014");
  assert.deepEqual(plain(source.toObject()), before);
});
