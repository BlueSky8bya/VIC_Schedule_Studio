import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { showSettingsTab } from "./helpers/settings-window";

// Exercise the shipped theme, not a synthetic set of inline token overrides.
// API writes and external media are intercepted: local config may use production.
async function prepare(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("vic-autologin", "1");
    for (const [key, value] of Object.entries({
      "vic.settingsEpoch": "2026-09-04", "vic.dark": "on", "vic.eyeComfort": "on",
      "vic.reduceMotion": "on", "vic.ambient": "off", "vic.gfxPref": "max"
    })) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  });
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname)) return route.abort();
    if (req.method() !== "GET") return route.fulfill({ json: { ok: false, error: "Fixture only" } });
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname.endsWith("/vod-timeline")) return route.fulfill({ json: {
      authorNick: "샘플 팬", entries: Array.from({ length: 6 }, (_, i) => ({
        sec: i * 600, label: ["오늘의 이야기", "함께 웃는 시간", "여름 노래"][i % 3],
        section: i < 3 ? "소통" : "노래", depth: i === 1 ? 1 : 0
      }))
    } });
    if (url.pathname.endsWith("/vod-chat")) return route.fulfill({ json: {
      binSec: 120, laughTier: "high", bins: Array.from({ length: 60 }, (_, i) => ({
        i, h: .2 + (i % 7) / 10, d: .4, l: .3, t: ["샘플"]
      }))
    } });
    if (url.pathname.endsWith("/search")) return route.fulfill({ json: {
      query: "노래", hits: [
        { kind: "event", eventId: "sample", dateKey: "2026-06-15", title: "여름 노래 방송", snippet: "함께하는 저녁", score: 2, exact: true, popularity: .8 },
        { kind: "chapter", titleNo: 900000001, dateKey: "2026-06-15", title: "여름 노래", snippet: "샘플 방송", sec: 600, durationMs: 7200000, section: "노래", score: 1, exact: true, popularity: .7 }
      ]
    } });
    if (url.pathname.endsWith("/broadcast")) return route.fulfill({ json: {
      months: [{ ym: "2026-06", hours: 60, days: 20 }], daily: Array.from({ length: 30 }, (_, i) => i % 4 ? 3 : 0)
    } });
    return route.fulfill({ json: { isLive: false, hits: [], terms: [], suggestions: [], months: [], daily: [] } });
  });
}
async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500); // Let layout springs and portal transitions finish.
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true, animations: "disabled" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
}
async function darkSurface(page: Page, selector: string) {
  const rgb = await page.locator(selector).first().evaluate(el => {
    const layers: number[][] = [];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const rgba = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)!.map(Number);
      layers.push([...rgba.slice(0, 3), rgba[3] ?? 1]);
    }
    return layers.reverse().reduce((base, [r, g, b, a]) =>
      [r, g, b].map((v, i) => v * a + base[i] * (1 - a)), [255, 255, 255]);
  });
  expect(Math.max(...rgb), `${selector}: ${rgb}`).toBeLessThan(100);
}
// The dark switch became the three-way 화면 모드 choice on the 화면 tab (2026-10-06, 2ec45b35).
function themeChoices(page: Page) {
  const mode = page.getByRole("radiogroup", { name: "화면 모드 고르기", exact: true });
  return { light: mode.getByRole("radio", { name: "밝게", exact: true }), dark: mode.getByRole("radio", { name: "어둡게", exact: true }) };
}
test.beforeEach(async ({ page }) => { await prepare(page); });

test("untagged cards, period ribbons and mobile VOD links use dark surfaces", async ({ page }, info) => {
  // Expired support campaigns are intentionally hidden; inspect the fixture while active.
  await page.clock.setFixedTime(new Date("2026-06-20T12:00:00+09:00"));
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/poster?links=1");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator(".support-bar:not(.sb-period)").first().waitFor();
  await page.waitForTimeout(500);
  await darkSurface(page, '.public-event:not([data-color]):not([data-mixed]):not(.teaser)');
  const ribbon = await page.locator(".support-bar.sb-period").first().evaluate(el => getComputedStyle(el).backgroundImage);
  expect(ribbon).toContain("rgb(48, 74, 83)");
  const period = page.locator(".support-bar.sb-period").first();
  await period.hover();
  expect(await period.locator(".sb-title").evaluate(el => getComputedStyle(el).color)).toBe("rgb(173, 221, 237)");
  const support = page.locator(".support-bar:not(.sb-period)").first();
  await expect(async () => {
    await page.mouse.move(0, 0);
    await support.hover();
    await expect(support).toHaveClass(/is-hover/, { timeout: 500 });
  }).toPass({ timeout: 5000 });
  expect(await support.evaluate(el => getComputedStyle(el).backgroundImage)).toContain("rgb(86, 58, 67)");
  expect(await support.evaluate(el => getComputedStyle(el).boxShadow)).toContain("inset");
  await capture(page, info, "untagged-and-period");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".agenda-link.vod").first().scrollIntoViewIfNeeded();
  await darkSurface(page, ".agenda-link.vod");
  // Since 2026-10-26 (33d570d7) a phone shows period and support notices on the board above the agenda, for the
  // day at the top of the list, instead of as cards inside a day. Bring a day with both kinds to the reading line.
  const board = page.locator(".agenda-support-board"), flow = page.locator(".agenda-flow");
  await page.locator('.agenda-day[data-flip-key="2026-06-20"]').evaluate(day => {
    const list = day.closest(".agenda-flow")!;
    list.scrollTop += day.getBoundingClientRect().top - list.getBoundingClientRect().top - 12;
  });
  await expect(flow).toBeVisible();
  await expect(board).toHaveAttribute("data-reading-date", "2026-06-20");
  await expect(board.locator('.asc-row[data-kind="period"]').first()).toBeVisible();
  for (const selector of [".agenda-support-board .asc-detail", '.agenda-support-board .asc-row[data-kind="period"]', ".agenda-support-board .asc-row:not([data-kind=period])", ".agenda-support-board .asc-link"]) await darkSurface(page, selector);
  await capture(page, info, "mobile-links");
});

test("insights loading shimmer stays dark during a delayed request", async ({ page }, info) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/visual-fixture/studio?role=developer", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    return route.fulfill({ contentType: "text/x-component", body: '0:{"a":"$@1","f":"","b":"fixture"}\n1:{"ok":false,"error":"Fixture only"}\n' });
  });
  try {
    await page.setViewportSize({ width: 1840, height: 1000 });
    await page.goto("/visual-fixture/studio?role=developer");
    if (!await page.locator("[data-act=manage-insights]").isVisible()) await page.locator("[data-act=panel-toggle]").click();
    await page.locator("[data-act=manage-insights]").click();
    await page.locator(".insight-skel span").first().waitFor();
    const gradient = await page.locator(".insight-skel span").first().evaluate(el => getComputedStyle(el).backgroundImage);
    expect(gradient).toContain("rgb(44, 41, 37)");
    expect(gradient).not.toContain("255, 255, 255");
    await capture(page, info, "insights-loading");
  } finally { release(); }
});

test("dark popularity shows rank crowns and ambient entry has readable ink", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/poster?hearts=1");
  for (const tier of ["gold", "silver", "bronze"]) {
    const card = page.locator(`.public-event[data-tier=${tier}]`).first();
    await expect(card.locator(".tier-signal")).toHaveCount(0);
    await expect(card.locator(`.tier-crown.tier-${tier}`)).toBeVisible();
  }
  await capture(page, info, "popularity-rank-crowns");
  await page.evaluate(() => localStorage.setItem("vic.ambient", "on"));
  // Viewing mode is intentionally developer-only until the ambient world ships.
  await page.goto("/visual-fixture/studio?role=developer");
  const button = page.locator(".showcase-btn").first();
  await expect(button).toBeVisible();
  await darkSurface(page, ".showcase-btn");
  const ink = await button.evaluate(el => getComputedStyle(el).color.match(/\d+/g)!.map(Number));
  expect(Math.min(...ink)).toBeGreaterThan(160);
  await capture(page, info, "ambient-entry");
  await button.click();
  await expect(page.locator(".showcase-exit")).toBeVisible();
  await capture(page, info, "ambient-viewing");
  await page.locator(".showcase-gear").click();
  await page.locator(".sc-set-date-trigger").click();
  await capture(page, info, "ambient-date-picker");
  await page.locator(".sc-date-select").first().click();
  await capture(page, info, "ambient-year-picker");
  // (The fold-out biome map that was captured next left with the single meadow on 2026-10-23, bf980b81.)
});

for (const surface of ["developer", "owner", "viewer", "anonymous", "preview"] as const) {
  for (const mobile of [false, true]) {
    test(`shared dark setting ${surface} ${mobile ? "mobile" : "desktop"}`, async ({ page }, info) => {
      const studio = surface === "developer" || surface === "owner";
      const url = studio ? `/visual-fixture/studio?role=${surface}` : surface === "preview"
        ? "/visual-fixture/studio?viewer=1&role=developer"
        : `/visual-fixture/poster?signedIn=${surface === "viewer" ? "1" : "0"}`;
      await page.setViewportSize(mobile ? { width: surface === "anonymous" ? 320 : 390, height: 844 } : { width: 1840, height: 1000 });
      await page.goto(url);
      // One settings gear on every surface and width opens the one shared window; the phone studio's own "?"
      // popover went on 2026-10-16 (c40586c2). A reload opens the window on its first tab again.
      const open = async () => {
        await page.locator(studio ? "[data-act=studio-settings]" : "[data-act=open-settings]").filter({ visible: true }).first().click();
        await showSettingsTab(page, "화면");
      };
      await open();
      await expect(page.getByRole("dialog", { name: "설정", exact: true })).toBeVisible();
      await expect(page.locator(".role-help-q, .role-help-pop, .role-help-summary, .role-help-can, .role-help-email")).toHaveCount(0);
      const { light, dark } = themeChoices(page);
      await expect(dark).toBeVisible();
      await expect(dark).toHaveAttribute("aria-checked", "true");
      await capture(page, info, "settings-dark");
      await light.click();
      await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
      await page.reload();
      await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
      await open();
      await expect(light).toHaveAttribute("aria-checked", "true");
      await expect(dark).toHaveAttribute("aria-checked", "false");
      await dark.click();
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    });
  }
}

test("popularity crowns sit on light and dark cards", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  for (const theme of ["dark", "light"]) {
    await page.goto("/visual-fixture/poster?hearts=1");
    await page.evaluate(t => { localStorage.setItem("vic.dark", t === "dark" ? "on" : "off"); }, theme);
    await page.reload();
    const cards = page.locator(".public-event[data-tier]");
    await expect(cards.first()).toBeVisible();
    for (const card of await cards.all()) {
      const crown = await card.evaluate(el => {
        const img = el.querySelector<HTMLImageElement>(".tier-crown")!;
        const c = el.getBoundingClientRect(), r = img.getBoundingClientRect();
        return { loaded: img.complete && img.naturalWidth > 0, position: getComputedStyle(img).position, width: r.width,
          rails: el.querySelectorAll(".tier-signal, .tier-ring").length, right: c.right - r.right, top: r.top - c.top };
      });
      expect(crown.loaded).toBe(true);
      expect(crown.position).toBe("absolute");
      expect(crown.rails).toBe(0);
      expect(crown.width).toBeGreaterThan(10);
      expect(Math.abs(crown.right)).toBeLessThan(crown.width * 3);
      expect(Math.abs(crown.top)).toBeLessThan(crown.width * 1.5);
    }
    await page.screenshot({ path: info.outputPath(`crowns-${theme}.png`), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    const agenda = page.locator(".agenda-event[data-tier]").first();
    await expect(agenda).toBeVisible();
    await expect(agenda.locator(".tier-crown")).toBeVisible();
    await page.screenshot({ path: info.outputPath(`crowns-${theme}-mobile.png`), fullPage: true });
    await page.setViewportSize({ width: 1840, height: 1000 });
  }
});

test("developer setting toggles real theme, persists and restores light", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/studio?role=developer");
  await page.locator("[data-act=studio-settings]").click();
  await showSettingsTab(page, "화면");
  const { light, dark } = themeChoices(page);
  await expect(dark).toHaveAttribute("aria-checked", "true");
  await darkSurface(page, ".modal-card-settings");
  await capture(page, info, "developer-settings");
  // The window's drop-down lists live on the developer tab.
  await showSettingsTab(page, "개발자");
  await page.locator(".rhh-select:not(:disabled)").filter({ visible: true }).first().click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await darkSurface(page, "[role=listbox]");
  await capture(page, info, "settings-dropdown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await showSettingsTab(page, "화면");
  await light.click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await page.locator("[data-act=studio-settings]").click();
  await showSettingsTab(page, "화면");
  await expect(light).toHaveAttribute("aria-checked", "true");
  await dark.click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const mobile of [false, true]) {
  test(`viewer, detail, search and records ${mobile ? "mobile" : "desktop"}`, async ({ page }, info) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1840, height: 1000 });
    await page.goto("/visual-fixture/poster?avatar=1&hearts=1");
    await page.locator(mobile ? ".agenda" : ".public-month-grid").first().waitFor();
    await capture(page, info, "viewer");
    await darkSurface(page, ".poster-page");
    await page.locator(mobile ? ".agenda-event" : ".public-event").first().click();
    await page.locator(".agenda-detail-sheet").waitFor();
    await capture(page, info, "event-detail");
    await page.goto("/visual-fixture/poster?avatar=1&hearts=1");
    await page.locator(mobile ? "[data-act=mb-search]" : "[data-act=open-search]").filter({ visible: true }).first().click();
    await page.locator(".ps-field input").fill("노래");
    await page.locator(".ps-field input").press("Enter");
    await page.locator(".ps-row").first().waitFor();
    await capture(page, info, "search-results");
    for (const button of await page.locator("[data-act=search-sort]").all()) {
      await button.click();
      await capture(page, info, `search-sort-${await button.textContent()}`);
    }
    await page.goto("/visual-fixture/poster?avatar=1&hearts=1");
    await page.locator(mobile ? "[data-act='이 달 기록 보기']" : "[data-act=open-insights]").filter({ visible: true }).first().click();
    await page.locator(".pi-sheet").waitFor();
    await capture(page, info, "public-records");
    await darkSurface(page, ".pi-sheet");
  });
  test(`editor with date picker ${mobile ? "mobile" : "desktop"}`, async ({ page }, info) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1840, height: 1000 });
    await page.goto("/visual-fixture/studio?role=owner");
    if (mobile) await page.locator("[data-act=agenda-event]").first().click();
    else await page.locator(".studio-event-pill").first().dblclick();
    await page.locator(mobile ? ".m-edit-sheet" : ".editor-title-ce").waitFor();
    await capture(page, info, "editor");
    await page.locator(mobile ? "[data-act=me-fold-head]" : "[data-act=fold-head]").click();
    await page.locator(".opt-chip.teaser").click();
    await page.locator(".dtp-trigger").click();
    await page.locator(".dtp-panel").waitFor();
    await capture(page, info, "date-time-picker");
    await darkSurface(page, ".dtp-panel");
  });
  test(`ribbon duration editor ${mobile ? "mobile" : "desktop"}`, async ({ page }, info) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1840, height: 1000 });
    await page.goto("/visual-fixture/studio?role=owner");
    if (mobile) await page.locator("[data-act=agenda-event]").first().click();
    else await page.locator(".studio-event-pill").first().dblclick();
    await page.locator(mobile ? "[data-act=me-fold-head]" : "[data-act=fold-head]").click();
    for (const kind of ["up", "period"]) {
      await page.locator(`.band-kind.${kind}`).click();
      await page.locator(".support-link-input").fill("https://example.com/event");
      for (const selector of [".support-duration", ".duration-chips button", ".dstep", ".support-visit", ".support-link-input"]) {
        await darkSurface(page, selector);
      }
      await page.locator(".duration-chips button").first().click();
      await expect(page.locator(".duration-chips button").first()).toHaveClass(/active/);
      const selectedFill = kind === "up" ? "rgb(183, 119, 142)" : "rgb(113, 169, 182)";
      await expect(page.locator(".duration-chips button").first()).toHaveCSS("background-color", selectedFill);
      await page.locator(".support-link-input").hover();
      await expect(page.locator(".duration-chips button").first()).toHaveCSS("background-color", selectedFill);
      await page.getByRole("button", { name: "하루 늘리기" }).click();
      await page.locator(".support-visit").hover();
      await darkSurface(page, ".support-visit");
      await page.locator(".support-link-input").focus();
      await darkSurface(page, ".support-link-input");
      await page.locator(".support-fields").screenshot({ path: info.outputPath(`ribbon-${kind}.png`) });
      await capture(page, info, `ribbon-${kind}-editor`);
    }
  });
  test(`replay parts and help ${mobile ? "mobile" : "desktop"}`, async ({ page }, info) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1840, height: 1000 });
    await page.goto("/visual-fixture/theme?surface=replay");
    await page.locator(".vch-item").first().waitFor();
    const stage = page.locator(".dvm-thumb");
    if (mobile) {
      expect((await stage.boundingBox())!.width).toBeGreaterThan(300);
      expect((await page.locator(".dvm-strip").boundingBox())!.width).toBeGreaterThan(300);
    }
    for (let i = 0; i < 2; i++) {
      const picker = page.getByRole("button", { name: "이 날의 영상 선택" });
      await picker.click();
      await page.getByRole("listbox",{name:"이 날의 영상 선택"}).getByRole("option").nth(i).click();
      await capture(page, info, `replay-part-${i + 1}`);
    }
    await page.locator(".day-vod-modal").focus();
    await page.keyboard.press("?");
    await capture(page, info, "replay-help");
    await darkSurface(page, ".replay-page");
    if (mobile) {
      await page.evaluate(() => localStorage.setItem("vic.dark", "off"));
      await page.reload();
      await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
      await page.locator(".vch-item").first().waitFor();
      for (const side of await page.locator(".dvm-railside-btn").all()) {
        await side.click();
        expect((await stage.boundingBox())!.width).toBeGreaterThan(300);
      }
      await page.keyboard.press("c");
      expect((await stage.boundingBox())!.width).toBeGreaterThan(300);
      await page.screenshot({ path: info.outputPath("replay-mobile-light.png") });
    }
  });
}
test("utility pages use the shared palette", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const [route, selector, name] of [
    ["/visual-fixture/theme?surface=dictionary", ".dict-board", "dictionary"],
    ["/visual-fixture/ambient-art", ".art-board", "art-board"],
    ["/login", ".auth-panel", "login"],
    // The not-found card a page shows inside the app (app/not-found.tsx). An address with no route at all has been
    // a standalone document since 2026-10-19 (a0c44ea7): it follows the device's colour scheme, not this setting,
    // and global-not-found-125.spec.ts covers it.
    ["/visual-fixture/theme?surface=missing", ".system-state-card", "not-found"]
  ]) {
    await page.goto(route);
    await page.locator(selector).waitFor();
    await capture(page, info, name);
    await darkSurface(page, selector);
  }
});

test("drawing tools, layers and shortcuts", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/studio?viewer=1&role=developer");
  await page.locator(".public-month-grid").waitFor();
  await page.locator("[data-act=open-drawing-board]").click();
  await page.locator(".broadcast-panel").waitFor();
  await capture(page, info, "drawing");
  await page.getByRole("button", { name: "단축키", exact: true }).click();
  await capture(page, info, "drawing-shortcuts");
  await darkSurface(page, ".broadcast-panel");
});

test("teaser, art detail and narrow settings", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/visual-fixture/poster?teaser=3600");
  await page.locator(".public-event.teaser").first().click();
  await page.locator(".agenda-detail-sheet").waitFor();
  await capture(page, info, "teaser-detail");
  await page.goto("/visual-fixture/ambient-art");
  const href = await page.locator('a[href*="/ambient-art/"]').first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!.replace("/studio/", "/visual-fixture/"));
  await page.locator(".artslot").waitFor();
  await capture(page, info, "art-detail");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/visual-fixture/studio?role=developer");
  await page.locator("[data-act=studio-settings]").filter({ visible: true }).first().click();
  await showSettingsTab(page, "화면");
  await darkSurface(page, ".modal-card-settings");
  await capture(page, info, "mobile-settings");
});



test("background and eye-comfort combinations keep the shared glass boundary", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/poster");
  for (const ambient of ["on", "dim", "off"]) {
    for (const eye of ["on", "off"]) {
      await page.evaluate(({ ambient, eye }) => {
        localStorage.setItem("vic.ambient", ambient);
        localStorage.setItem("vic.eyeComfort", eye);
      }, { ambient, eye });
      await page.reload();
      await page.locator(".public-month-grid").waitFor();
      await capture(page, info, `ambient-${ambient}-eye-${eye}`);
      const state = await page.evaluate(() => ({
        filter: getComputedStyle(document.documentElement).filter,
        surface: getComputedStyle(document.querySelector(".poster-surface")!).backgroundColor,
        cell: getComputedStyle(document.querySelector(".public-day.outside")!).backgroundColor
      }));
      expect(state.filter).toBe("none");
      if (ambient !== "off") {
        expect(state.surface).toBe("rgba(0, 0, 0, 0)");
        expect(state.cell).toContain("0.32");
      }
    }
  }
  await page.evaluate(() => {
    localStorage.setItem("vic.gfxPref", "auto");
    localStorage.setItem("vic.gfx", JSON.stringify({mode:"soft",at:Date.now(),v:3}));
    localStorage.setItem("vic.ambient", "on");
    localStorage.setItem("vic.eyeComfort", "on");
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-gfx", "soft");
  await expect(page.locator("html")).toHaveAttribute("data-eye-comfort", "lite");
  await darkSurface(page, ".poster-page");
  await capture(page, info, "software-graphics");
});

test("search empty and failure states stay readable", async ({ page }, info) => {
  await page.goto("/visual-fixture/poster");
  await page.locator("[data-act=open-search]").click();
  await capture(page, info, "search-empty");
  await page.route("**/api/public/**/search?**", route => route.fulfill({status:500,json:{error:"Fixture failure"}}));
  await page.locator(".ps-field input").fill("검색 오류");
  await page.locator(".ps-field input").press("Enter");
  await expect(page.locator(".ps-sheet")).toContainText(/실패|오류|다시/);
  await capture(page, info, "search-error");
});

test("preview and landscape share dark materials", async ({ page }, info) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  await page.goto("/visual-fixture/studio?viewer=1&role=developer");
  await page.locator(".public-month-grid").waitFor();
  await capture(page, info, "studio-viewer-preview");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/visual-fixture/poster?avatar=1");
  await capture(page, info, "landscape-viewer");
});

test("art board filters and dictionary editing surfaces", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/visual-fixture/ambient-art");
  await page.locator(".art-more summary").filter({ hasText: "필터 더" }).click();
  // (생성 차수 left the board on 2026-10-27, 9de41a04; 파일럿 is the fourth group in the drawer.)
  for (const label of ["납품 상태", "계절", "지금 화면", "파일럿"]) {
    const group = page.getByRole("group", { name: label, exact: true });
    await expect(group).toBeVisible();
    for (const button of await group.locator("button").all()) {
      await button.click();
      await capture(page, info, `art-${label}-${await button.textContent()}`);
    }
    if (await group.locator("button").count()) await group.locator("button").first().click();
  }
  await page.locator(".art-more summary").filter({ hasText: "필터 더" }).click();
  // (The board's 도감 table view left with the ecological codex on 2026-10-27, 9de41a04.)
  await page.goto("/visual-fixture/theme?surface=dictionary");
  await page.locator("input").last().fill("샘플 의미");
  await capture(page, info, "dictionary-edit");
});

test("theme toggles preserve calendar geometry and exact light colors", async ({ page }) => {
  await page.setViewportSize({ width: 1840, height: 1000 });
  for (const route of ["/visual-fixture/poster", "/visual-fixture/studio?role=owner", "/visual-fixture/studio?role=developer"]) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600); // Hydration measures the shared panel and grid.
    const measure = () => page.evaluate(() => [...document.querySelectorAll(".public-month-grid,.public-day,.studio-month-grid,.studio-day")].map(el => {
      const node = el as HTMLElement;
      return {w:node.offsetWidth,h:node.offsetHeight,x:node.offsetLeft,y:node.offsetTop};
    }));
    const before = await measure();
    expect(before.length).toBeGreaterThan(27);
    await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
    expect(await measure()).toEqual(before);
    const light = await page.locator("body").evaluate(el => getComputedStyle(el).color);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    expect(await measure()).toEqual(before);
    await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
    expect(await page.locator("body").evaluate(el => getComputedStyle(el).color)).toBe(light);
  }
});
