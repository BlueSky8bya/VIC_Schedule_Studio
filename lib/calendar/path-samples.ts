// 경로 위에 일정한 간격으로 점 찍기 — 화면(DOM) 없이 셈으로만.
//
// 줄을 넘는 이어진 일정의 빛 바퀴는 외곽선을 2px 간격의 점으로 미리 찍어 두고 매 장면 그 일부만 잘라 그린다.
// 예전엔 SVGPathElement.getPointAtLength로 찍었는데, 이 함수는 부를 때마다 경로를 처음부터 다시 걸어
// 바퀴 하나(수천 점)에 보통 PC에서 0.05초, 느린 화면에서 0.2초가 걸렸다 — 손을 올릴 때마다, 모양이 바뀔 때마다 멈칫(2026-11-29 실측).
// 외곽선은 직선(M·L)과 2차 곡선(Q)뿐이라(use-equal-chain-heights의 roundedPath·openOutlineParts) 직접 셈하면 한 번에 끝난다.

export type PathSamples = { pts: { x: number; y: number }[]; len: number };

const CURVE_STEPS = 12;

/** `M x,y L x,y Q cx,cy x,y … [Z]` 꼴 경로를 step 간격의 점들로. 마지막 점은 항상 경로의 끝. */
export function samplePath(d: string, step: number): PathSamples {
  const tokens = d.match(/[MLQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const line: { x: number; y: number }[] = [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const num = () => Number(tokens[i++]);
  const push = (x: number, y: number) => {
    const last = line[line.length - 1];
    if (!last || last.x !== x || last.y !== y) line.push({ x, y });
    cx = x;
    cy = y;
  };
  while (i < tokens.length) {
    const cmd = tokens[i++].toUpperCase();
    if (cmd === "M") {
      const x = num();
      const y = num();
      sx = x;
      sy = y;
      push(x, y);
    } else if (cmd === "L") {
      const x = num();
      const y = num();
      push(x, y);
    } else if (cmd === "Q") {
      const qx = num();
      const qy = num();
      const x = num();
      const y = num();
      const x0 = cx;
      const y0 = cy;
      for (let k = 1; k <= CURVE_STEPS; k += 1) {
        const t = k / CURVE_STEPS;
        const u = 1 - t;
        push(u * u * x0 + 2 * u * t * qx + t * t * x, u * u * y0 + 2 * u * t * qy + t * t * y);
      }
    } else if (cmd === "Z") {
      push(sx, sy);
    } else {
      // 모르는 명령(쓰지 않는 꼴) — 숫자로 읽혔으면 건너뛴다.
    }
  }
  if (line.length === 0) return { pts: [], len: 0 };
  const pts: { x: number; y: number }[] = [{ x: line[0].x, y: line[0].y }];
  let len = 0;
  let next = step; // 다음 점을 찍을 누적 길이
  for (let k = 1; k < line.length; k += 1) {
    const a = line[k - 1];
    const b = line[k];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    while (seg > 0 && next <= len + seg) {
      const t = (next - len) / seg;
      pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      next += step;
    }
    len += seg;
  }
  const end = line[line.length - 1];
  const tail = pts[pts.length - 1];
  // 간격에 딱 떨어지지 않은 끝자락 — 끝점을 하나 더(예전 getPointAtLength(전체 길이)와 같은 자리).
  if (pts.length === 1 || Math.hypot(end.x - tail.x, end.y - tail.y) > 1e-6) pts.push({ x: end.x, y: end.y });
  return { pts, len };
}
