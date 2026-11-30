import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The replay-chat queue is three SQL functions that must agree on which replays they serve:
// vod_chat_pick_jobs offers work, vod_chat_commit_job stores it, vod_chat_profile publishes it.
// 0162/0163 rewrote commit and profile from an older body and narrowed them to auth_no=101 while the picker
// kept offering 107. Every 107 replay was then collected, refused at commit and returned to the head of the
// queue on each run; for 17 days it starved gap retries and halved the budget of new replays (0174).
// The rule is checked on the newest definition of each function, wherever a later migration puts it.
const dir = "db/migrations";
const files = readdirSync(dir).filter(name => /^\d{4}_.*\.sql$/.test(name)).sort();

function newestBody(fn: string): { file: string; body: string } {
  const head = new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${fn}\\s*\\(`, "gi");
  for (const file of [...files].reverse()) {
    const sql = readFileSync(`${dir}/${file}`, "utf8");
    const starts = [...sql.matchAll(head)].map(m => m.index!);
    if (!starts.length) continue;
    const start = starts.at(-1)!;
    const tag = /\$[a-z_]*\$/i.exec(sql.slice(start))![0];
    const open = sql.indexOf(tag, start);
    return { file, body: sql.slice(start, sql.indexOf(tag, open + tag.length)) };
  }
  throw new Error(`${fn} is not defined in any migration`);
}

function accepted(body: string): string[] {
  const sets = [...body.matchAll(/auth_no\s*(?:=\s*(\d+)|in\s*\(([^)]*)\)|=\s*any\s*\(\s*array\s*\[([^\]]*)\])/gi)]
    .map(m => (m[1] ?? m[2] ?? m[3]).split(",").map(n => n.trim()).sort().join(","));
  return [...new Set(sets)];
}

it("picker, commit and profile of the replay-chat queue accept the same replays", () => {
  const picker = newestBody("vod_chat_pick_jobs");
  const offered = accepted(picker.body);
  expect(offered, `${picker.file} picker`).toEqual(["101,107"]);
  for (const fn of ["vod_chat_commit_job", "vod_chat_profile"]) {
    const found = newestBody(fn);
    expect(accepted(found.body), `${fn} in ${found.file} must accept exactly what the picker offers`).toEqual(offered);
  }
});
