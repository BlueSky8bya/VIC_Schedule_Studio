import { expect, test, type Page } from "@playwright/test";

// 카드 테두리 강조 불변식(UI-42·UI-53, 2026-11-29~30 소유자: "점선 모서리 곡률이 카드와 달라 잘려 보인다",
// "상하좌우 여백이 다르다", "두 겹 이상 겹치니 산만하다 — 테두리 강조는 하나만").
// 모양마다 따로 검사하지 않는다. 어떤 카드·끈을 고르든(파란 점선) 복사하든(초록 개미 행렬):
//  C1 표시는 한 길 하나(SVG) — 예전 낱장 전용 CSS 상자(.copy-ants)는 없다.
//  C2 둥근 변은 카드 바깥 제 거리(복사 4px, 고름 1px), 맞닿은(평평한) 변은 카드 안쪽에 선다.
//  C4 한 카드에 테두리 강조는 하나 — 복사 중이면 고른 테두리는 보이지 않고, 고르기만 했으면 카드 쪽 CSS 테두리는 없다.
//  C5 상하좌우 여백이 같다(큰 화면에서 편집실이 줄어 그려질 때도).
//  C3 둥근 모서리에서 점선은 카드 모서리와 **같은 중심의 호**를 돈다(중심에서 반경 + 그 거리). 반경이 달라 모서리를 깎지 않는다.
// 새 카드 모양이 생기면 표에 한 줄.

type Target = { name: string; selector: string };
const TARGETS: Target[] = [
  { name: "낱장 카드", selector: '.studio-event-pill[data-eventid="evt-006"]' },
  { name: "이어진 일정의 끝 카드(왼쪽이 맞닿음)", selector: '.studio-event-pill[data-eventid="chain-10"]' },
  { name: "이어진 일정의 첫 카드(오른쪽이 맞닿음)", selector: '.studio-event-pill[data-eventid="chain-08"]' },
  { name: "여러 칸에 걸친 업 도움 끈", selector: '.support-bar[data-supportid="sup-period-001"]' }
];

type Mode = "copy" | "select";
async function act(page: Page, selector: string, mode: Mode) {
  // 여러 조각 중 실제로 눌리는(다른 것에 가리지 않은) 조각을 누른다.
  const at = await page.evaluate((sel) => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const x = r.left + Math.min(24, r.width / 2);
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) return { x, y };
    }
    return null;
  }, selector);
  expect(at, "누를 수 있는 조각이 있어야 한다").not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
  await page.waitForTimeout(250);
  if (mode === "copy") await page.keyboard.press("Control+c");
  await page.waitForTimeout(600);
  await page.mouse.move(4, 4);
}

// 큰 화면(≥1700)은 편집실을 0.9배로 줄여 그린다 — 카드 변이 소수 자리에 놓이는 조건.
const VIEWS = [
  { label: "", size: null },
  { label: " · 큰 화면(0.9배)", size: { width: 1920, height: 1080 } }
];
const CASES: { mode: Mode; t: Target }[] = [
  ...TARGETS.map((t) => ({ mode: "copy" as const, t })),
  // 고르기만 — 낱장 카드의 파란 점선도 같은 길(SVG)로 그려진다.
  { mode: "select", t: TARGETS[0] }
];
for (const view of VIEWS) for (const { mode, t } of CASES) {
  test(`${mode === "copy" ? "복사 표시" : "고른 테두리"} — ${t.name}${view.label}`, async ({ page }) => {
    if (view.size) await page.setViewportSize(view.size);
    await page.goto("/visual-fixture/studio?chain=1");
    await page.locator(t.selector).first().waitFor();
    await page.waitForTimeout(1200);
    await act(page, t.selector, mode);
    const report = await page.evaluate(({ sel, mode }) => {
      const v: string[] = [];
      const shown = (q: string) => Array.from(document.querySelectorAll<SVGPathElement>(q)).filter((x) => x.getBoundingClientRect().width > 0);
      const marks = shown(mode === "copy" ? ".copy-mark" : ".chain-ring.is-dash");
      if (document.querySelector(".copy-ants")) v.push("C1 예전 CSS 상자가 남아 있다");
      if (marks.length !== 1) return { v: [...v, `C1 표시가 ${marks.length}개다`], corners: 0 };
      const path = marks[0];
      const m = path.getScreenCTM()!;
      const pts: { x: number; y: number }[] = [];
      const len = path.getTotalLength();
      for (let d = 0; d <= len; d += 0.5) {
        const p = path.getPointAtLength(d);
        pts.push({ x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f });
      }
      const els = Array.from(document.querySelectorAll<HTMLElement>(sel));
      const rects = els.map((e) => e.getBoundingClientRect());
      // 카드는 화면 점(기기 픽셀)에 맞춰 칠해진다 — 그 자리를 기준으로 본다.
      const snap = (x: number) => Math.round(x * devicePixelRatio) / devicePixelRatio;
      const box = {
        left: snap(Math.min(...rects.map((r) => r.left))),
        right: snap(Math.max(...rects.map((r) => r.right))),
        top: snap(Math.min(...rects.map((r) => r.top))),
        bottom: snap(Math.max(...rects.map((r) => r.bottom)))
      };
      const first = getComputedStyle(els[0]);
      const last = getComputedStyle(els[els.length - 1]);
      // 큰 화면에선 편집실이 줄어 그려진다 — 반경·거리를 화면 px로 바꿔 본다.
      const zoom = els[0].offsetWidth > 0 ? rects[0].width / els[0].offsetWidth : 1;
      const rl = (parseFloat(first.borderTopLeftRadius) || 0) * zoom;
      const rr = (parseFloat(last.borderTopRightRadius) || 0) * zoom;
      const lim = (box.bottom - box.top) / 2;
      const min = { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) };
      const max = { x: Math.max(...pts.map((p) => p.x)), y: Math.max(...pts.map((p) => p.y)) };
      const G = snap((mode === "copy" ? 4 : 1) * zoom);
      const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;
      // C2
      if (!near(min.y, box.top - G) || !near(max.y, box.bottom + G)) v.push(`C2 위·아래가 제 거리만큼 밖이 아니다(${(box.top - min.y).toFixed(1)}, ${(max.y - box.bottom).toFixed(1)})`);
      if (rl > 0.5 ? !near(min.x, box.left - G) : min.x < box.left - 0.5) v.push(`C2 왼쪽 변이 어긋났다(${(box.left - min.x).toFixed(1)})`);
      if (rr > 0.5 ? !near(max.x, box.right + G) : max.x > box.right + 0.5) v.push(`C2 오른쪽 변이 어긋났다(${(max.x - box.right).toFixed(1)})`);
      // C5 둥근 변의 여백은 서로 같다 — 화면이 0.9·0.8배로 줄어 카드가 소수 자리에 놓여도(큰 화면).
      const pads = [box.top - min.y, max.y - box.bottom, ...(rl > 0.5 ? [box.left - min.x] : []), ...(rr > 0.5 ? [max.x - box.right] : [])];
      if (Math.max(...pads) - Math.min(...pads) > 0.4) v.push(`C5 변마다 여백이 다르다(${pads.map((x) => x.toFixed(2)).join(", ")})`);
      // C3
      let corners = 0;
      const corner = (r: number, cx: number, cy: number, inQuad: (p: { x: number; y: number }) => boolean, name: string) => {
        if (r <= 0.5) return;
        corners += 1;
        const q = pts.filter(inQuad);
        if (q.length < 4) return void v.push(`C3 ${name} 모서리에 점선이 없다`);
        const dist = q.map((p) => Math.hypot(p.x - cx, p.y - cy));
        const lo = Math.min(...dist);
        const hi = Math.max(...dist);
        if (lo < r + G - 0.7 || hi > r + G + 0.7) v.push(`C3 ${name} 모서리 곡률이 카드와 다르다(반경 ${r.toFixed(1)}, 점선 ${lo.toFixed(1)}~${hi.toFixed(1)})`);
      };
      const a = Math.min(rl, lim);
      const b = Math.min(rr, lim);
      corner(a, box.left + a, box.top + a, (p) => p.x < box.left + a && p.y < box.top + a, "왼쪽 위");
      corner(a, box.left + a, box.bottom - a, (p) => p.x < box.left + a && p.y > box.bottom - a, "왼쪽 아래");
      corner(b, box.right - b, box.top + b, (p) => p.x > box.right - b && p.y < box.top + b, "오른쪽 위");
      corner(b, box.right - b, box.bottom - b, (p) => p.x > box.right - b && p.y > box.bottom - b, "오른쪽 아래");
      // C4 한 카드에 테두리 강조는 하나. 카드 쪽 CSS 점선(::after)은 어느 쪽이든 보이지 않고, 복사 중엔 SVG 고른 테두리도 없다.
      const cssRing = els.some((e) => {
        const c = getComputedStyle(e, "::after");
        return c.content !== "none" && c.display !== "none" && c.borderTopStyle === "dashed" && parseFloat(c.borderTopWidth) > 0;
      });
      if (cssRing) v.push("C4 카드 쪽 점선 테두리가 함께 보인다");
      if (mode === "copy" && shown(".chain-ring").length > 0) v.push("C4 복사 중인데 고른 테두리가 함께 보인다");
      if (mode === "copy" && els.some((e) => e.classList.contains("support-bar") && getComputedStyle(e).borderTopColor !== "rgba(0, 0, 0, 0)" && parseFloat(getComputedStyle(e).borderTopWidth) > 1.5))
        v.push("C4 복사 중인데 끈의 고른 점선이 함께 보인다");
      return { v, corners };
    }, { sel: t.selector, mode });
    expect(report.corners, "둥근 모서리가 하나는 있어야 검사가 빈 검사가 아니다").toBeGreaterThan(0);
    expect(report.v, report.v.join("\n")).toEqual([]);
  });
}

// 순위(UI-53): 고른 테두리는 맨 아래 — 더 급한 표시가 그 카드에 붙어 있는 동안 물러나고, 떼면 돌아온다.
// 표시 클래스를 직접 붙였다 뗀다(React는 제 className이 바뀔 때만 덮어쓴다) — 규칙 자체를 본다.
for (const mark of ["dragging-src", "connect-target", "just-linked", "just-saved"]) {
  test(`순위 — ${mark}가 있으면 고른 테두리는 물러난다`, async ({ page }) => {
    const sel = TARGETS[0].selector;
    await page.goto("/visual-fixture/studio?chain=1");
    await page.locator(sel).first().waitFor();
    await page.waitForTimeout(1200);
    await act(page, sel, "select");
    const rings = () => page.evaluate(() => Array.from(document.querySelectorAll(".chain-ring")).filter((x) => x.getBoundingClientRect().width > 0).length);
    expect(await rings(), "고르면 테두리 하나").toBe(1);
    await page.evaluate(([s, c]) => document.querySelector(s)!.classList.add(c), [sel, mark]);
    await page.waitForTimeout(120);
    expect(await rings(), "더 급한 표시가 있는 동안 없음").toBe(0);
    await page.evaluate(([s, c]) => document.querySelector(s)!.classList.remove(c), [sel, mark]);
    await page.waitForTimeout(120);
    expect(await rings(), "떼면 돌아온다").toBe(1);
  });
}

// 이어진 묶음에서 한 카드를 복사하고 다른 카드를 고르면: 묶음 테두리는 복사한 카드 폭만 비운다(그 카드엔 복사 점선 하나).
test("순위 — 묶음 안의 복사한 카드 위로는 고른 테두리가 지나가지 않는다", async ({ page }) => {
  await page.goto("/visual-fixture/studio?chain=1");
  const copied = '.studio-event-pill[data-eventid="chain-10"]';
  const picked = '.studio-event-pill[data-eventid="chain-08"]';
  await page.locator(copied).first().waitFor();
  await page.waitForTimeout(1200);
  await act(page, copied, "copy");
  await act(page, picked, "select");
  const r = await page.evaluate((sel) => {
    const card = document.querySelector<HTMLElement>(sel)!.getBoundingClientRect();
    const g = document.querySelector<SVGGElement>(".chain-ring-layer g[data-ring]");
    const hole = g?.querySelector<SVGPathElement>('clipPath[id$="h"] path');
    if (!g || !hole || !g.getAttribute("clip-path")) return { ok: false, why: "묶음 테두리에 비운 자리가 없다" };
    // 비운 자리(두 번째 사각형)가 복사한 카드를 가로로 덮는가 — 화면 좌표로.
    const m = g.getScreenCTM()!;
    const n = (hole.getAttribute("d") ?? "").split("Z")[1]?.match(/-?[\d.]+/g)?.map(Number) ?? [];
    const left = n[0] * m.a + m.e;
    const right = n[2] * m.a + m.e;
    return { ok: left <= card.left + 1 && right >= card.right - 1, why: `비운 자리 ${left.toFixed(1)}~${right.toFixed(1)}, 카드 ${card.left.toFixed(1)}~${card.right.toFixed(1)}`, marks: document.querySelectorAll(".copy-mark").length };
  }, copied);
  expect(r.ok, r.why).toBe(true);
  expect(r.marks).toBe(1);
});
