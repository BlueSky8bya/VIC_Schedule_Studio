import { expect, test, type Page } from "@playwright/test";
import { finishMotionWatch, startMotionWatch } from "./support-motion-invariants";

// 끌기·놓기 시나리오 표 × 움직임 불변식(UI-52, 2026-11-29 소유자: "발견할 때마다 구멍 막기 말고 처음부터 안 생기게").
// 검사 내용은 support-motion-invariants.ts 한 곳, 여기는 **어디서 어디로 끄는가**만 적는다. 새 끌기 동작은 표에 한 줄.
// fixture ?motion=1: 6/16 두 장(m-a1·m-a2), 6/17 빈 칸, 6/19 이어진 일정(m-c19)+혼자(m-solo), 6/20(m-c20)→6/21(m-c21, 다음 줄).

type Where = { before: string } | { after: string } | { cell: string };
type Scenario = { name: string; drag: string; to: Where; back?: boolean; cpu?: number; first?: { drag: string; to: Where } };
const SCENARIOS: Scenario[] = [
  { name: "같은 칸 순서 바꾸기", drag: "m-a1", to: { after: "m-a2" } },
  { name: "빈 칸으로 옮기기", drag: "m-a1", to: { cell: "2026-06-17" } },
  { name: "이어진 일정 앞으로 옮기기(11/20→11/21 사례)", drag: "m-solo", to: { before: "m-c20" } },
  { name: "이어진 일정 뒤로 옮기기", drag: "m-solo", to: { after: "m-c20" } },
  { name: "이어진 일정이 있는 칸에서 빼내기", drag: "m-solo", to: { cell: "2026-06-17" } },
  { name: "이어진 일정 칸으로 들여보내기", drag: "m-a2", to: { after: "m-c19" } },
  // 앞선 놓기의 저장 응답으로 카드 id가 바뀐 뒤(임시 → 서버 id)에도 같다.
  { name: "연달아 두 번 옮기기", first: { drag: "m-a1", to: { after: "m-a2" } }, drag: "m-a1", to: { before: "m-a2" } },
  { name: "끌다가 제자리에 놓기", drag: "m-solo", to: { before: "m-c20" }, back: true },
  // 느린 PC(방송 PC·가속 끔) — 메인 스레드가 바빠도 같은 불변식이 지켜져야 한다. 멈춤 한계만 4배.
  { name: "느린 PC: 이어진 일정 앞으로 옮기기", drag: "m-solo", to: { before: "m-c20" }, cpu: 4 },
  { name: "느린 PC: 같은 칸 순서 바꾸기", drag: "m-a1", to: { after: "m-a2" }, cpu: 4 }
];

const pill = (page: Page, id: string) => page.locator(`.studio-event-pill[data-eventid="${id}"]`);

async function point(page: Page, to: Where) {
  if ("cell" in to) {
    const b = (await page.locator(`.studio-month-grid [data-isodate="${to.cell}"]`).first().boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height * 0.6 };
  }
  const b = (await pill(page, "before" in to ? to.before : to.after).boundingBox())!;
  return { x: b.x + b.width / 2, y: "before" in to ? b.y + 5 : b.y + b.height - 4 };
}

async function drag(page: Page, id: string, to: Where) {
  const a = (await pill(page, id).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 8, { steps: 4 });
  const p = await point(page, to);
  await page.mouse.move(p.x, p.y, { steps: 20 });
  await page.waitForTimeout(350);
  const q = await point(page, to);
  await page.mouse.move(q.x, q.y, { steps: 4 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

for (const sc of SCENARIOS) {
  test(`움직임 불변식 — ${sc.name}`, async ({ page }) => {
    await page.route("**/api/studio-write", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "srv-1" }) })
    );
    await page.goto("/visual-fixture/studio?motion=1");
    await pill(page, sc.drag).waitFor();
    await page.waitForTimeout(1300); // 띠 첫 그림·등장 연출이 끝날 때까지
    if (sc.cpu) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: sc.cpu });
    }
    if (sc.first) {
      await drag(page, sc.first.drag, sc.first.to);
      await page.waitForTimeout(900);
    }
    const a = (await pill(page, sc.drag).boundingBox())!;
    const from = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y + 8, { steps: 4 });
    await startMotionWatch(page, sc.drag);
    const p = await point(page, sc.to);
    await page.mouse.move(p.x, p.y, { steps: 20 });
    await page.waitForTimeout(350); // 놓을 자리가 다 열릴 때까지(열리는 동안 자리가 밀린다)
    const q = await point(page, sc.to); // 열린 뒤 다시 잰 자리로 한 번 더
    await page.mouse.move(q.x, q.y, { steps: 4 });
    if (sc.back) {
      await page.mouse.move(from.x + 4, from.y + 2, { steps: 16 });
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(150); // 멈춘 채 놓기 — 합성 마우스 속도가 던지기 판정을 넘지 않게
    await page.mouse.up();
    const report = await finishMotionWatch(page, { maxGapMs: 200 * (sc.cpu ?? 1) });
    expect(report.frames, "장면을 하나도 못 떴다").toBeGreaterThan(10);
    expect(report.violations, `${report.dropFrames}장면 · 최대 멈춤 ${report.maxGapMs}ms`).toEqual([]);
  });
}
