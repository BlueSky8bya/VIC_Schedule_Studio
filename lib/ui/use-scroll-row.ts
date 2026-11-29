import { useCallback, useRef } from "react";

// 옆으로 미는 줄(가로 스크롤 줄) 한 길 — 좁은 자리에 한 줄로 늘어선 도구·버튼 묶음.
//
// 이런 줄은 스크롤바를 숨기고 쓰는데(전역 '스크롤바 없음'), 그러면 잘린 끝이 그냥 '잘린 것'으로 보이고
// 마우스 휠로는 옆으로 못 민다. 줄마다 따로 고치지 않고 이 훅 하나가 두 가지를 맡는다:
//  ① 더 있는 쪽을 알린다 — data-more="start" | "end" | "both"(없으면 다 보임). 모양은 CSS(.scroll-row)가 그 끝을 흐리게 지운다.
//  ② 세로 휠을 가로 밀기로 바꾼다 — 그 방향으로 더 밀 수 있을 때만 휠을 가져간다(끝에 닿으면 바깥 스크롤로 넘긴다).
// 넘치지 않으면 아무 일도 하지 않는다.

export function scrollRowMore(scrollLeft: number, clientWidth: number, scrollWidth: number): "start" | "end" | "both" | null {
  const max = scrollWidth - clientWidth;
  if (max <= 1) return null;
  const start = scrollLeft > 1;
  const end = scrollLeft < max - 1;
  return start && end ? "both" : start ? "start" : end ? "end" : null;
}

export function useScrollRow<T extends HTMLElement>(): (el: T | null) => void {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((el: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const more = scrollRowMore(el.scrollLeft, el.clientWidth, el.scrollWidth);
      if (more) {
        if (el.dataset.more !== more) el.dataset.more = more;
      } else if (el.dataset.more !== undefined) delete el.dataset.more;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // 확대·원래 가로 휠은 그대로
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return;
      const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY));
      if (Math.abs(next - el.scrollLeft) < 0.5) return; // 끝 — 바깥으로 넘긴다
      e.preventDefault();
      el.scrollLeft = next;
    };
    el.addEventListener("scroll", queue, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(queue) : null;
    ro?.observe(el);
    for (const child of Array.from(el.children)) ro?.observe(child);
    // 안의 묶음이 생기고 사라질 때(선택 정렬 버튼 등) 다시 잰다.
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
      for (const child of Array.from(el.children)) ro?.observe(child);
      queue();
    }) : null;
    mo?.observe(el, { childList: true });
    update();
    cleanup.current = () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener("scroll", queue);
      el.removeEventListener("wheel", onWheel);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, []);
}
