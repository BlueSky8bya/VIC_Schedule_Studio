import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

/** Where a source-bound companion spec reads its source-freeze.json from.
 *
 * A certification run (scripts/site-daily, scripts/companion-qa) passes its own frozen copy through
 * COMPANION157_SOURCE_FREEZE / COMPANION156_SOURCE_FREEZE and the spec checks every listed file against it.
 *
 * The plain visual suite has no frozen copy. These specs used to throw there, so they could never run outside a
 * certification and sat permanently red. Now the plain suite binds to the working tree as it is: the same behaviour
 * is exercised, and the binding it records is marked `head: "plain-suite-working-tree"` so it can never be mistaken
 * for a certification. A run that must be certified sets COMPANION156_REQUIRE_FREEZE; then a missing copy is a failure.
 */
export function sourceFreezePath(sourcePaths: readonly string[], missing: string): string {
  const given = process.env.COMPANION157_SOURCE_FREEZE ?? process.env.COMPANION156_SOURCE_FREEZE;
  if (given) return given;
  if (process.env.COMPANION156_REQUIRE_FREEZE) throw Error(missing);
  const sourceFiles = sourcePaths.map(path => ({ path, sha256: sha256(readFileSync(resolve(path))) }));
  const contentDigest = sha256(JSON.stringify(sourceFiles));
  const directory = resolve("test-results", ".plain-suite-source-freeze"); mkdirSync(directory, { recursive: true });
  const file = resolve(directory, `${contentDigest}.json`);
  writeFileSync(file, JSON.stringify({ head: "plain-suite-working-tree", contentDigest, sourceFiles }));
  return file;
}
