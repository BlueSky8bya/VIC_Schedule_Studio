import type { Locator, Page } from "@playwright/test";

/** The settings window's content is its own chunk since 2026-11-23 (2a6d797e):
 * the window opens first with "설정 여는 중…" and its tab list arrives a moment
 * later. Asking `tab.isVisible()` right after the gear click therefore answers
 * "no" and silently leaves the window on its first tab. Every tab named here is
 * rendered at every width (side list when wide, top row when narrow), so this
 * waits for the tab itself and clicks it. `scope` is the page or the window. */
export async function showSettingsTab(scope: Page | Locator, name: string) {
  await scope.getByRole("tablist", { name: "설정 묶음", exact: true }).getByRole("tab", { name, exact: true }).click();
}
