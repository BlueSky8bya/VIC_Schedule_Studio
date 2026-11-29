import { cubicBezier } from "@/lib/calendar/use-equal-chain-heights";
import { holdMotion } from "@/lib/ui/motion-gate";

// 달력 카드의 '자리 옮김 활주'는 여기 한 곳만 쓴다(UI-52, 2026-11-29 소유자).
//
// 왜 CSS 전환이 아닌가: 이어진 일정은 카드가 글자만 들고, 상자(칠·테두리)는 달력 위 svg 몸통이 대신 그린다
// (useEqualChainHeights). transform 전환·애니메이션은 화면 합성 쪽 시계로 혼자 돌고 svg 몸통은 메인 스레드가 다시 그려,
// 메인 스레드가 바쁜 장면마다 글자가 상자 밖으로 먼저 나갔다. 한 시계로 묶는 길은 하나 — 같은 프레임에 카드를 옮기고
// 곧바로 띠를 그리는 것(vic:layout-frame). 카드에 새 움직임을 붙일 때 CSS transform 전환을 직접 걸지 말고 이 함수를 쓴다.
// 지키는지는 tests/visual/studio-motion-invariants.spec.ts가 모든 끌기 시나리오의 매 장면에서 본다.

/** 길이·곡선은 --dur-3·--ease와 같은 값(app/globals.css). */
export const CARD_SLIDE_MS = 240;
const CARD_SLIDE_EASE = cubicBezier(0.22, 0.61, 0.36, 1);

export type CardSlide = { el: HTMLElement; dx: number; dy: number };

/**
 * 카드들을 (dx, dy)만큼 어긋난 자리에서 제자리로 미끄러뜨린다(FLIP의 Play).
 * 부르는 쪽은 '어긋난 만큼'만 넘긴다 — 첫 장면의 되돌림 transform도 여기서 건다.
 * 돌려주는 함수를 부르면 곧바로 끝자리로 보내고 멈춘다(다음 활주 시작·언마운트).
 */
export function slideCards(slides: CardSlide[], scope: HTMLElement): () => void {
  for (const { el, dx, dy } of slides) {
    el.style.transition = "none";
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    // 미끄러지는 카드는 이어진 띠(z 3) 위로 — 착지하는 동안 띠 밑으로 파고들어 뒤섞여 보이지 않게(2026-11-17 소유자).
    el.style.zIndex = "4";
    // 활주 중 표시 — 이어진 띠 쪽이 새로 이어진 빛을 활주 뒤로 미룬다(pendingSheen).
    el.dataset.flipSliding = "";
  }
  // 미끄러지는 동안 급하지 않은 일(빛 계산·화면 훑기)은 문 밖에서 기다린다(lib/ui/motion-gate).
  const hold = holdMotion(CARD_SLIDE_MS * 4);
  let t0 = -1;
  let raf = 0;
  let stopped = false;
  const frameEvent = (ts: number) =>
    window.dispatchEvent(new CustomEvent("vic:layout-frame", { detail: { element: scope, frame: ts } }));
  const stop = () => {
    if (stopped) return;
    stopped = true;
    hold.release();
    cancelAnimationFrame(raf);
    for (const { el } of slides) {
      el.style.transform = "";
      el.style.zIndex = "";
      delete el.dataset.flipSliding;
    }
    // 전환 끔(transition: none)은 **다음 프레임에** 푼다. 같은 순간에 풀면 남은 거리(느린 화면에선 마지막 걸음이 수 px)가
    // 카드의 기본 transform 전환으로 넘어가, 끝자락만 다시 화면 합성 쪽 시계로 돌았다(불변식 I2가 잡음, 2026-11-29).
    // 그 사이 새 활주가 같은 카드를 잡았으면 건드리지 않는다.
    requestAnimationFrame(() => {
      for (const { el } of slides) if (el.dataset.flipSliding === undefined) el.style.transition = "";
    });
  };
  const frame = (ts: number) => {
    if (t0 < 0) t0 = ts;
    const p = Math.min(1, (ts - t0) / CARD_SLIDE_MS);
    const k = 1 - CARD_SLIDE_EASE(p);
    if (p >= 1) stop();
    else {
      for (const { el, dx, dy } of slides) el.style.transform = `translate(${(dx * k).toFixed(2)}px, ${(dy * k).toFixed(2)}px)`;
      raf = requestAnimationFrame(frame);
    }
    frameEvent(ts); // 옮긴 바로 그 프레임에 띠·테두리를 다시 그리게 한다
  };
  raf = requestAnimationFrame(frame);
  // 이어진 띠가 같은 장면부터 따라오도록 움직임 시작을 알린다(flipSpring과 같은 신호).
  window.dispatchEvent(new CustomEvent("vic:layout-motion", { detail: { element: scope, ms: CARD_SLIDE_MS } }));
  return stop;
}
