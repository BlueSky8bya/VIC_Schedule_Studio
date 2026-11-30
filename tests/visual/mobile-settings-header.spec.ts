import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { SETTINGS_EPOCH, SETTINGS_EPOCH_KEY } from "@/lib/ui/motion";
import { DEFAULT_COMPANION_PREFERENCES } from "@/lib/ui/viewer-companion/preferences";
import { samplePublicScheduleData } from "@/lib/schedules/sample-public-data";
import { getTodayKst, nowKstHm } from "@/lib/calendar/month";
import { fulfillDeveloperReportCountRead } from "./helpers/developer-report-read";

const posts = new WeakMap<Page, string[]>(), errors = new WeakMap<Page, string[]>();
const publicReads = new WeakMap<Page, number[]>();
const artifactDir = resolve(".scratch-pw/mobile-header", `${getTodayKst()}-${nowKstHm().replace(":", "")}-${process.pid}`);
const artifactPrefix = `${artifactDir}/${process.env.COMPANION_HEADER_ARTIFACT_PREFIX ?? "shared-header"}`;
const windowOf = (page: Page) => page.getByRole("dialog", { name: "설정", exact: true });
// Since c30945c4 / 6bd60358 (2026-11-13, UI_RULES "Header settings + theme toggle") the theme toggle wears the gear's
// skin directly to its right, so the class alone no longer names one control: the gear is the one that opens a dialog.
const gearOf = (page: Page) => page.locator('.agenda-header .viewer-settings-open[aria-haspopup="dialog"]:visible');
const themeToggleOf = (page: Page) => page.locator('.agenda-header > .viewer-settings-open:is([data-act="theme-toggle"], [data-act="studio-theme-toggle"])');

test.beforeEach(async ({ page }) => {
  mkdirSync(artifactDir, { recursive: true });
  const attempted: string[] = [], failures: string[] = [], reads: number[] = [];
  posts.set(page, attempted); errors.set(page, failures); publicReads.set(page, reads);
  const manifest = JSON.parse(readFileSync(resolve(process.env.VISUAL_TEST_BUILD_DIR ?? ".next", "server/server-reference-manifest.json"), "utf8")).node as Record<string, { exportedName?: string }>;
  const readActions = new Set(Object.entries(manifest).filter(([, action]) => action.exportedName === "getPublicPreviewAction").map(([id]) => id));
  const heartReads = new Set(Object.entries(manifest).filter(([, action]) => action.exportedName === "getAnonHeartIdsAction").map(([id]) => id));
  expect(readActions.size).toBe(1);
  page.on("pageerror", error => failures.push(error.message));
  await page.route("**/*", route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    // Preview cold entry uses this existing public read over POST transport.
    // Fulfil only its exact built action with the public fixture; no request
    // reaches a real server action. Every mutation/unknown POST stays blocked.
    if (request.method() === "POST" && pathname === "/visual-fixture/studio" && readActions.has(request.headers()["next-action"])) {
      reads.push(Date.now());
      return route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":[],"b":"fixture"}\n1:${JSON.stringify(samplePublicScheduleData)}\n` });
    }
    if (request.method() === "POST" && pathname === "/visual-fixture/poster" && heartReads.has(request.headers()["next-action"])) return route.fulfill({ contentType: "text/x-component", body: '0:{"a":"$@1","f":[],"b":"fixture"}\n1:[]\n' });
    // The developer header's report-inbox badge read is answered locally (helpers/developer-report-read.ts).
    if (fulfillDeveloperReportCountRead(route)) return;
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      attempted.push(pathname);
      return route.fulfill({ status: 500, body: "" });
    }
    if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(request.url()).hostname)) return route.abort();
    return route.continue();
  });
  await page.route("**/api/soop-live**", route => route.request().method() === "GET" ? route.fulfill({ json: { live: false } }) : route.fallback());
});
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus && !page.isClosed()) {
    await page.screenshot({ path: `${artifactPrefix}-${info.titlePath.join("-").replace(/[^a-zA-Z0-9-]+/g, "-")}-failed.png` });
    writeFileSync(`${artifactPrefix}-failed-requests.json`, JSON.stringify({ posts: posts.get(page), errors: errors.get(page), publicReads: publicReads.get(page) }, null, 2));
  }
  expect(posts.get(page)).toEqual([]);
  expect(errors.get(page)).toEqual([]);
});

async function seed(page: Page, dark: boolean) {
  await page.addInitScript(({ key, epoch, preferences, dark }) => {
    localStorage.setItem(key, epoch);
    localStorage.setItem("vic.gfxPref", "max");
    localStorage.setItem("vic.sound", "off");
    localStorage.setItem("vic.ambient", "off");
    localStorage.setItem("vic.reduceMotion", "off");
    localStorage.setItem("vic.dark", dark ? "on" : "off");
    // A remembered desktop preference must survive using mobile settings.
    localStorage.setItem("vic.viewerCompanion", JSON.stringify({ version: 1, ...preferences, enabled: true }));
  }, { key: SETTINGS_EPOCH_KEY, epoch: SETTINGS_EPOCH, preferences: DEFAULT_COMPANION_PREFERENCES, dark });
}

async function headerMetrics(page: Page) {
  return gearOf(page).evaluate(node => {
    const gear = node.getBoundingClientRect();
    const studio = node.closest(".studio-mobile");
    const header = node.closest(".agenda-header")!;
    const titleNode = header.querySelector<HTMLElement>('[data-act="month-title"]')!;
    const title = titleNode.getBoundingClientRect();
    const account = header.querySelector<HTMLElement>(".agenda-account button,.agenda-account > a,.m-head-logout button,a.m-head-logout");
    const accountRect = account?.getBoundingClientRect();
    const accountSlot = account?.closest<HTMLElement>(".agenda-account,.m-head-logout");
    const leftSlot = header.querySelector<HTMLElement>(".m-settings-slot");
    const leftRect = leftSlot?.getBoundingClientRect();
    const leftHit = leftRect ? document.elementFromPoint(leftRect.x + leftRect.width / 2, leftRect.y + leftRect.height / 2) : null;
    const hit = document.elementFromPoint(gear.x + gear.width / 2, gear.y + gear.height / 2);
    const accountHit = accountRect ? document.elementFromPoint(accountRect.x + accountRect.width / 2, accountRect.y + accountRect.height / 2) : null;
    const overlap = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const monthGroup = studio?.querySelector(".m-month-switch");
    const month = monthGroup ? (() => {
      const r = monthGroup.getBoundingClientRect(), buttons = [...monthGroup.querySelectorAll("button")];
      const previous = buttons[0].getBoundingClientRect();
      return { centreX: r.x + r.width / 2, centreY: r.y + r.height / 2,
        gearGap: previous.left - gear.right,
        targets: buttons.map(button => { const r = button.getBoundingClientRect(); return { width: r.width, height: r.height }; }),
        nativeHits: buttons.map(button => { const b = button.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return Boolean(hit && (hit === button || button.contains(hit))); }) };
    })() : null;
    const alphaOf = (color: string) => {
      const rgba = color.match(/rgba?\(([^)]+)\)/)?.[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      return color === "transparent" ? 0 : rgba?.length === 4 ? rgba[3] : 1;
    };
    const chrome = [header, ...(studio ? [...studio.querySelectorAll(".m-topstick,.m-month-nav")] : [])].map(element => {
      const style = getComputedStyle(element);
      return { className: element.className, backgroundColor: style.backgroundColor,
        outer: studio ? element.matches(".m-topstick") : element === header,
        alpha: alphaOf(style.backgroundColor),
        image: style.backgroundImage, blur: style.backdropFilter, webkitBlur: style.getPropertyValue("-webkit-backdrop-filter"), filter: style.filter, shadow: style.boxShadow,
        borders: ["top", "right", "bottom", "left"].map(side => ({ width: parseFloat(style.getPropertyValue(`border-${side}-width`)), style: style.getPropertyValue(`border-${side}-style`), alpha: alphaOf(style.getPropertyValue(`border-${side}-color`)) })) };
    });
    return {
      x: gear.x, y: gear.y, width: gear.width, height: gear.height,
      right: document.documentElement.clientWidth - gear.right,
      titleCentreX: title.x + title.width / 2,
      titleOverlap: overlap(gear, title),
      titleLeftSlotOverlap: leftRect ? overlap(title, leftRect) : 0,
      leftSlot: leftSlot && leftRect ? { left: leftRect.left, right: leftRect.right, top: leftRect.top, width: leftRect.width, height: leftRect.height,
        titleGap: title.left - leftRect.right, saveState: leftSlot.querySelector(".save-status")?.textContent?.trim(),
        nativeHit: Boolean(leftHit && (leftSlot === leftHit || leftSlot.contains(leftHit))) } : null,
      titleCentreY: title.y + title.height / 2,
      titleWidth: title.width, titleHeight: title.height,
      titleNativeHit: Boolean(document.elementFromPoint(title.x + title.width / 2, title.y + title.height / 2)?.closest('[data-act="month-title"]') === titleNode),
      account: account && accountRect ? { tag: account.tagName, label: account.textContent?.trim(), action: account.closest("form")?.getAttribute("action") ?? account.getAttribute("href"),
        width: accountRect.width, height: accountRect.height, right: document.documentElement.clientWidth - accountRect.right,
        gearOverlap: overlap(gear, accountRect), titleOverlap: overlap(accountRect, title), row: accountSlot ? getComputedStyle(accountSlot).gridRowStart : null,
        centreY: accountRect.y + accountRect.height / 2,
        nativeHit: Boolean(accountHit && (account === accountHit || account.contains(accountHit))) } : null,
      month, chrome, canvasColor: getComputedStyle(document.body).backgroundColor,
      nativeHit: Boolean(hit?.closest(".viewer-settings-open") === node),
      scrollWidth: document.documentElement.scrollWidth,
      widthOfPage: document.documentElement.clientWidth,
      innerWidth, visualWidth: visualViewport?.width ?? innerWidth,
    };
  });
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    await document.fonts.ready;
    await frame(); await frame();
    for (let pass = 0; pass < 3; pass++) {
      const finite = document.getAnimations().filter(animation => animation.playState === "running" && Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)));
      if (!finite.length) break;
      await Promise.allSettled(finite.map(animation => animation.finished)); await frame(); await frame();
    }
  });
}

function assertDarkScrolledHeader(metric: Awaited<ReturnType<typeof headerMetrics>>) {
  expect(metric.nativeHit).toBe(true);
  expect(metric.titleOverlap).toBe(0); expect(metric.titleLeftSlotOverlap).toBe(0);
  expect(Math.abs(metric.titleCentreX - metric.widthOfPage / 2)).toBeLessThan(.5);
  if (metric.account) {
    expect(metric.account.nativeHit).toBe(true);
    expect(metric.account.gearOverlap).toBe(0); expect(metric.account.titleOverlap).toBe(0);
  }
  if (metric.leftSlot) { expect(metric.leftSlot.nativeHit).toBe(true); expect(metric.leftSlot.titleGap).toBeGreaterThanOrEqual(0); }
  if (metric.month) {
    expect(Math.abs(metric.month.centreX - metric.widthOfPage / 2)).toBeLessThan(.5);
    expect(metric.month.gearGap).toBeGreaterThanOrEqual(8);
    expect(metric.month.nativeHits).toEqual([true, true, true]);
  }
  for (const chrome of metric.chrome) {
    expect(chrome.alpha, chrome.className).toBe(chrome.outer ? 1 : 0);
    if (chrome.outer) expect(chrome.backgroundColor, chrome.className).toBe(metric.canvasColor);
    expect(chrome.image, chrome.className).toBe("none");
    expect(chrome.blur, chrome.className).toBe("none"); expect(["", "none"], chrome.className).toContain(chrome.webkitBlur);
    expect(chrome.filter, chrome.className).toBe("none"); expect(chrome.shadow, chrome.className).toBe("none");
    expect(chrome.borders.every(border => border.width === 0 || border.style === "none" || border.alpha === 0), chrome.className).toBe(true);
  }
}

for (const topology of [
  { name: "native390", width: 390, height: 844, dark: false },
  // Genuine coarse landscape also exercises the short reading-frame fallback.
  { name: "coarse-landscape", width: 844, height: 390, dark: true },
  { name: "native320-dark", width: 320, height: 568, dark: true },
]) test.describe(topology.name, () => {
  test.use({ viewport: { width: topology.width, height: topology.height }, isMobile: true, hasTouch: true });

  test("left settings and right accounts preserve centered mobile headers and dark canvas material, native X, Back and focus", async ({ page }) => {
    test.setTimeout(60_000);
    await seed(page, topology.dark);
    const measured: Record<string, Awaited<ReturnType<typeof headerMetrics>>> = {};
    const scrolled: Record<string, { beforeY: number; afterY: number; header: Awaited<ReturnType<typeof headerMetrics>> }> = {};
    for (const route of [
      { name: "anonymous", path: "/visual-fixture/poster?avatar=1&signedIn=0", surface: ".poster-agenda", account: "로그인", action: "/api/auth/login", studio: false, preview: false },
      { name: "signed-in", path: "/visual-fixture/poster?avatar=1&signedIn=1", surface: ".poster-agenda", account: "로그아웃", action: "/api/auth/logout", studio: false, preview: false },
      { name: "studio", path: "/visual-fixture/studio?role=owner", surface: ".studio-mobile", account: "로그아웃", action: "/api/auth/logout", studio: true, preview: false },
      { name: "developer", path: "/visual-fixture/studio?role=developer", surface: ".studio-mobile", account: "로그아웃", action: "/api/auth/logout", studio: true, preview: false },
      { name: "preview", path: "/visual-fixture/studio?role=owner&viewer=1", surface: ".viewer-fullscreen .poster-agenda", account: null, action: null, studio: false, preview: true },
    ]) {
      await page.goto(route.path);
      await expect(page.locator(route.surface)).toBeVisible();
      await settle(page);
      if (route.studio) {
        await expect(page.locator(".studio-mobile .save-status,.studio-mobile .build-badge")).toHaveCount(0);
        await expect(page.locator(".m-settings-slot .mobile-save-feedback")).toHaveAttribute("data-state", "idle");
        await expect(page.locator(".m-settings-slot [role=status]")).not.toContainText("저장됨");
      }
      if (route.preview) {
        await expect.poll(() => publicReads.get(page)?.length).toBe(1);
        await expect(page.getByRole("button", { name: "편집실로 가기", exact: true })).toBeVisible();
      }
      const gear = gearOf(page);
      await expect(gear).toHaveCount(1);
      await expect(gear).toBeVisible();
      await expect(gear).toHaveAccessibleName("설정");
      await expect(page.locator(".agenda-rail .viewer-settings-open")).toHaveCount(0);
      const metric = measured[route.name] = await headerMetrics(page);
      // Preserve raw geometry/material even when a following strict assertion
      // fails. Each run supplies a fresh artifact prefix; prior receipts stay.
      writeFileSync(`${artifactPrefix}-${topology.name}.json`, JSON.stringify({ measured, scrolled, readTransports: publicReads.get(page)?.length, posts: posts.get(page), errors: errors.get(page) }, null, 2));
      await page.screenshot({ path: `${artifactPrefix}-${route.name}-${topology.name}.png` });
      expect(metric.width).toBe(44); expect(metric.height).toBe(44);
      expect(metric.y).toBeGreaterThanOrEqual(0);
      expect(metric.x).toBeCloseTo(14, 1);
      expect(metric.titleOverlap).toBe(0);
      expect(metric.titleLeftSlotOverlap).toBe(0);
      expect(Math.abs(metric.titleCentreX - metric.widthOfPage / 2)).toBeLessThan(.5);
      expect(metric.titleHeight).toBeGreaterThanOrEqual(44); expect(metric.titleNativeHit).toBe(true);
      expect(Math.abs(metric.titleCentreY - metric.y - metric.height / 2)).toBeLessThan(.5);
      // One toggle on every surface: 44px, 8px right of the gear on the same line, clear of the centred title, and
      // folded at ≤340px where it would touch the title (public-poster.css; 화면 모드 in the settings window remains).
      const toggle = themeToggleOf(page), toggleShown = topology.width > 340;
      await expect(toggle).toHaveCount(1);
      await expect(toggle).toHaveAttribute("data-act", route.studio ? "studio-theme-toggle" : "theme-toggle");
      if (toggleShown) {
        await expect(toggle).toBeVisible();
        await expect(toggle).toHaveAccessibleName(topology.dark ? "밝은 화면으로" : "어두운 화면으로");
        const placed = await toggle.evaluate(node => {
          // The title button's box spans the whole middle column and the toggle sits over its empty left end by
          // design ("설정 단추와 같은 칸, 바로 오른쪽"); what must stay clear is the title's actual ink.
          const r = node.getBoundingClientRect(), title = node.closest(".agenda-header")!.querySelector('[data-act="month-title"]')!;
          const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), ink: DOMRect[] = [];
          for (let text = walker.nextNode(); text; text = walker.nextNode()) { const range = document.createRange(); range.selectNodeContents(text); ink.push(...[...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0)); }
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { x: r.x, y: r.y, width: r.width, height: r.height, inkRects: ink.length, titleGap: Math.min(...ink.map(rect => rect.left)) - r.right, nativeHit: Boolean(hit && (hit === node || node.contains(hit))) };
        });
        expect(placed.width).toBe(44); expect(placed.height).toBe(44); expect(placed.nativeHit).toBe(true);
        expect(Math.abs(placed.x - metric.x - 52)).toBeLessThan(.5); expect(Math.abs(placed.y - metric.y)).toBeLessThan(.5);
        expect(placed.inkRects).toBeGreaterThan(0); expect(placed.titleGap).toBeGreaterThanOrEqual(0);
      } else await expect(toggle).toBeHidden();
      await expect(page.locator(".agenda-header .viewer-settings-open:visible")).toHaveCount(toggleShown ? 2 : 1);
      if (!route.studio) {
        expect(metric.month).toBeNull();
      } else {
        await expect(page.locator(".agenda-header .m-settings-slot .viewer-settings-open")).toHaveCount(1);
        await expect(page.locator(".m-month-nav")).toHaveCount(0);
        expect(metric.leftSlot).not.toBeNull();
        expect(metric.leftSlot!.nativeHit).toBe(true); expect(metric.leftSlot!.titleGap).toBeGreaterThanOrEqual(0);
        expect(metric.month).toBeNull();
        for (const label of ["이전 달", "다음 달"]) {
          const target = page.locator(".m-actionrail").getByRole("button", { name: label, exact: true });
          await expect(target).toBeVisible();
          const box = await target.boundingBox(); expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
        }
      }
      if (route.account) {
        expect(metric.account).not.toBeNull();
        expect(metric.account!.label).toBe(route.account); expect(metric.account!.action).toBe(route.action);
        expect(metric.account!.right).toBeCloseTo(14, 1);
        expect(metric.account!.width).toBeGreaterThanOrEqual(44); expect(metric.account!.height).toBeGreaterThanOrEqual(44);
        expect(metric.account!.gearOverlap).toBe(0); expect(metric.account!.titleOverlap).toBe(0);
        expect(Math.abs(metric.account!.centreY - metric.titleCentreY)).toBeLessThan(.5);
        expect(metric.account!.nativeHit).toBe(true);
      } else expect(metric.account).toBeNull();
      for (const chrome of metric.chrome) {
        if (!chrome.outer) expect(chrome.alpha, chrome.className).toBe(0);
        if (topology.dark) {
          // A sticky outer layer must cover scrolling ink using the actual
          // canvas paper. Only the nested studio header/month row is clear.
          if (chrome.outer) {
            expect(chrome.alpha, chrome.className).toBe(1);
            expect(chrome.backgroundColor, chrome.className).toBe(metric.canvasColor);
          }
          expect(chrome.image, chrome.className).toBe("none");
          expect(chrome.borders.every(border => border.width === 0 || border.style === "none" || border.alpha === 0), chrome.className).toBe(true);
        }
        expect(chrome.blur, chrome.className).toBe("none"); expect(["", "none"], chrome.className).toContain(chrome.webkitBlur);
        expect(chrome.filter, chrome.className).toBe("none"); expect(chrome.shadow, chrome.className).toBe("none");
      }
      expect(metric.nativeHit).toBe(true);
      expect(metric.scrollWidth).toBeLessThanOrEqual(metric.widthOfPage + 1);
      expect(Math.abs(metric.innerWidth - topology.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(metric.visualWidth - topology.width)).toBeLessThanOrEqual(1);

      if (topology.dark) {
        const flow = page.locator(".agenda-flow:visible"), box = await flow.boundingBox();
        const beforeY = await flow.evaluate(node => node.scrollTop);
        // Genuine wheel moves the bounded date region; the header stays still.
        await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await page.mouse.wheel(0, 180);
        await expect.poll(() => flow.evaluate(node => node.scrollTop)).toBeGreaterThan(beforeY + 24);
        await settle(page);
        scrolled[route.name] = { beforeY, afterY: await flow.evaluate(node => node.scrollTop), header: await headerMetrics(page) };
        writeFileSync(`${artifactPrefix}-${topology.name}.json`, JSON.stringify({ measured, scrolled, readTransports: publicReads.get(page)?.length, posts: posts.get(page), errors: errors.get(page) }, null, 2));
        await page.screenshot({ path: `${artifactPrefix}-${route.name}-${topology.name}-scrolled.png` });
        assertDarkScrolledHeader(scrolled[route.name].header);
      }

      await gear.tap(); await expect(windowOf(page)).toBeVisible();
      await expect(gear).toHaveAttribute("aria-expanded", "true");
      await expect.poll(() => windowOf(page).evaluate(node => node.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Shift+Tab");
      await expect.poll(() => windowOf(page).evaluate(node => node.contains(document.activeElement))).toBe(true);
      await windowOf(page).locator(".modal-head .modal-close").tap();
      await expect(windowOf(page)).toHaveCount(0); await expect(gear).toBeFocused();
      await expect(gear).toHaveAttribute("aria-expanded", "false");
      await gear.tap(); await expect(windowOf(page)).toBeVisible();
      await page.goBack(); await expect(windowOf(page)).toHaveCount(0);
      await expect(page.locator(route.surface)).toBeVisible(); await expect(gear).toBeFocused();
      expect(new URL(page.url()).pathname).toBe(new URL(route.path, "http://fixture").pathname);
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem("vic.viewerCompanion")!).enabled)).toBe(true);
    }
    // Every mobile surface now shares the same upper-left 44px gear.
    for (const name of ["anonymous", "signed-in", "preview"]) {
      expect(Math.abs(measured[name].x - measured.studio.x)).toBeLessThan(.5);
      expect(Math.abs(measured.studio.y - measured[name].y)).toBeLessThan(.5);
    }
    expect(Math.abs(measured.developer.y - measured.studio.y)).toBeLessThan(.5);
    writeFileSync(`${artifactPrefix}-${topology.name}.json`, JSON.stringify({ measured, scrolled, readTransports: publicReads.get(page)?.length, posts: posts.get(page), errors: errors.get(page) }, null, 2));
  });
});
