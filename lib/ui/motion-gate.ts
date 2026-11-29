// 움직임 문(UI-52, 2026-11-29 소유자: "구멍 막기 말고 처음부터 안 생기게").
//
// 손에 든 카드와 놓은 뒤 미끄러지는 카드는 메인 스레드 한 줄을 다른 일과 나눠 쓴다. 그 사이에 '지금 안 해도 되는 일'
// (손 올림 빛 바퀴 계산, 밥통의 화면 훑기, 상단바 넘침 재기)이 끼어들면 그 장면이 통째로 밀려 툭 끊겨 보인다 —
// 놓는 순간 멈춤의 60%가 빛 계산, 나머지 대부분이 화면 훑기였다(CPU 4배 느림 실측).
//
// 규칙은 하나: **움직임을 시작하는 쪽은 문을 잡고(holdMotion), 급하지 않은 일은 문이 열린 뒤로 미룬다(afterMotion).**
// 증상마다 "끄는 중이면 건너뛴다"를 따로 박지 않는다. 새 움직임은 holdMotion만, 새 뒷일은 afterMotion만 부르면 된다.
// 지키는지는 tests/visual/studio-motion-invariants.spec.ts(불변식 I4·I6)가 모든 끌기 시나리오에서 본다.

type Hold = { until: number };

const holds = new Set<Hold>();
const waiting: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | 0 = 0;
let draining = 0;

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** 지금 화면에서 카드가 손에 들려 있거나 미끄러지는 중인가. */
export function motionBusy(): boolean {
  if (holds.size === 0) return false;
  const t = now();
  for (const h of holds) if (h.until <= t) holds.delete(h);
  return holds.size > 0;
}

function drain() {
  draining = 0;
  if (motionBusy()) return; // 그 사이 새 움직임이 시작됐다 — 그 움직임이 끝날 때 다시 온다
  const job = waiting.shift();
  if (!job) return;
  try {
    job();
  } finally {
    // 미룬 일은 **한 장면에 하나씩** — 문이 열리자마자 한꺼번에 몰리면 그 장면이 다시 멈춘다.
    if (waiting.length > 0) draining = requestAnimationFrame(drain);
  }
}

function check() {
  if (timer) clearTimeout(timer);
  timer = 0;
  if (motionBusy()) {
    let soonest = Infinity;
    for (const h of holds) soonest = Math.min(soonest, h.until);
    timer = setTimeout(check, Math.max(16, soonest - now() + 1));
    return;
  }
  if (waiting.length > 0 && !draining && typeof requestAnimationFrame !== "undefined") {
    draining = requestAnimationFrame(drain);
  }
}

/**
 * 움직임이 시작됐다고 알린다. 끝나면 release().
 * 놓치더라도 문이 영영 닫히지 않게 ms 뒤엔 스스로 풀린다 — 오래 이어지는 움직임(카드를 쥐고 있는 손)은 keep()으로 늘린다.
 */
export function holdMotion(ms = 1500): { keep: () => void; release: () => void } {
  const hold: Hold = { until: now() + ms };
  holds.add(hold);
  check();
  return {
    keep: () => {
      if (!holds.has(hold)) return;
      hold.until = now() + ms;
    },
    release: () => {
      if (!holds.delete(hold)) return;
      check();
    }
  };
}

/**
 * 급하지 않은 일을 맡긴다. 움직임이 없으면 곧바로(같은 호출 안에서), 있으면 끝난 뒤 한 장면에 하나씩 돈다.
 * 돌려주는 함수를 부르면 아직 안 돈 일을 거둔다.
 */
export function afterMotion(job: () => void): () => void {
  if (!motionBusy() && waiting.length === 0) {
    job();
    return () => {};
  }
  waiting.push(job);
  check();
  return () => {
    const i = waiting.indexOf(job);
    if (i >= 0) waiting.splice(i, 1);
  };
}
