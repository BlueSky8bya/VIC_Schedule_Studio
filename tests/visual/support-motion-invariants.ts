import type { Page } from "@playwright/test";

// 끌기·놓기 움직임 불변식(UI-52). 버그 하나마다 검사를 하나씩 덧대지 않고, **어떤 시나리오든 화면에 그려진 매 장면**이
// 지켜야 하는 것을 한 곳에 적는다. 새 끌기 동작·새 연출을 넣으면 시나리오 표(studio-motion-invariants.spec.ts)에 한 줄을
// 더할 뿐, 검사 내용은 그대로다. 표본은 '그린 직후'(rAF → 0ms 타이머)에 뜬다 — 그 장면에 실제로 그려진 값이다.
//
//  I1 한 일정 = 한 장: 놓은 뒤 유령이 떠 있는 동안 그 일정의 실제 카드는 보이지 않는다(겹쳐 보이는 잔상).
//  I2 한 시계: 카드는 CSS 전환·애니메이션으로 3px 넘게 옮겨지지 않는다(화면 합성 쪽 시계로 혼자 돌아 띠와 엇갈린다).
//             자리 옮김은 lib/studio/card-slide.ts 하나.
//  I3 글자는 상자 안: 띠 몸통이 칠을 맡은 카드(data-step-painted)는 매 장면 그 몸통 안에 있다.
//  I4 멈춤 없음: 쥐고 있는 동안에도, 놓은 뒤에도 한 장면이 한계를 넘게 멈추지 않는다.
//  I5 흔적 없음: 다 끝난 뒤 유령·숨긴 카드·활주 표시·남은 transform·놓을 자리·원래 위치 표시가 없다.
//  I6 움직이는 동안 뒷일 없음: 카드가 손에 들려 있거나 미끄러지는 동안 손 올림·새로 이어짐 빛이 새로 켜지지 않는다
//             (빛은 모양을 따라 외곽선을 다시 계산해 그 장면을 멈춘다 — 급하지 않은 일은 lib/ui/motion-gate가 움직임 뒤로 미룬다).

export type MotionReport = {
  frames: number;
  dropFrames: number;
  maxGapMs: number;
  maxHoldGapMs: number;
  /** 놓은 뒤 켜진 빛의 수 — 빛이 켜져야 하는 시나리오가 실제로 그 길을 지났는지 본다(안 켜지면 I6은 빈 검사다). */
  sheensAfterDrop: number;
  violations: string[];
};

export async function startMotionWatch(page: Page, draggedId: string) {
  await page.evaluate((eid) => {
    type State = { frames: number; dropFrames: number; maxGap: number; maxHoldGap: number; sheens: number; v: string[]; dropped: number; stop: boolean };
    const st: State = { frames: 0, dropFrames: 0, maxGap: 0, maxHoldGap: 0, sheens: 0, v: [], dropped: 0, stop: false };
    const sheenSeen = new WeakSet<Element>();
    let wasMoving = false;
    (window as unknown as { __mv: State }).__mv = st;
    const note = (s: string) => {
      if (st.v.length < 12 && !st.v.includes(s)) st.v.push(s);
    };
    window.addEventListener("pointerup", () => (st.dropped = performance.now()), { capture: true, once: true });
    let prev = performance.now();
    const sample = () => {
      if (st.stop) return;
      const now = performance.now();
      st.frames += 1;
      const pills = Array.from(document.querySelectorAll<HTMLElement>(".studio-event-pill[data-eventid]"));
      // I1
      if (st.dropped && document.querySelector(".event-drag-ghost")) {
        const real = pills.find((p) => p.dataset.eventid === eid);
        if (real && getComputedStyle(real).visibility !== "hidden") note("I1 유령과 실제 카드가 함께 보였다");
      }
      for (const p of pills) {
        // I2
        const moving = p.getAnimations().some((a) => {
          if (a.playState !== "running") return false;
          if (a instanceof CSSTransition) return a.transitionProperty === "transform" || a.transitionProperty === "translate";
          const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
          return kf.some((k) => "transform" in k || "translate" in k);
        });
        // 활주(slideCards) 중인 카드에 CSS transform 움직임이 겹치면 그쪽이 이겨 카드가 끝자리로 튄다.
        if (moving && p.dataset.flipSliding !== undefined) note(`I2 활주 중인 카드에 CSS 움직임이 겹쳤다(${p.dataset.eventid})`);
        if (moving) {
          const t = getComputedStyle(p).transform;
          const m = t && t !== "none" ? new DOMMatrixReadOnly(t) : null;
          if (m && (Math.abs(m.m41) >= 3 || Math.abs(m.m42) >= 3)) note(`I2 카드가 CSS 움직임으로 옮겨졌다(${p.dataset.eventid})`);
        }
        // I3
        if (p.hasAttribute("data-step-painted") && getComputedStyle(p).visibility !== "hidden") {
          const key = p.dataset.stepFrom ?? p.dataset.stepTo;
          const body = key ? document.querySelector<SVGPathElement>(`g[data-step="${CSS.escape(key)}"] .chain-step-body`) : null;
          if (body) {
            const b = body.getBoundingClientRect();
            const r = p.getBoundingClientRect();
            const out = Math.max(b.top - r.top, r.bottom - b.bottom, b.left - r.left, r.right - b.right);
            if (out > 2.5) note(`I3 카드가 띠 상자 밖으로 ${out.toFixed(1)}px 나갔다(${p.dataset.eventid})`);
          }
        }
      }
      // I4
      if (st.dropped && now - st.dropped < 700) {
        st.dropFrames += 1;
        if (st.dropFrames > 1) st.maxGap = Math.max(st.maxGap, now - prev);
      } else if (!st.dropped && st.frames > 1) {
        st.maxHoldGap = Math.max(st.maxHoldGap, now - prev);
      }
      // I6
      const movingNow = Boolean(document.querySelector(".event-drag-ghost, .span-drag-ghost, .dragging-src, [data-flip-sliding]"));
      for (const layer of Array.from(document.querySelectorAll(".card-sheen-layer"))) {
        if (sheenSeen.has(layer)) continue;
        if (movingNow && wasMoving) note("I6 움직이는 동안 빛이 새로 켜졌다");
        if (st.dropped) st.sheens += 1;
        sheenSeen.add(layer);
      }
      wasMoving = movingNow;
      prev = now;
      requestAnimationFrame(() => setTimeout(sample, 0));
    };
    requestAnimationFrame(() => setTimeout(sample, 0));
  }, draggedId);
}

export async function finishMotionWatch(page: Page, opts: { maxGapMs?: number } = {}): Promise<MotionReport> {
  await page.waitForTimeout(1300); // 착지·활주·새로 이어진 빛까지 끝난 뒤
  return page.evaluate((maxGapMs) => {
    type State = { frames: number; dropFrames: number; maxGap: number; maxHoldGap: number; sheens: number; v: string[]; stop: boolean };
    const st = (window as unknown as { __mv: State }).__mv;
    st.stop = true;
    const v = [...st.v];
    if (st.maxGap > maxGapMs) v.push(`I4 놓은 뒤 한 장면이 ${Math.round(st.maxGap)}ms 멈췄다(한계 ${maxGapMs}ms)`);
    if (st.maxHoldGap > maxGapMs) v.push(`I4 쥐고 있는 동안 한 장면이 ${Math.round(st.maxHoldGap)}ms 멈췄다(한계 ${maxGapMs}ms)`);
    // I5
    const left: string[] = [];
    if (document.querySelector(".event-drag-ghost, .span-drag-ghost")) left.push("유령");
    if (document.querySelector("[data-flip-sliding]")) left.push("활주 표시");
    if (document.querySelector(".drop-gap")) left.push("놓을 자리");
    if (document.querySelector(".dragging-src")) left.push("원래 위치");
    for (const p of Array.from(document.querySelectorAll<HTMLElement>(".studio-event-pill"))) {
      if (p.style.visibility === "hidden") left.push(`숨은 카드 ${p.dataset.eventid}`);
      if (p.style.transform) left.push(`남은 transform ${p.dataset.eventid}`);
    }
    if (left.length) v.push(`I5 끝난 뒤 남았다: ${left.join(", ")}`);
    return { frames: st.frames, dropFrames: st.dropFrames, maxGapMs: Math.round(st.maxGap), maxHoldGapMs: Math.round(st.maxHoldGap), sheensAfterDrop: st.sheens, violations: v };
  }, opts.maxGapMs ?? 200);
}
