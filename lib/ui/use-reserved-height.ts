import { useCallback, useRef } from "react";

// 바닥에 떠 있는 줄(도구 줄 등)이 차지하는 높이를 그 줄이 속한 화면에 CSS 변수로 알려 준다.
//
// 떠 있는 줄은 내용이 줄바꿈되면 위로 자란다. 그 밑에 깔리는 화면(그림 자리·옆 기둥)이 고정된 숫자만큼만 비워 두면,
// 줄이 한 줄 더 생길 때마다 뒤 내용이 가려진다. 숫자를 화면 폭마다 손으로 맞추지 않고, 실제 높이를 재서 한 변수로 넘긴다:
// 값 = 화면(host) 바닥에서 줄 위쪽까지의 거리(px). 줄이 사라지면 변수를 지워 CSS의 기본값으로 돌아간다.

export function useReservedHeight<T extends HTMLElement>(hostSelector: string, variable: string): (el: T | null) => void {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback(
    (el: T | null) => {
      cleanup.current?.();
      cleanup.current = null;
      const host = el?.closest<HTMLElement>(hostSelector);
      if (!el || !host || typeof ResizeObserver === "undefined") return;
      let last = "";
      const update = () => {
        const reach = host.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
        if (!(reach > 0)) return;
        const value = `${Math.ceil(reach)}px`;
        if (value === last) return;
        last = value;
        host.style.setProperty(variable, value);
      };
      const ro = new ResizeObserver(update);
      ro.observe(el);
      ro.observe(host);
      update();
      cleanup.current = () => {
        ro.disconnect();
        host.style.removeProperty(variable);
      };
    },
    [hostSelector, variable]
  );
}
