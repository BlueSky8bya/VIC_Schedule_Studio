import { resolve } from "node:path";

/**
 * Where a spec writes its once-only ("wx") evidence.
 *
 * A certification run names the folder itself (the env value) and must never overwrite what is there. A plain suite
 * run has no such folder; these specs used to fall back to one fixed path under .scratch-pw, so the second plain run
 * on a machine failed every one of them with EEXIST before or after the real assertions. Without a named folder the
 * evidence goes to a folder of this worker process under test-results, which Playwright clears at the start of a run.
 */
export function evidenceDir(named: string | undefined, label: string): string {
  return named ? resolve(named) : resolve("test-results", ".plain-suite-evidence", label, `${process.pid}-${Date.now()}`);
}
