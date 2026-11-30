import { expect, test } from "@playwright/test";

// 그림판 도구 줄 불변식(UI-54, 2026-11-30 소유자: "잘려 보인다 — 구조적으로, 처음부터 안 생기게", "색도 안 밀고 다 보이게").
// 화면 폭마다 따로 검사하지 않는다. 어떤 폭에서든:
//  R1 도구 줄의 모든 버튼이 도구 줄 상자와 화면 안에 온전히 있다(밀어야 보이는 것·잘린 것·삐져나간 것 없음).
//  R2 도구 줄 안에 옆으로 미는 줄이 없다(내용 폭 ≤ 보이는 폭).
//  R3 도구 줄이 다른 것을 가리지 않는다 — 그림 자리·달력 카드·레이어 칸과 겹치지 않는다(줄이 늘어 높아져도).
//  R4 색은 전부 한눈에: 색 칸 18개(17색 + 직접 고르기)가 모두 보이고, 줄마다 칸 수가 같다(외톨이 칸 없음).
//  R5 도구 줄에서 여는 안내 카드(단축키)는 화면 안에 다 들어온다 — 제목·닫기 버튼이 화면 밖으로 잘리지 않는다.
//  R6 그림 그릴 자리가 남는다 — 도구 줄·달력·레이어에 가려지지 않고 보이는 그림 자리가 세로 150px 이상.
//  R7 줄을 꽉 채운다 — 도구·도형·색 묶음이 놓인 줄마다 오른쪽 빈 띠가 없다(묶음 끝이 줄 끝에 닿는다). 묶음끼리 겹치지 않는다.
//  R8 색 점은 동그랗고(가로 = 세로) 24px 이상, 켜진 색의 테두리가 옆 칸을 덮지 않는다.
// 휴대폰 크기는 표에 없다 — 그림판은 휴대폰에서 열리지 않는다(여는 버튼 없음, 줄어들면 안내만: 아래 별도 검사).
// 새 화면 폭은 표에 한 줄.

const WIDTHS: { name: string; width: number; height: number }[] = [
  { name: "작은 태블릿 세로", width: 700, height: 1000 },
  { name: "작은 창", width: 880, height: 600 },
  { name: "태블릿 세로", width: 820, height: 1180 },
  { name: "태블릿 가로", width: 1024, height: 768 },
  { name: "창 가로 1160", width: 1160, height: 680 },
  { name: "노트북", width: 1440, height: 900 },
  { name: "노트북 125%", width: 1536, height: 740 },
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
    await page.waitForTimeout(600);

    const r = await page.evaluate(() => {
      const bar = document.querySelector<HTMLElement>(".bp-toolbar")!;
      const box = bar.getBoundingClientRect();
      const v: string[] = [];
      const name = (el: Element) => el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 12) ?? el.className;
      // R1
      const buttons = Array.from(bar.querySelectorAll<HTMLElement>("button")).filter((b) => !b.closest(".bp-kbd-help"));
      for (const b of buttons) {
        const q = b.getBoundingClientRect();
        if (q.width === 0 || q.height === 0) v.push(`R1 '${name(b)}' 버튼이 안 보인다`);
        else if (q.left < box.left - 0.5 || q.right > box.right + 0.5 || q.top < box.top - 0.5 || q.bottom > box.bottom + 0.5) v.push(`R1 '${name(b)}' 버튼이 도구 줄 밖이다`);
        else if (q.left < 0 || q.right > innerWidth || q.top < 0 || q.bottom > innerHeight) v.push(`R1 '${name(b)}' 버튼이 화면 밖이다`);
      }
      // R2
      for (const el of [bar, ...Array.from(bar.querySelectorAll<HTMLElement>(".bp-command-bar, .bp-tool-deck, .bp-tool-group, .bp-colors, .bp-command-actions, .bp-command-widths"))]) {
        if (el.scrollWidth - el.clientWidth > 1) v.push(`R2 ${el.className.split(" ")[0]} 내용이 ${el.scrollWidth - el.clientWidth}px 넘친다`);
      }
      // R3
      const hits = (sel: string, label: string) => {
        for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
          const q = el.getBoundingClientRect();
          if (q.width === 0 || q.height === 0) continue;
          const overlapX = Math.min(q.right, box.right) - Math.max(q.left, box.left);
          const overlapY = Math.min(q.bottom, box.bottom) - Math.max(q.top, box.top);
          if (overlapX > 1 && overlapY > 1) v.push(`R3 도구 줄이 ${label}을(를) ${Math.round(overlapY)}px 가린다`);
        }
      };
      hits(".bp-board", "그림 자리");
      hits(".bp-picker", "달력 카드");
      hits(".bp-layers-panel", "레이어 칸");
      // R4
      const cells = Array.from(bar.querySelectorAll<HTMLElement>(".bp-colors > *")).filter((c) => c.getBoundingClientRect().width > 0);
      const rows = new Map<number, number>();
      for (const c of cells) {
        const y = Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2);
        rows.set(y, (rows.get(y) ?? 0) + 1);
      }
      const counts = [...rows.values()];
      if (cells.length !== 18) v.push(`R4 색 칸이 ${cells.length}개다(18개여야 한다)`);
      if (new Set(counts).size > 1) v.push(`R4 색 줄마다 칸 수가 다르다(${counts.join(", ")})`);
      // R7
      const groups = Array.from(bar.querySelectorAll<HTMLElement>(".bp-tool-deck > .bp-tool-group")).map((g) => g.getBoundingClientRect());
      const deck = bar.querySelector<HTMLElement>(".bp-tool-deck")!.getBoundingClientRect();
      const lines = new Map<number, DOMRect[]>();
      for (const g of groups) lines.set(Math.round(g.top), [...(lines.get(Math.round(g.top)) ?? []), g]);
      for (const [, line] of lines) {
        const right = Math.max(...line.map((g) => g.right));
        const left = Math.min(...line.map((g) => g.left));
        if (deck.right - right > 1.5 || left - deck.left > 1.5) v.push(`R7 묶음 줄 옆에 빈 띠 ${Math.round(Math.max(deck.right - right, left - deck.left))}px`);
        line.sort((a, b) => a.left - b.left).forEach((g, i) => { if (i && g.left < line[i - 1].right - 0.5) v.push("R7 묶음끼리 겹친다"); });
      }
      // R8
      for (const c of cells) {
        const q = c.getBoundingClientRect();
        if (Math.abs(q.width - q.height) > 0.75) v.push(`R8 색 점이 찌그러졌다(${q.width.toFixed(1)}×${q.height.toFixed(1)})`);
        if (q.width < 23.5) v.push(`R8 색 점이 ${q.width.toFixed(1)}px로 작다`);
      }
      const mid = (q: DOMRect) => Math.round((q.top + q.height / 2) / 8);
      const sorted = cells.map((c) => c.getBoundingClientRect()).sort((a, b) => mid(a) - mid(b) || a.left - b.left);
      sorted.forEach((q, i) => { const n = sorted[i + 1]; if (n && mid(n) === mid(q) && n.left - q.right < 5.5) v.push(`R8 색 점 사이가 ${(n.left - q.right).toFixed(1)}px — 켜진 색 테두리가 옆 칸을 덮는다`); });
      // R6 — 그림 자리 가운데 세로줄을 4px씩 짚어, 맨 위에 그림 자리가 보이는 높이를 센다.
      const board = document.querySelector<HTMLElement>(".bp-board")!;
      const bq = board.getBoundingClientRect();
      let seen = 0;
      for (let y = Math.max(0, bq.top); y < Math.min(innerHeight, bq.bottom); y += 4) {
        const hit = document.elementFromPoint(bq.left + bq.width / 2, y);
        if (hit && board.contains(hit)) seen += 4;
      }
      if (seen < 150) v.push(`R6 보이는 그림 자리가 세로 ${seen}px뿐이다(150px 이상이어야 한다)`);
      return { v, buttons: buttons.length, toolbarH: Math.round(box.height), colorRows: counts.length, seen };
    });
    expect(r.buttons, "버튼이 있어야 빈 검사가 아니다").toBeGreaterThan(20);
    expect(r.v, r.v.join("\n")).toEqual([]);
    console.log(`[toolbar] ${v.name}: 도구 줄 ${r.toolbarH}px · 색 ${r.colorRows}줄 · 그림 자리 ${r.seen}px`);

    // R5
    await page.locator(".bp-command-button", { hasText: "단축키" }).click();
    const help = page.locator(".bp-kbd-help");
    await expect(help).toBeVisible();
    await page.waitForTimeout(300);
    const card = await help.evaluate((el) => {
      const q = el.getBoundingClientRect();
      const c = el.querySelector(".bp-kbd-close")!.getBoundingClientRect();
      const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      return { top: q.top, left: q.left, right: q.right, vw: innerWidth, closeHit: Boolean(hit && el.contains(hit)) };
    });
    expect(card.top, "R5 안내 카드 위가 화면 안").toBeGreaterThanOrEqual(0);
    expect(card.left, "R5 안내 카드 왼쪽이 화면 안").toBeGreaterThanOrEqual(0);
    expect(card.right, "R5 안내 카드 오른쪽이 화면 안").toBeLessThanOrEqual(card.vw);
    expect(card.closeHit, "R5 닫기 버튼이 눌린다").toBe(true);
  });
}

test("그림판은 휴대폰 크기에서 쓰지 않는다 — 좁아지면 안내만, 넓히면 그대로", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/visual-fixture/studio?role=owner&viewer=1");
  await page.locator(".poster-page").first().waitFor();
  await page.getByRole("button", { name: "일정 그림판" }).first().click();
  await page.locator(".broadcast-panel").waitFor();
  await expect(page.locator(".bp-too-small")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".bp-too-small")).toBeVisible();
  await expect(page.locator(".bp-toolbar")).toBeHidden();
  await expect(page.getByRole("button", { name: "일정 그림판 닫기" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".bp-too-small")).toBeHidden();
  await expect(page.locator(".bp-toolbar")).toBeVisible();
  // 휴대폰 크기의 편집실 미리보기에는 여는 버튼이 없다.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/visual-fixture/studio?role=owner&viewer=1");
  await page.locator(".poster-page").first().waitFor();
  await expect(page.getByRole("button", { name: "일정 그림판" })).toHaveCount(0);
});
