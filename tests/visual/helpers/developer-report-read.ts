import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Route } from "@playwright/test";

/** The developer studio's report inbox asks for its badge number once on mount
 * (report-inbox-button.tsx, 02b4295a 2026-11-13). It is a server-action POST
 * to the page's own path, but a read: nothing is stored. A spec that forbids
 * every POST and opens the developer fixture (the deploy badge is developer-only
 * since 99cee62b, 2026-11-26) must let exactly this one read through.
 * It is answered here ("0 unseen") and never reaches the server. Returns true
 * when the route was this read and has been fulfilled. */
let ids: Set<string> | undefined;
export function fulfillDeveloperReportCountRead(route: Route): boolean {
  if (!ids) {
    const manifest = JSON.parse(readFileSync(resolve(process.env.VISUAL_TEST_BUILD_DIR ?? ".next", "server/server-reference-manifest.json"), "utf8")).node as Record<string, { exportedName?: string }>;
    ids = new Set(Object.entries(manifest).filter(([, action]) => action.exportedName === "getUnseenReportCountAction").map(([id]) => id));
  }
  const request = route.request();
  if (request.method() !== "POST" || new URL(request.url()).pathname !== "/visual-fixture/studio" || !ids.has(request.headers()["next-action"] ?? "")) return false;
  void route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":[],"b":"fixture"}\n1:0\n` });
  return true;
}
