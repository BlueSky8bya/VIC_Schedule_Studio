import { expect, test, type Locator, type Page } from "@playwright/test";
import { DEFAULT_COMPANION_PREFERENCES } from "@/lib/ui/viewer-companion/preferences";
import { SETTINGS_EPOCH, SETTINGS_EPOCH_KEY } from "@/lib/ui/motion";

const posts = new WeakMap<Page, string[]>();
const expectedBlockedPosts = new WeakMap<Page, string[]>();
type ProbeWindow = Window & { panelRanges: number; panelWrites: number };
const section = (page: Page, key: string) => page.locator(`[data-panel-section="${key}"]:visible`);
const title = (section: Locator, name: string) => section.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  const blocked: string[] = []; posts.set(page, blocked);
  await page.route("**/*", route => {
    if (route.request().method() === "POST") { blocked.push(route.request().url()); return route.fulfill({ status: 500, body: "" }); }
    return route.continue();
  });
  await page.route("**/api/soop-live**", route => route.fulfill({ json: { live: false } }));
  await page.addInitScript(({ preferences, epoch, key }) => {
    localStorage.setItem(key, epoch); localStorage.setItem("vic.reduceMotion", "on");
    localStorage.setItem("vic.sound", "off"); localStorage.setItem("vic.ambient", "off");
    localStorage.setItem("vic.viewerCompanion", JSON.stringify({ version: 1, ...preferences }));
    localStorage.removeItem("vic.viewerCompanionCare");
    localStorage.removeItem("vic_panel_collapsed"); localStorage.setItem("vic_avatar_side", "left");
  // activeWhileVisible is ON by default since PLAN-121 (2026-10-19, UI_RULES "집·생활 장면 정정"): the creature keeps
  // playing while another program has focus. The parked-fold cost check below needs the owner's opt-out, where a
  // visible blur still ends in the finite rest.
  }, { preferences: { ...DEFAULT_COMPANION_PREFERENCES, enabled: true, activeWhileVisible: false, roam: false, jump: false, heartPrank: false, ambientPrank: false }, epoch: SETTINGS_EPOCH, key: SETTINGS_EPOCH_KEY });
});
test.afterEach(async ({ page }) => expect(posts.get(page)).toEqual(expectedBlockedPosts.get(page) ?? []));

async function expectCenteredHeading(panel: Locator, name: string) {
  await expect(panel.getByRole("heading", { name, exact: true })).toBeVisible();
  // Since e4f56c8f (2026-10-20) a collapsible title is [plus/minus | label | equal gutter] and optional actions sit in
  // their own grid column (panel-section.css). The real label glyphs are centred in the title column; with no
  // actions that column is the whole heading, so the label is centred in the card as before.
  const distance = await panel.evaluate(node => {
    const header = node.querySelector<HTMLElement>(".panel-section-heading")!, column = node.querySelector<HTMLElement>(".panel-section-title")!;
    const label = node.querySelector<HTMLElement>(".panel-section-label") ?? node.querySelector<HTMLElement>(".panel-section-title > span")!;
    const text = document.createRange(); text.selectNodeContents(label);
    const centre = (rect: DOMRect) => (rect.left + rect.right) / 2, glyphs = centre(text.getBoundingClientRect());
    return { title: Math.abs(centre(column.getBoundingClientRect()) - glyphs), heading: Math.abs(centre(header.getBoundingClientRect()) - glyphs),
      actions: Boolean(node.querySelector(".panel-section-actions")), label: label.textContent };
  });
  expect(distance.label).toBe(name);
  expect(distance.title).toBeLessThan(1);
  if (!distance.actions) expect(distance.heading).toBeLessThan(1);
}

// Since e42f8728 (2026-10-26, UI_RULES "Mobile tag filter is always open, titled `태그필터`, with no disclosure
// gutter") the agenda rail title is one unbroken word on one line, replacing the old two-line "태그 / 필터" wrap.
async function expectOneLineAgendaHeading(panel: Locator) {
  const title = await panel.locator(".panel-section-title > span").evaluate(label => {
    const range = document.createRange(); range.selectNodeContents(label);
    const rail = label.closest(".panel-section")!.getBoundingClientRect();
    const rects = [...range.getClientRects()];
    return { text: label.textContent, lines: new Set(rects.map(rect => Math.round(rect.top))).size,
      inside: rects.every(rect => rect.left >= rail.left - .5 && rect.right <= rail.right + .5) };
  });
  expect(title).toEqual({ text: "태그필터", lines: 1, inside: true });
}

test("anonymous desktop cards fold independently, retain state and keep the resident's home", async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1920, height: 1100 });
  await page.goto("/visual-fixture/poster"); await page.evaluate(() => document.fonts.ready);
  const tag = section(page, "tag-filter"), ambient = section(page, "season"), home = section(page, "companion-home");
  // Since e4ddc503 (2026-10-18) a desktop first visit with the companion ON starts with the filter and season
  // folded and only the home open (COMPANION_PANEL_SECTION_PREFERENCES); nothing is saved until a real toggle.
  expect(await page.evaluate(() => localStorage.getItem("vic.panelSections"))).toBeNull();
  for (const [panel, name, open] of [[tag, "태그 필터", false], [ambient, "계절 배경", false], [home, "빅타민 집", true]] as const) {
    await expect(panel).toHaveCount(1); await expectCenteredHeading(panel, name);
    await expect(title(panel, name)).toHaveAttribute("aria-expanded", String(open));
    await expect(panel.locator(".panel-section-body")).toHaveJSProperty("hidden", !open);
  }
  for (const [panel, name] of [[tag, "태그 필터"], [ambient, "계절 배경"]] as const) {
    await title(panel, name).click(); await expect(title(panel, name)).toHaveAttribute("aria-expanded", "true");
    await expectCenteredHeading(panel, name);
  }
  await expect(title(home, "빅타민 집")).toHaveAttribute("aria-expanded", "true");
  const selected = tag.locator(".legend-item").first(); await selected.click();
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  const ambientBytes = await page.evaluate(() => localStorage.getItem("vic.ambient"));
  const expandedHeight = (await tag.boundingBox())!.height;
  await title(tag, "태그 필터").focus(); await title(tag, "태그 필터").press("Enter");
  await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "false");
  await expect(tag.locator(".panel-section-body")).toHaveAttribute("hidden", "");
  await expect(selected).toHaveCount(1); await expect(selected).toBeHidden();
  expect((await tag.boundingBox())!.height).toBeLessThan(expandedHeight - 50);
  await expect(title(ambient, "계절 배경")).toHaveAttribute("aria-expanded", "true");
  await title(ambient, "계절 배경").click();
  await expect(ambient.getByRole("radiogroup", { includeHidden: true })).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("vic.ambient"))).toBe(ambientBytes);
  await home.getByRole("button", { name: "쿠션으로 돌아가 쉬기", exact: true }).click();
  const pet = page.locator(".vc-companion");
  await expect(pet).toHaveAttribute("data-platform", "companion-home", { timeout: 6000 });
  await title(home, "빅타민 집").click();
  await expect(home.locator(".vc-home-cushion")).toHaveCount(1);
  await expect(home.locator(".vc-home-cushion")).toBeHidden(); await expect(pet).toBeHidden();
  await expect(pet).toHaveAttribute("data-platform", "companion-home");
  await title(home, "빅타민 집").press("Space");
  await expect(pet).toBeVisible(); await expect(pet).toHaveAttribute("data-platform", "companion-home");
  await title(tag, "태그 필터").click(); await expect(selected).toBeVisible();
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(title(ambient, "계절 배경")).toHaveAttribute("aria-expanded", "false");
  // Exercise the focus-event branch explicitly; this is not native OS blur or
  // an OBS benchmark. The clock and the actual geometry observer remain real.
  await page.evaluate(() => {
    Object.defineProperty(document, "hasFocus", { configurable: true, value: () => false });
    dispatchEvent(new FocusEvent("blur"));
  });
  // The existing cushion command owns a finite12s nap. Visible blur honours
  // that action before its700ms rest +900ms yawn, rather than cancelling it.
  await expect(pet).toHaveAttribute("data-presence", "parked", { timeout: 18_000 });
  await page.evaluate(() => {
    const probe = window as unknown as ProbeWindow; probe.panelRanges = 0; probe.panelWrites = 0;
    const original = Range.prototype.getClientRects;
    Range.prototype.getClientRects = function () { probe.panelRanges++; return original.call(this); };
    new MutationObserver(records => { probe.panelWrites += records.length; }).observe(document.querySelector(".vc-companion")!, { subtree: true, attributes: true, attributeFilter: ["style", "data-state", "data-presence", "data-platform", "data-dreaming", "hidden"] });
  });
  for (const expanded of [false, true]) {
    await title(home, "빅타민 집").click();
    await expect(title(home, "빅타민 집")).toHaveAttribute("aria-expanded", String(expanded));
    await expect(pet).toHaveAttribute("data-platform", "companion-home");
    if (expanded) await expect(pet).toBeVisible(); else await expect(pet).toBeHidden();
    await page.waitForTimeout(1400); // allow the finite900ms follow + final120ms scan
    await page.evaluate(() => { const probe = window as unknown as ProbeWindow; probe.panelRanges = 0; probe.panelWrites = 0; });
    await page.locator(".public-event .event-main p").first().evaluate((node, spacing) => { (node as HTMLElement).style.letterSpacing = spacing; }, expanded ? ".02em" : ".01em");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => ({ ranges: (window as unknown as ProbeWindow).panelRanges, writes: (window as unknown as ProbeWindow).panelWrites, hidden: document.hidden, focused: document.hasFocus() }))).toEqual({ ranges: 0, writes: 0, hidden: false, focused: false });
    await expect(pet).toHaveAttribute("data-presence", "parked");
  }
  await page.evaluate(() => { Object.defineProperty(document, "hasFocus", { configurable: true, value: () => true }); dispatchEvent(new FocusEvent("focus")); });
  await expect(pet).toHaveAttribute("data-presence", "active");
  expect(await page.locator("[data-export-surface]").evaluate(node => (node as HTMLElement).offsetWidth)).toBe(1840);
  await expect(page.locator("[data-export-surface] .vc-home,[data-export-surface] .vc-companion")).toHaveCount(0);
  await page.screenshot({ path: ".scratch-pw/panel-section-desktop.png" });
});

// 2026-10-26 (e42f8728, UI_RULES "Mobile tag filter is always open, titled `태그필터`, with no disclosure gutter. Desktop
// folding preference remains effective on desktop only") replaced the phone rail's disclosure, and the companion with
// its home has never been offered on the phone agenda (PLAN-098/099 "모바일 제외"), so there is no compact home to fold.
test.describe("real touch agenda rail", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("agenda tag filter stays open under one centred one-line title and the phone has no companion home", async ({ page }) => {
    const saved = JSON.stringify({ version: 1, "tag-filter": false, season: false, "companion-home": false });
    await page.addInitScript(saved => localStorage.setItem("vic.panelSections", saved), saved);
    await page.goto("/visual-fixture/poster"); await page.evaluate(() => document.fonts.ready);
    const tag = section(page, "tag-filter"); await expect(tag).toHaveCount(1);
    await expectCenteredHeading(tag, "태그필터"); await expectOneLineAgendaHeading(tag);
    await expect(tag.locator(".panel-section-toggle,.panel-section-disclosure")).toHaveCount(0);
    await expect(tag).not.toHaveAttribute("data-panel-collapsible"); await expect(tag).not.toHaveAttribute("data-panel-collapsed");
    await expect(tag.locator(".panel-section-body")).toHaveJSProperty("hidden", false);
    const first = tag.locator(".agenda-legend-tag").first(), height = (await tag.boundingBox())!.height;
    await expect(first).toBeVisible();
    // A real tap on the title is not a control: nothing folds and the saved desktop choice is untouched.
    await tag.getByRole("heading", { name: "태그필터", exact: true }).tap();
    await expect(first).toBeVisible(); expect((await tag.boundingBox())!.height).toBe(height);
    await first.tap(); await expect(first).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => localStorage.getItem("vic.panelSections"))).toBe(saved);
    await expect(page.locator('.vc-companion,.vc-home,.vc-home-launcher,[data-panel-section="companion-home"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "빅타민 집 열기", exact: true })).toHaveCount(0);
    await page.screenshot({ path: ".scratch-pw/panel-section-touch.png" });
  });
});

// c40586c2 (2026-10-16, PLAN-062 "same ... disclosure persistence") made the desktop studio filter the same shared,
// remembered disclosure as the viewer's; only the agenda rail (studio and viewer alike) is always open.
test("studio desktop shares the remembered disclosure, its agenda rail stays open and the viewer preview folds the same way", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1920, height: 1100 });
  await page.goto("/visual-fixture/studio"); await page.evaluate(() => document.fonts.ready);
  let tag = section(page, "tag-filter"); await expectCenteredHeading(tag, "태그 필터");
  await expect(title(tag, "태그 필터")).toHaveCount(1);
  await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "false");
  await title(tag, "태그 필터").click(); await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "true");
  await expectCenteredHeading(tag, "태그 필터");
  await expect(tag.locator(".tag-legend-filter").first()).toBeVisible();
  await page.screenshot({ path: ".scratch-pw/panel-section-studio.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  tag = section(page, "tag-filter"); await expectCenteredHeading(tag, "태그필터");
  await expectOneLineAgendaHeading(tag);
  await expect(tag.locator(".panel-section-toggle,.panel-section-disclosure")).toHaveCount(0); await expect(tag.locator(".agenda-legend-tag").first()).toBeVisible();
  await page.screenshot({ path: ".scratch-pw/panel-section-studio-agenda.png" });
  await page.setViewportSize({ width: 1920, height: 1100 });
  // Studio preview refreshes its public snapshot through one read-only server
  // action. Block that POST as well: the initial sanitized fixture is enough
  // for this UI check, and no request is ever forwarded to a real database.
  expectedBlockedPosts.set(page, [new URL("/visual-fixture/studio?viewer=1", baseURL).href]);
  await page.goto("/visual-fixture/studio?viewer=1");
  // The preview reads the same three booleans: the filter opened in the studio above is open here, season is still
  // on its companion default.
  tag = section(page, "tag-filter"); await expectCenteredHeading(tag, "태그 필터");
  await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "true");
  await title(tag, "태그 필터").click(); await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "false");
  const ambient = section(page, "season"); await expect(title(ambient, "계절 배경")).toHaveAttribute("aria-expanded", "false");
  await title(ambient, "계절 배경").click();
  await expect(title(ambient, "계절 배경")).toHaveAttribute("aria-expanded", "true");
  await expect(title(tag, "태그 필터")).toHaveAttribute("aria-expanded", "false");
  await expect(section(page, "companion-home").getByRole("heading", { name: "빅타민 집", exact: true })).toBeVisible();
  await page.screenshot({ path: ".scratch-pw/panel-section-preview.png" });
});
