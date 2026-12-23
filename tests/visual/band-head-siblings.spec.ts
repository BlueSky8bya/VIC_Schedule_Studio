import { expect, test } from "@playwright/test";

// 같은 글 띠(머리 카드가 여러 칸 폭)가 있는 칸에서 아래 카드들은 제 칸 폭 그대로다(2026-12-23 소유자 실화면:
// 22일 메이플 보스 띠 아래 카드들이 23일 칸까지 늘어났다). 칸 일정 목록의 격자 열이 '가장 넓은 카드'에 맞춰지면 다시 생긴다.
// fixture: app/visual-fixture/chain-rule-events.ts 7/7→7/8.
for (const path of ["/visual-fixture/studio?chainRule=1&y=2026&m=7", "/visual-fixture/poster?chainRule=1&y=2026&m=7"]) {
  test(`band head stays alone in its width — ${path.includes("studio") ? "studio" : "viewer"}`, async ({ page }) => {
    await page.goto(path);
    const head = page.locator("[data-band-head]").filter({ hasText: "메이플 보스" }).first();
    await expect(head).toHaveAttribute("data-band-w", "");
    const result = await head.evaluate((el) => {
      const cell = el.closest("article")!.getBoundingClientRect();
      const others = Array.from(el.parentElement!.children).filter(
        (c): c is HTMLElement => c !== el && c.matches(".studio-event-pill, .public-event")
      );
      return {
        headW: el.getBoundingClientRect().width,
        cellW: cell.width,
        count: others.length,
        widest: Math.max(...others.map((c) => c.getBoundingClientRect().right - cell.left))
      };
    });
    expect(result.count).toBeGreaterThanOrEqual(3);
    expect(result.headW).toBeGreaterThan(result.cellW * 1.5);
    expect(result.widest).toBeLessThanOrEqual(result.cellW + 1);
  });
}
