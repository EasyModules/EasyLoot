// Maintainer-only capture from the pinned Git commit. Never regenerate from the
// working tree to hide differences introduced by a refactor.
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { BASELINE, sourceFor } from "./helpers/runtime.mjs";
import { capture } from "./helpers/corpus.mjs";

const snapshot = { baseline: BASELINE, sourceSha256: createHash("sha256").update(sourceFor(true)).digest("hex"), ...capture({ baseline: true }) };
writeFileSync(new URL("./fixtures/baseline-1.0.4.json", import.meta.url), `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Captured ${snapshot.identities.length} identities and ${snapshot.rewards.length} reward scenarios from ${BASELINE}.`);
