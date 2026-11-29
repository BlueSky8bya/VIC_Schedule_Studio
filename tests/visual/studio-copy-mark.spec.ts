import { expect, test, type Page } from "@playwright/test";

// 복사 개미 행렬 불변식(UI-42, 2026-11-29 소유자: "점선 모서리 곡률이 카드와 달라 잘려 보인다 — 여러 모양에서 잘 보이게").
// 모양마다 따로 검사하지 않는다. 어떤 카드·끈을 복사하든:
//  C1 표시는 한 길 하나(SVG .copy-mark) — 예전 낱장 전용 CSS 상자(.copy-ants)는 없다.
//  C2 둥근 변은 카드 바깥 4px(고른 테두리 0.5~3px의 바로 바깥 — 파란 점선과 겹치지 않는다), 맞닿은(평평한) 변은 카드 안쪽에 선다.
//  C4 고른 테두리(파란 점선)와 같은 자리에 서지 않는다.
//  C5 상하좌우 여백이 같다(큰 화면에서 편집실이 줄어 그려질 때도).
//  C3 둥근 모서리에서 점선은 카드 모서리와 **같은 중심의 호**를 돈다(중심에서 반경 + 4px). 반경이 달라 모서리를 깎지 않는다.
// 새 카드 모양이 생기면 표에 한 줄.

type Target = { name: string; selector: string };
const TARGETS: Target[] = [
  { name: "낱장 카드", selector: '.studio-event-pill[data-eventid="evt-006"]' },
  { name: "이어진 일정의 끝 카드(왼쪽이 맞닿음)", selector: '.studio-event-pill[data-eventid="chain-10"]' },
  { name: "이어진 일정의 첫 카드(오른쪽이 맞닿음)", selector: '.studio-event-pill[data-eventid="chain-08"]' },
  { name: "여러 칸에 걸친 업 도움 끈", selector: '.support-bar[data-supportid="sup-period-001"]' }
];

async function copy(page: Page, selector: string) {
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
  await page.keyboard.press("Control+c");
  await page.waitForTimeout(600);
  await page.mouse.move(4, 4);
}

// 큰 화면(≥1700)은 편집실을 0.9배로 줄여 그린다 — 카드 변이 소수 자리에 놓이는 조건.
const VIEWS = [
  { label: "", size: null },
  { label: " · 큰 화면(0.9배)", size: { width: 1920, height: 1080 } }
];
for (const view of VIEWS) for (const t of TARGETS) {
  test(`복사 표시 — ${t.name}${view.label}`, async ({ page }) => {
    if (view.size) await page.setViewportSize(view.size);
    await page.goto("/visual-fixture/studio?chain=1");
    await page.locator(t.selector).first().waitFor();
    await page.waitForTimeout(1200);
    await copy(page, t.selector);
    const report = await page.evaluate((sel) => {
      const v: string[] = [];
      const marks = Array.from(document.querySelectorAll<SVGPathElement>(".copy-mark"));
      if (document.querySelector(".copy-ants")) v.push("C1 예전 CSS 상자가 남아 있다");
      if (marks.length !== 1) return { v: [...v, `C1 표시가 ${marks.length}개다`], corners: 0, ring: false };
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
      const G = snap(4 * zoom);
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
      // C4 고른 테두리(낱장은 카드 ::after 점선, 이어진 일정은 SVG .chain-ring)와 0.5px 넘게 떨어져 있다
      //    — 점선 안쪽 끝(선 굵기 절반)이 테두리 바깥 끝보다 밖.
      const sw = (parseFloat(getComputedStyle(path).strokeWidth) || 2) * zoom;
      const inner = box.top - min.y - sw / 2;
      const outers: number[] = [];
      const after = els.map((e) => getComputedStyle(e, "::after")).find((c) => c.borderTopStyle === "dashed" && c.content !== "none");
      if (after) outers.push((-parseFloat(after.top) - (parseFloat(getComputedStyle(els[0]).borderTopWidth) || 0)) * zoom); // inset -3px(테두리 1px 안쪽 기준) → 카드 밖 2px
      for (const r of Array.from(document.querySelectorAll<SVGPathElement>(".chain-ring.is-dash"))) {
        const rb = r.getBoundingClientRect();
        if (rb.width > 0) outers.push(box.top - rb.top + ((parseFloat(getComputedStyle(r).strokeWidth) || 2) * zoom) / 2);
      }
      const ring = outers.length > 0;
      for (const o of outers) if (inner - o < 0.5) v.push(`C4 고른 테두리와 붙었다(테두리 끝 ${o.toFixed(2)}, 점선 안쪽 ${inner.toFixed(2)})`);
      return { v, corners, ring };
    }, t.selector);
    expect(report.corners, "둥근 모서리가 하나는 있어야 검사가 빈 검사가 아니다").toBeGreaterThan(0);
    expect(report.v, report.v.join("\n")).toEqual([]);
  });
}
