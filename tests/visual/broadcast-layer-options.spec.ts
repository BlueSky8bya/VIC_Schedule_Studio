import { expect, test, type Page } from "@playwright/test";

// 그림판 레이어 줄의 편의 기능(2026-11-30) — 고른 레이어에만 펼쳐지는 한 줄.
//  L1 투명도: 손잡이를 옮기면 그 레이어 그림만 흐려지고, Ctrl+Z 한 번에 돌아온다(끄는 내내 기록이 쌓이지 않는다).
//  L2 복제: 그림까지 같은 레이어가 바로 위에 생기고 그 줄이 켜진다. Ctrl+Z 한 번에 줄과 그림이 함께 사라진다.
//  L3 비우기: 그 레이어 그림만 지워지고(다른 레이어는 그대로) Ctrl+Z로 돌아온다.
//  L4 이 레이어만 보기(Alt+눈): 다른 줄이 다 숨고, 같은 눈을 다시 Alt+클릭하면 숨기기 전 그대로.

async function open(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/visual-fixture/studio?role=owner&viewer=1");
  await page.locator(".poster-page").first().waitFor();
  await page.getByRole("button", { name: "일정 그림판" }).first().click();
  await page.locator(".broadcast-panel").waitFor();
  await page.waitForTimeout(500);
}

async function stroke(page: Page, dx: number) {
  const b = (await page.locator(".bp-board").boundingBox())!;
  await page.mouse.move(b.x + 80 + dx, b.y + 80);
  await page.mouse.down();
  await page.mouse.move(b.x + 220 + dx, b.y + 160, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
}

/** 그림 레이어 캔버스마다 잉크 픽셀 수(위→아래 목록 순서). */
const ink = (page: Page) =>
  page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>(".bp-layer-list .bp-layer-item[data-layer-id]")).map((r) => r.dataset.layerId!).filter((id) => id !== "__schedule__");
    const all = Array.from(document.querySelectorAll<HTMLCanvasElement>(".bp-board canvas.bp-canvas"));
    // 레이어마다 캔버스가 여러 장(확정·그리는 중·예측)일 수 있다 — 잉크가 가장 많은 한 장을 그 레이어 값으로.
    const count = (cv: HTMLCanvasElement) => {
      const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n += 1;
      return n;
    };
    const byZ = new Map<string, { ink: number; opacity: string; hidden: boolean }>();
    for (const cv of all) {
      const z = cv.style.zIndex;
      const cur = byZ.get(z);
      const n = count(cv);
      if (!cur || n > cur.ink) byZ.set(z, { ink: n, opacity: getComputedStyle(cv).opacity, hidden: getComputedStyle(cv).visibility === "hidden" });
    }
    const layers = [...byZ.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).map(([, v]) => v);
    return { rows: rows.length, layers, scheduleHidden: getComputedStyle(document.querySelector(".bp-board-bg")!).visibility === "hidden" };
  });

test("L1 투명도 — 그 레이어만 흐려지고 Ctrl+Z 한 번에 돌아온다", async ({ page }) => {
  await open(page);
  await stroke(page, 0);
  const slider = page.locator(".bp-layer-opacity");
  await expect(slider).toHaveCount(1);
  await slider.focus();
  for (let i = 0; i < 8; i += 1) await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveValue("60");
  expect((await ink(page)).layers[0].opacity).toBe("0.6");
  // 포커스가 손잡이에 남은 채로 되돌린다 — 그래도 여덟 번 옮긴 것이 한 칸이다.
  await page.locator(".bp-command-button", { hasText: "실행 취소" }).click();
  await expect(slider).toHaveValue("100");
  expect((await ink(page)).layers[0].ink).toBeGreaterThan(50);
});

test("L2 복제 · L3 비우기 — 그림까지 같이, Ctrl+Z로 되돌린다", async ({ page }) => {
  await open(page);
  await stroke(page, 0);
  const base = await ink(page);
  expect(base.rows).toBe(1);
  expect(base.layers[0].ink).toBeGreaterThan(50);

  await page.getByRole("button", { name: /복제$/ }).click();
  await page.waitForTimeout(400);
  const dup = await ink(page);
  expect(dup.rows, "복제하면 그림 레이어가 두 줄").toBe(2);
  expect(dup.layers.map((l) => l.ink > 50), "두 레이어 모두 그림이 있다").toEqual([true, true]);
  await expect(page.locator(".bp-layer-item.active .bp-layer-select")).toHaveAttribute("aria-label", /복사/);

  // 비우기는 켜진 줄(복사본)만
  await page.getByRole("button", { name: /비우기$/ }).click();
  await page.waitForTimeout(300);
  const cleared = await ink(page);
  expect(cleared.layers.map((l) => l.ink > 50), "복사본만 비고 원본은 그대로").toEqual([false, true]);

  const undo = page.locator(".bp-command-button", { hasText: "실행 취소" });
  await undo.click();
  await page.waitForTimeout(300);
  expect((await ink(page)).layers.map((l) => l.ink > 50), "비우기 되돌림").toEqual([true, true]);
  await undo.click();
  await page.waitForTimeout(400);
  const back = await ink(page);
  expect(back.rows, "복제 되돌림 — 줄과 그림이 함께 사라진다").toBe(1);
  expect(back.layers.filter((l) => l.ink > 50)).toHaveLength(1);
});

test("L4 이 레이어만 보기 — Alt+눈으로 켜고 같은 눈으로 되돌린다", async ({ page }) => {
  await open(page);
  await stroke(page, 0);
  await page.getByRole("button", { name: "새 그림 레이어" }).click();
  await stroke(page, 200);
  const eye = page.locator(".bp-layer-item.active .bp-layer-btn[aria-pressed]");
  await eye.click({ modifiers: ["Alt"] });
  await page.waitForTimeout(250);
  const solo = await ink(page);
  expect(solo.layers.map((l) => l.hidden), "켠 레이어만 보인다").toEqual([false, true]);
  expect(solo.scheduleHidden, "일정도 숨는다").toBe(true);
  await eye.click({ modifiers: ["Alt"] });
  await page.waitForTimeout(250);
  const back = await ink(page);
  expect(back.layers.map((l) => l.hidden)).toEqual([false, false]);
  expect(back.scheduleHidden).toBe(false);
});
