import { expect, test } from "@playwright/test";

// 그림판 도구 줄 불변식(2026-11-30 소유자: "도구 줄이 잘려 보인다 — 구조적으로, 처음부터 안 생기게").
// 화면 폭마다 따로 검사하지 않는다. 어떤 폭에서든:
//  R1 도구 줄 상자 밖으로 아무것도 삐져나가지 않는다(안의 모든 묶음이 상자 안).
//  R2 한 줄에 다 못 담으면 그 줄은 '옆으로 미는 줄'이고, 더 있는 쪽을 알린다(data-more) — 그냥 잘려 보이지 않는다.
//  R3 끝까지 밀면 마지막 것이 온전히 보이고, 알림은 반대쪽으로 바뀐다.
//  R4 마우스 세로 휠로도 밀린다(스크롤바를 숨기므로 휠이 유일한 길이다).
//  R5 도구 줄에서 여는 안내 카드(단축키)는 화면 안에 다 들어온다 — 제목·닫기 버튼이 화면 밖으로 잘리지 않는다.
// 새 화면 폭·새 줄은 표에 한 줄.

const WIDTHS = [
  { name: "휴대폰 가로", width: 600, height: 900 },
  { name: "태블릿 세로", width: 820, height: 1180 },
  { name: "태블릿 가로", width: 1024, height: 768 },
  { name: "노트북", width: 1440, height: 900 },
  { name: "큰 화면", width: 1920, height: 1080 }
];

for (const v of WIDTHS) {
  test(`그림판 도구 줄 — ${v.name}(${v.width})`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/visual-fixture/studio?role=owner&viewer=1");
    await page.locator(".poster-page").first().waitFor();
    await page.getByRole("button", { name: "일정 그림판" }).first().click();
    await page.locator(".broadcast-panel").waitFor();
    await page.setViewportSize({ width: v.width, height: v.height });
    await page.waitForTimeout(500);

    const measure = () =>
      page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".bp-toolbar")!;
        const box = bar.getBoundingClientRect();
        const out: string[] = [];
        for (const el of Array.from(bar.querySelectorAll<HTMLElement>(":scope > *, .scroll-row"))) {
          const r = el.getBoundingClientRect();
          if (r.width === 0) continue;
          if (r.left < box.left - 1 || r.right > box.right + 1) out.push(`${el.className.split(" ")[0]} ${Math.round(r.left)}~${Math.round(r.right)} (상자 ${Math.round(box.left)}~${Math.round(box.right)})`);
        }
        const rows = Array.from(bar.querySelectorAll<HTMLElement>(".scroll-row")).map((el) => {
          const last = el.lastElementChild!.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          return { name: el.className.split(" ")[0], over: el.scrollWidth - el.clientWidth > 1, more: el.dataset.more ?? null, left: el.scrollLeft, lastIn: last.right <= r.right + 1 };
        });
        // 미는 줄이 아닌데 넘치는 것(잘림·삐져나감의 다른 모양)
        for (const el of Array.from(bar.querySelectorAll<HTMLElement>(":scope > *:not(.scroll-row)"))) {
          if (el.scrollWidth - el.clientWidth > 1 && getComputedStyle(el).overflowX === "visible") out.push(`${el.className.split(" ")[0]} 내용이 ${el.scrollWidth - el.clientWidth}px 넘친다`);
        }
        return { out, rows };
      });

    const first = await measure();
    expect(first.out, `R1 ${first.out.join(" / ")}`).toEqual([]);
    expect(first.rows.length, "미는 줄이 있어야 한다").toBeGreaterThan(0);
    for (const row of first.rows) {
      if (row.over) expect(row.more, `R2 ${row.name}: 넘치는데 알림이 없다`).toBe("end");
      else expect(row.more, `R2 ${row.name}: 안 넘치는데 알림이 있다`).toBeNull();
    }
    // R5
    const row = page.locator(".bp-command-scroll");
    await row.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await page.locator(".bp-command-button", { hasText: "단축키" }).click();
    const help = page.locator(".bp-kbd-help");
    await expect(help).toBeVisible();
    await page.waitForTimeout(300);
    const card = await help.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const c = el.querySelector(".bp-kbd-close")!.getBoundingClientRect();
      const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, vw: innerWidth, vh: innerHeight, closeHit: Boolean(hit && el.contains(hit)) };
    });
    expect(card.top, "R5 안내 카드 위가 화면 안").toBeGreaterThanOrEqual(0);
    expect(card.left, "R5 안내 카드 왼쪽이 화면 안").toBeGreaterThanOrEqual(0);
    expect(card.right, "R5 안내 카드 오른쪽이 화면 안").toBeLessThanOrEqual(card.vw);
    expect(card.closeHit, "R5 닫기 버튼이 눌린다").toBe(true);
    await page.locator(".bp-kbd-close").click();
    await row.evaluate((el) => (el.scrollLeft = 0));
    await page.waitForTimeout(150);

    const deck = page.locator(".bp-tool-deck");
    const over = first.rows.find((r) => r.name === "bp-tool-deck")!.over;
    if (over) {
      // R4
      const b = (await deck.boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(200);
      const wheeled = (await measure()).rows.find((r) => r.name === "bp-tool-deck")!;
      expect(wheeled.left, "R4 세로 휠로 밀려야 한다").toBeGreaterThan(0);
      // R3
      await deck.evaluate((el) => (el.scrollLeft = el.scrollWidth));
      await page.waitForTimeout(200);
      const end = (await measure()).rows.find((r) => r.name === "bp-tool-deck")!;
      expect(end.lastIn, "R3 끝까지 밀면 마지막 것이 온전히 보인다").toBe(true);
      expect(end.more, "R3 끝에서는 앞쪽에 더 있다고 알린다").toBe("start");
    }
  });
}
