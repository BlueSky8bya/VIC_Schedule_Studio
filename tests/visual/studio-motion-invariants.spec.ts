import { expect, test, type Page } from "@playwright/test";
import { finishMotionWatch, startMotionWatch } from "./support-motion-invariants";

// 끌기·놓기 시나리오 표 × 움직임 불변식(UI-52, 2026-11-29 소유자: "발견할 때마다 구멍 막기 말고 처음부터 안 생기게").
// 검사 내용은 support-motion-invariants.ts 한 곳, 여기는 **어디서 어디로 끄는가**만 적는다. 새 끌기 동작은 표에 한 줄.
// fixture ?motion=1: 6/16 두 장(m-a1·m-a2), 6/17 빈 칸, 6/19 이어진 일정(m-c19)+혼자(m-solo), 6/20(m-c20)→6/21(m-c21, 다음 줄).

type Where = { before: string } | { after: string } | { cell: string };
type Scenario = { name: string; drag: string; to: Where; back?: boolean; cpu?: number; first?: { drag: string; to: Where }; hoverAfter?: string };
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
  // 놓자마자 손이 이어진 일정 위로 간다 — 카드가 미끄러지는 동안 손 올림 빛이 켜지면 안 된다(I6).
  { name: "놓자마자 이어진 일정 위로 손 옮기기", drag: "m-a1", to: { after: "m-a2" }, hoverAfter: "m-c20" },
  // 이어진 일정을 잡으면 묶음째 옮겨진다(묶음 끌기) — 같은 불변식.
  { name: "이어진 일정 묶음째 옮기기", drag: "m-c19", to: { cell: "2026-06-17" } },
  // 느린 PC(방송 PC·가속 끔) — 메인 스레드가 바빠도 같은 불변식이 지켜져야 한다. 멈춤 한계만 배율만큼.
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
    if (sc.hoverAfter) {
      // 놓은 화면이 한 번 그려진 뒤(원래 위치 표시가 사라진 뒤), 카드가 아직 미끄러지는 동안 손을 옮긴다.
      await page.waitForTimeout(60);
      const h = (await pill(page, sc.hoverAfter).boundingBox())!;
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2, { steps: 3 });
    }
    // 멈춤 한계 — 보통 속도 60ms(실측 20ms 남짓 = 한 장면), 느린 PC는 배율당 40ms(4배에서 실측 60ms 안팎).
    // 2026-11-29 전에는 200ms × 배율이었다: 놓는 순간의 빛 계산·화면 훑기가 그만큼 걸렸다(lib/ui/motion-gate로 미룸).
    const report = await finishMotionWatch(page, { maxGapMs: sc.cpu ? 40 * sc.cpu : 60 });
    expect(report.frames, "장면을 하나도 못 떴다").toBeGreaterThan(10);
    console.log(`[motion] ${sc.name}: 쥔 동안 ${report.maxHoldGapMs}ms · 놓은 뒤 ${report.maxGapMs}ms · 빛 ${report.sheensAfterDrop}`);
    // 손을 올린 빛은 움직임이 끝난 뒤에 켜진다 — 아예 안 켜지면 이 시나리오는 I6을 지나지 않은 것이다.
    if (sc.hoverAfter) expect(report.sheensAfterDrop, "놓은 뒤 손 올림 빛이 켜지지 않았다").toBeGreaterThan(0);
    expect(report.violations, `${report.dropFrames}장면 · 최대 멈춤 쥔 동안 ${report.maxHoldGapMs}ms · 놓은 뒤 ${report.maxGapMs}ms`).toEqual([]);
  });
}
