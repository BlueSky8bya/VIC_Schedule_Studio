import { expect, test } from "@playwright/test";

// 태그 없는(메모) 일정을 이으면 한 도형 몸통이 카드 제 색으로 칠해진다(2026-12-23 소유자 실화면: 목~토가 검게(글자색),
// 줄바뀜인 일요일만 제 색). 몸통 색은 비우기 전 카드 색이어야 하고, 고른 상태여도 묶음 전체가 같은 색이다.
// fixture: app/visual-fixture/chain-rule-events.ts 7/2(목)→7/5(일).
for (const path of ["/visual-fixture/studio?chainRule=1&y=2026&m=7", "/visual-fixture/poster?chainRule=1&y=2026&m=7"]) {
  test(`memo chain keeps the card colour — ${path.includes("studio") ? "studio" : "viewer"}`, async ({ page }) => {
    await page.goto(path);
    const first = page.locator(".studio-event-pill, .public-event").filter({ hasText: "목요일은 메요일" }).first();
    await expect(first).toHaveAttribute("data-step-painted", "");
    const read = () =>
      page.evaluate(() => {
        const sunday = Array.from(document.querySelectorAll<HTMLElement>(".studio-event-pill, .public-event")).find((e) =>
          /와 썬데이메이플/.test(e.textContent ?? "")
        )!;
        const fills = Array.from(document.querySelectorAll<SVGGElement>("g.chain-step"))
          .filter((g) => (g.dataset.step ?? "").includes("cr-memo"))
          .map((g) => g.querySelector<SVGPathElement>(".chain-step-body")!.style.fill);
        return { fills, sunday: getComputedStyle(sunday).backgroundColor };
      });
    const before = await read();
    expect(before.fills).toHaveLength(2);
    for (const f of before.fills) expect(f).toBe(before.sunday);
    if (path.includes("studio")) {
      await first.click();
      await page.mouse.move(5, 5);
      await expect.poll(async () => (await read()).fills).toEqual([before.sunday, before.sunday]);
    }
  });
}
